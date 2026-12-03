/**
    The Plot-family axes module: the production-axis render + joint range
    solve, factored out of the Plot paint phase so any viz that lays out
    against d3plus `Axis` instances can reuse it.

    Plot's four axes (`x`/`x2`/`y`/`y2`) are NOT four independent margin
    claims — they are a single coupled solve. The y-axis label width sets
    where the x range starts (`xOffsetLeft = max([yWidth, …])`); the
    x2-axis height shifts the y range's top and the whole chart transform;
    the x range start in turn moves where the y axis sits (`xTrans`). So
    this module owns the joint solve internally and reports one unit, rather
    than exposing four separable features.

    The module exposes the joint solve as two halves:

      - `measureAxes` (in `axesMeasure.ts`) — the MEASURE half: throwaway
        test axes measure label widths/heights, the coupled offsets are
        solved (`xOffsetLeft = max([yWidth, …])`, `x2Height`, `topOffset`,
        `xHeight`), and the four-side claim is written to `viz._padding.*`
        and returned. Runs BEFORE the base `Viz` draw finalizes margins.
        The line-label width measure interleaves mid-solve via an injected
        callback (it is Plot-pipeline-specific, so the axes module doesn't
        own it).
      - `renderAxes` — the EMIT half: runs AFTER margins are finalized,
        rendering the production axes
        (`viz._xAxis`/`_yAxis`/`_x2Axis`/`_y2Axis`) in compute mode against
        the final ranges, setting `viz._xFunc`/`_yFunc` (with their
        log-scale zero handling), and queueing the axis scene nodes for the
        caller to drain after the shape loop (so axes layer above shapes).

    Both halves degrade to a single axis (or any subset) through the
    `showX`/`showY`/`x2Exists`/`y2Exists` guards: a consumer that wants only
    an x-axis passes the other sides' flags as `false`, and the `max([…])`
    offsets collapse accordingly.

    @module
*/

import {max} from "d3-array";

import type Axis from "../../components/Axis/Axis.js";
import {defaultMaxSize, pinMaxSize} from "../../components/Axis/axisMaxSize.js";
import {frozenAxis} from "./frozenAxis.js";

import {alignAxisLine, placeEndLabels} from "./plotEndLabels.js";
import {bumpLineLabels} from "./lineLabels.js";
import {plotAxisConfig} from "../Plot/baselineBreak.js";
import type {PlotMeasureResult, PlotPaintContext} from "./plotPaint.js";
import type {VizInstance as Viz} from "../viz/vizTypes.js";
import {solveFinalAxes} from "./axesFinal.js";
import {axisLine, crossOffset, crossValue} from "../Plot/axisCross.js";

/**
    A queued production-axis scene, drained after the shape loop; `gridOnly`
    keeps just its gridlines, and `cross` moves all but its grid lines and
    title to where it crosses the plot (see `crossAt`).
*/
export type AxisScene = {
  key: string;
  transform: {x: number; y: number};
  axis: Axis;
  gridOnly?: boolean;
  cross?: {x: number; y: number};
  /** How far a crossing axis's title moves back to the chart's edge. */
  titleShift?: {x: number; y: number};
};

/** Zoom settings the chart's config doesn't set back (see `Plot/plotZoom.ts`), so an unzoomed paint draws as the chart first did. */
const UNZOOMED_AXIS = {domainTicks: true, fixedSize: undefined};

/** A position accessor: maps a datum to a pixel coordinate on its axis. */
type PositionAccessor = (d: unknown, which?: string) => number;

/** Derives an axis's transform relative to `_chartTransform`. */
type RelativeTransform = (which: "x" | "x2" | "y" | "y2") => {
  x: number;
  y: number;
};

/**
    Set `viz._chartTransform` and derive the per-axis relative transform
    helper used when absorbing axis scenes into `_chartScene`.
*/
function setupAxisTransforms(
  viz: Viz,
  pCtx: PlotPaintContext,
  xOffsetLeft: number,
  yWidth: number | undefined,
): RelativeTransform {
  const {x2Height, topOffset} = pCtx;

  // The shape-group offset. `_chartScene` is wrapped with this transform,
  // so nodes absorbed into it (the background Rect, axes) pass their coords
  // RELATIVE to this origin.
  const chartTransform = {
    x: viz._margin.left,
    y: viz._margin.top + x2Height + topOffset,
  };
  viz._chartTransform = chartTransform;

  // Each axis's absolute transform. Stored so we can derive the axis's
  // transform RELATIVE to `_chartTransform` when absorbing axis scenes into
  // `_chartScene` (the chart-cells group already applies `_chartTransform`).
  // Axes are scene-only: `renderMode("compute")` renders into a detached svg
  // and `axis.toScene()` produces the visible output.
  // The y axis hugs the plot, or sits left of the lines' left-end labels.
  // A crossing y axis keeps its line at the plot's left edge, its labels
  // past it until they move to the crossing.
  const yW = yWidth as number;
  const xTrans =
    crossValue(viz._yConfig) !== undefined && pCtx.showX
      ? xOffsetLeft - (yW || 0)
      : Math.max(0, xOffsetLeft - yW - (pCtx.startLabelSpace ?? 0)) || 0;
  const axisAbsoluteTransforms = {
    x: {x: viz._margin.left, y: viz._margin.top + x2Height + topOffset},
    x2: {x: viz._margin.left, y: viz._margin.top + topOffset},
    y: {x: viz._margin.left + xTrans, y: viz._margin.top + topOffset},
    // The y2 axis draws at the right edge of the width it measured against,
    // which already excludes any margins set before the chrome claimed its own.
    y2: {
      x: viz._margin.left - pCtx.horizontalMargin,
      y: viz._margin.top + topOffset,
    },
  };
  return (which: "x" | "x2" | "y" | "y2") => ({
    x: axisAbsoluteTransforms[which].x - chartTransform.x,
    y: axisAbsoluteTransforms[which].y - chartTransform.y,
  });
}

/** The rotation a test axis settled on, to draw its axis with: its angle, or `false`. */
const testRotation = (test: Axis): number | false =>
  test._labelRotation ? test._labelAngle : false;

/**
    Render the production x/x2 axes against `xRange`, queue their scenes, and
    build the `viz._xFunc` position accessor.
*/
function renderXAxes(
  viz: Viz,
  pCtx: PlotPaintContext,
  xRange: number[],
  axisRelativeTransform: RelativeTransform,
  axisSceneQueue: AxisScene[],
  plotBottom: number,
): PositionAccessor {
  const {xDomain, x2Domain, xConfigScale, x2ConfigScale} = pCtx;
  const {defaultX2Config, showX, x2Exists, xC} = pCtx;
  const {xTicks, x2Ticks, x2Height, topOffset, height, width, verticalMargin} =
    pCtx;

  // Plot sets these before the axis pass runs.
  const xAxis = viz._xAxis!;
  const x2Axis = viz._x2Axis!;

  const xPlotConfig = plotAxisConfig(viz, "x");
  xAxis
    .renderMode("compute")
    .select(null)
    .domain(xDomain)
    .height(height - (x2Height + topOffset + verticalMargin))
    .maxSize(height / 2)
    .range(xRange)
    .ticks(xTicks)
    .width(width)
    // Rotate the labels as the test axis did when it claimed their height.
    .labelRotation(testRotation(pCtx.xTest))
    .config({...UNZOOMED_AXIS, ...xC})
    .config(xPlotConfig)
    .config(pCtx.zoomAxes?.x ?? {})
    .scale(xConfigScale);
  defaultMaxSize(xAxis, xC, xPlotConfig);
  // A `maxSize` function reads the height the test axis measured with.
  pinMaxSize(xAxis, height);
  // Labeling its ends, the axis draws only its gridlines, up from the plot's bottom edge.
  const gridOnly = Boolean(pCtx.xLabelMode && pCtx.xLabelMode !== "axis");
  // So does a crossing axis, which moves to the crossing after, its title
  // kept at the chart's edge.
  const crossing = crossValue(viz._xConfig) !== undefined && pCtx.showY;
  let titleShift: {x: number; y: number} | undefined;
  if (crossing && !gridOnly) {
    const edge = (xAxis.measure(), axisLine(xAxis));
    titleShift = {x: 0, y: Math.min(0, edge - plotBottom)};
  }
  if (gridOnly || crossing) alignAxisLine(xAxis, plotBottom);
  xAxis.render();
  if (showX) {
    axisSceneQueue.push({
      key: "plot-x-axis",
      transform: axisRelativeTransform("x"),
      axis: xAxis,
      gridOnly,
      titleShift,
    });
  }

  if (x2Exists) {
    x2Axis
      .renderMode("compute")
      .select(null)
      .domain(x2Domain)
      .height(height - (pCtx.xHeight + topOffset + verticalMargin))
      .range(xRange)
      .ticks(x2Ticks)
      .width(width)
      .labelRotation(testRotation(pCtx.x2Test))
      .config({...UNZOOMED_AXIS, ...xC})
      .config(defaultX2Config)
      .config(viz._x2Config)
      .config(pCtx.zoomAxes?.x2 ?? {})
      .scale(x2ConfigScale);
    pinMaxSize(x2Axis, height).render();
    axisSceneQueue.push({
      key: "plot-x2-axis",
      transform: axisRelativeTransform("x2"),
      axis: x2Axis,
    });
  }

  const xs = frozenAxis(xAxis),
    x2s = frozenAxis(x2Axis);
  const x = (d: unknown, x?: string): number => {
    if (x === "x2") {
      if (x2ConfigScale === "log" && d === 0)
        d = x2s._givenDomain()[x2Domain[0] < 0 ? 1 : 0];
      return x2s._getPosition(d);
    } else {
      if (xConfigScale === "log" && d === 0)
        d = xs._givenDomain()[xDomain[0] < 0 ? 1 : 0];
      return xs._getPosition(d);
    }
  };
  viz._xFunc = x;
  return x;
}

/**
    Render the production y/y2 axes against `yRange`, queue their scenes, and
    build the `viz._yFunc` position accessor.
*/
function renderYAxes(
  viz: Viz,
  pCtx: PlotPaintContext,
  xRange: number[],
  yRange: number[],
  xOffsetRight: number,
  y2Width: number | undefined,
  axisRelativeTransform: RelativeTransform,
  axisSceneQueue: AxisScene[],
): PositionAccessor {
  const {yDomain, y2Domain, yConfigScale, y2ConfigScale} = pCtx;
  const {defaultY2Config, showY, y2Exists, yC} = pCtx;
  const {yTicks, x2Height, height, width} = pCtx;

  // Plot sets these before the axis pass runs.
  const yAxis = viz._yAxis!;
  const y2Axis = viz._y2Axis!;

  const yPlotConfig = plotAxisConfig(viz, "y");
  yAxis
    .renderMode("compute")
    .select(null)
    .domain(yDomain)
    .height(height)
    .maxSize(width / 2)
    .range(yRange)
    .ticks(yTicks)
    // Its grid lines end at the plot's right edge, wherever the axis sits.
    .width(xRange[xRange.length - 1] - axisRelativeTransform("y").x)
    .config({...UNZOOMED_AXIS, ...yC})
    .config(yPlotConfig)
    .config(pCtx.zoomAxes?.y ?? {})
    .scale(yConfigScale);
  defaultMaxSize(yAxis, yC, yPlotConfig);
  // A `maxSize` function reads the width the test axis measured with.
  pinMaxSize(yAxis, width).render();
  if (showY) {
    const transform = axisRelativeTransform("y");
    axisSceneQueue.push({
      key: "plot-y-axis",
      transform,
      axis: yAxis,
      // A crossing axis left of the chart keeps its title at the edge.
      titleShift:
        crossValue(viz._yConfig) !== undefined
          ? {x: Math.max(0, -transform.x), y: 0}
          : undefined,
    });
  }

  if (y2Exists) {
    y2Axis
      .renderMode("compute")
      .select(null)
      .config({...UNZOOMED_AXIS, ...yC})
      .domain(y2Exists ? y2Domain : yDomain)
      .gridSize(0)
      .height(height)
      .range(yRange)
      .width(width - max([0, xOffsetRight - (y2Width as number)])!)
      .title(false)
      .config(viz._y2Config)
      .config(defaultY2Config)
      .config(pCtx.zoomAxes?.y2 ?? {})
      .scale(y2ConfigScale);
    pinMaxSize(y2Axis, width).render();
    axisSceneQueue.push({
      key: "plot-y2-axis",
      transform: axisRelativeTransform("y2"),
      axis: y2Axis,
    });
  }

  const ys = frozenAxis(yAxis),
    y2s = frozenAxis(y2Axis);
  const y = (d: unknown, y?: string): number => {
    if (y === "y2") {
      if (y2ConfigScale === "log" && d === 0)
        d = y2Domain[1] < 0 ? y2s._givenDomain(true)[0] : y2s._givenDomain()[1];
      return y2s._getPosition(d) - x2Height;
    } else {
      if (yConfigScale === "log" && d === 0)
        d = yDomain[1] < 0 ? ys._givenDomain(true)[0] : ys._givenDomain()[1];
      return ys._getPosition(d) - x2Height;
    }
  };
  viz._yFunc = y;
  return y;
}

/**
    Moves the x and y axes that cross the plot (see `crossAt`) to their
    crossings, once both axes' positions are known: the x axis to where y
    reads its value, the y axis to where x does.
*/
function crossAxes(
  viz: Viz,
  queue: AxisScene[],
  ctx: {
    x: PositionAccessor;
    y: PositionAccessor;
    xRange: number[];
    yRange: number[];
    x2Height: number;
  },
): void {
  const {x, y, xRange, yRange, x2Height} = ctx;
  for (const entry of queue) {
    if (entry.gridOnly) continue;
    if (entry.key === "plot-x-axis") {
      const value = crossValue(viz._xConfig);
      if (value === undefined || !queue.some(e => e.key === "plot-y-axis"))
        continue;
      const line = entry.transform.y + axisLine(entry.axis);
      const range = yRange.map(v => v - x2Height);
      const dy = crossOffset(line, y(value), range, "end");
      if (dy) entry.cross = {x: 0, y: dy};
    } else if (entry.key === "plot-y-axis") {
      const value = crossValue(viz._yConfig);
      if (value === undefined || !queue.some(e => e.key === "plot-x-axis"))
        continue;
      const line = entry.transform.x + axisLine(entry.axis);
      const dx = crossOffset(line, x(value), xRange, "start");
      if (dx) entry.cross = {x: dx, y: 0};
    }
  }
}

/** A range whose end never falls before its start: a chart too small for its axes plots in no space. */
const nonNegative = ([start, end]: number[]): number[] => [
  start,
  Math.max(start, end),
];

/**
    Render the production axes and solve the final ranges/offsets.

    Reads `pCtx`, runs each production-mode axis through
    `renderMode("compute").select(null).render()`, computes the final
    `xRange`/`yRange` + offsets, sets `viz._xFunc` / `viz._yFunc` accessors,
    bumps the line labels, and queues axis scenes for the emit phase.
    Returns everything `plotEmit` needs to consume.
*/
export function renderAxes(
  viz: Viz,
  pCtx: PlotPaintContext,
  frozen?: PlotMeasureResult,
): PlotMeasureResult {
  const {labelWidths} = pCtx;
  const final = solveFinalAxes(viz, pCtx, frozen);
  pCtx = final.pCtx;
  const {x2Height, horizontalMargin} = pCtx;
  let yRange = final.yRange;
  const {insetBottom, yBottom} = final;
  const {yBounds, yWidth, y2Bounds, y2Width, xOffsetLeft, xOffsetRight} =
    final.solved;

  const xRange =
    frozen?.xRange ??
    nonNegative([xOffsetLeft, pCtx.width - (xOffsetRight + horizontalMargin)]);

  const axisRelativeTransform = setupAxisTransforms(
    viz,
    pCtx,
    xOffsetLeft,
    yWidth,
  );

  // Queued axis scenes — pushed onto `_chartScene` AFTER the shape loop so
  // axes render above shapes.
  const axisSceneQueue: AxisScene[] = [];

  // Content space puts the plot's top at the y axis's `x2Height`.
  const plotBottom = (frozen?.yRange ?? yRange)[1] + insetBottom - x2Height;
  const x = renderXAxes(
    viz,
    pCtx,
    xRange,
    axisRelativeTransform,
    axisSceneQueue,
    plotBottom,
  );
  const xEndLabels =
    pCtx.xLabelMode === "ends"
      ? placeEndLabels(viz._xAxis!, xRange, plotBottom)
      : [];

  yRange =
    frozen?.yRange ??
    nonNegative([
      viz._xAxis!.outerBounds().y + x2Height,
      yBottom - insetBottom,
    ]);

  const y = renderYAxes(
    viz,
    pCtx,
    xRange,
    yRange,
    xOffsetRight,
    y2Width,
    axisRelativeTransform,
    axisSceneQueue,
  );

  crossAxes(viz, axisSceneQueue, {x, y, xRange, yRange, x2Height});

  const labelPositions = bumpLineLabels(viz, labelWidths, yRange);

  let yOffset = viz._xAxis!.barConfig()["stroke-width"] as number;
  if (yOffset) yOffset /= 2;

  return {
    x,
    y,
    xRange,
    yRange,
    xOffsetLeft: xOffsetLeft as number,
    xOffsetRight: xOffsetRight as number,
    yWidth,
    y2Width,
    yBounds,
    y2Bounds,
    axisSceneQueue,
    yOffset: yOffset || 0,
    labelPositions: labelPositions as Record<string, number>,
    xEndLabels,
    insetBottom,
    aspectInsetY: final.aspectInsetY,
  };
}
