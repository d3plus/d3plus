/**
    `plotPaint(viz, pCtx)` — the Plot paint phase as a free function.

    An architectural seam, sibling to `runVizPipeline(viz)`.
    The paint phase (production axis rendering, shape buffer setup, and
    shape emission with event handlers) runs here; `Plot._paint` is a
    thin shim that concats the returned nodes onto `viz._chartScene`.

    @param viz The Plot instance (or any subclass: BarChart, LinePlot, …).
    @param pCtx Cross-phase locals produced by `Plot._draw` — see the
                destructure block below for the full schema.
*/

import type {DataPoint} from "@d3plus/data";

import type {ClipShape, SceneNode} from "@d3plus/render";

import type Axis from "../../components/Axis/Axis.js";
import {renderAxes} from "./axes.js";
import {emitEndLabels} from "./plotEndLabels.js";
import type {EndLabelBox, XLabelMode} from "./plotEndLabels.js";
import {valueAxisExtent} from "../Plot/baselineBreak.js";
import {breakLineNodes, maskBreaks, maskedGaps} from "../Plot/plotBreaks.js";
import {clipToPlotArea} from "../Plot/domainClip.js";
import {collectComputed, makeShape} from "./emitHelpers.js";
import {discreteAxis, tagHoverTicks} from "./hoverTicks.js";
import {emitLineLabelConnectors} from "./lineLabels.js";
import {emitAnnotations} from "./plotAnnotations.js";
import {plotAnnotationFrame} from "./annotationFrame.js";
import {placeReferenceLabels} from "./referenceLabelPlacement.js";
import {markBoxes} from "./sceneBounds.js";
import {emitShape, type ShapeEmitContext} from "./shapeEmit.js";
import {barHitsFirst} from "../Plot/barHitArea.js";
import {orderOf} from "../Plot/orderPath.js";
import {orderedMarks} from "../Plot/orderPathScene.js";
import {emitTrendLines} from "../Plot/trendScene.js";
import {emitTrendLabels} from "../Plot/trendLabels.js";
import {withOutliers} from "../Plot/outlierScene.js";
import {emitAlongLabels} from "../Plot/lineLabelsAlong.js";
import {countShapeLabels} from "../Plot/shapeLabelLegend.js";
import {emitAreaLabels} from "../Plot/areaLabelsAlong.js";
import {holdAreaLabels} from "../Plot/areaEnter.js";
import {plotEdges} from "./pathLabelGeometry.js";
import {emitForecast, forecastRows} from "../Plot/forecastScene.js";
import {emitMarginals} from "../Plot/marginalScene.js";
import type {VizInstance as Viz} from "../viz/vizTypes.js";
import type {LineLabelSide} from "../Plot/lineLabelSides.js";
import {markSharedConfig} from "../../utils/configWarnings.js";
import {effectiveDuration} from "../viz/reducedMotion.js";
import {vizDiscrete} from "../viz/discrete.js";
import {plotBaseline} from "../Plot/baselineDomain.js";
import {plotValueScale, setDatumColor} from "../Plot/valueColorsScene.js";
import {crossChildren} from "../Plot/axisCross.js";
import {facetContextSlot} from "../facet/facetContext.js";
import type {AxisScene} from "./axes.js";

/** An axis position function: maps a domain value to a pixel coordinate. */
export type PlotAxisFn = (d: unknown, axis?: string) => number;

/**
    A line-label measurement record produced upstream by
    `measurePlotLineLabels` and consumed here to bump overlapping labels
    apart and draw their connector lines.
*/
export interface LabelWidth {
  id: string | number;
  /** Which end of its line the label sits past (the right end when unset). */
  side?: LineLabelSide;
  /** The formatted value the label shows after the series name, if any. */
  valueText?: string;
  /** The series name, shortened to fit the label's room; unset when it fits. */
  name?: string;
  /** The plot had no room for this label (see `collapsed`). */
  hidden?: boolean;
  /** How many labels this one stands for as "+N more", when the plot had no room for them all. */
  collapsed?: number;
  /** The label's width, padding included. */
  labelWidth?: number;
  xValue: unknown;
  value: unknown;
  fontSize: number;
  padding: number;
  fontColor?: string;
  /** Bumped y position (set when this label collided with a neighbor). */
  newY?: number;
  /** Unbumped y position (the raw axis position of `value`). */
  defaultY?: number;
}

/**
    The wrapped datum a compute-mode shape passes to its config accessors:
    the original `data` row plus the layout-assigned coordinate/group slots.
    The index signature covers the dynamic `d[discrete]` / `d[opp]` reads.
*/
export interface PlotDatum {
  data: DataPoint;
  i: number;
  id: string | number;
  discrete?: string | number;
  group?: string | number;
  x?: number;
  y?: number;
  x2?: number;
  y2?: number;
  lci?: number;
  hci?: number;
  /** The cross-axis bounds of a `{x, y}` `confidence` setting (see `Plot/confidenceAxes.ts`). */
  clci?: number;
  chci?: number;
  [key: string]: unknown;
}

/**
    Cross-phase locals threaded from `Plot._draw` (and its extracted pipeline
    stages) into `plotPaint` — the contract any consumer of `plotPaint` must
    supply.

    Grouped by what populates them:
      - **Data + domain** (formatPlotData / computePlotInitialDomains):
        `data`, `shapeData`, `axisData`, `domains`, `discreteKeys`,
        `stackData`, `stackKeys`, `xData/yData/x2Data/y2Data`,
        `xDomain/yDomain/x2Domain/y2Domain`.
      - **Accessors + scales** (computePlotScales):
        `x`, `y`, `x2`, `y2`, `xScale`/`yScale`/`x2Scale`/`y2Scale`,
        `xConfigScale`/`yConfigScale`/`x2ConfigScale`/`y2ConfigScale`.
        `x` and `y` are reassigned during paint (`viz._xFunc = x = ...`).
      - **Axis configs + visibility** (preparePlotAxisLayout):
        `defaultConfig`, `defaultX2Config`, `defaultY2Config`,
        `showX`, `showY`, `x2Exists`, `y2Exists`, `xC`, `yC`.
      - **Axis measurements** (preparePlotAxisLayout + measurePlotLineLabels):
        `xTicks`/`yTicks`/`x2Ticks`/`y2Ticks`, `labelWidths`, `largestLabel`,
        `xRangeMax`, `xTest`/`yTest`/`x2Test`/`y2Test` (transient axis
        instances), `xTestRange`/`x2TestRange`.
      - **Layout offsets + viewport** (preparePlotAxisLayout):
        `yBounds`/`yWidth`/`xOffsetLeft`/`y2Bounds`/`y2Width`/`xOffsetRight`
        (REASSIGNED by paint from production axes), `xHeight`, `x2Height`,
        `topOffset`, `height`, `width`, `horizontalMargin`, `verticalMargin`.
      - **Paint plumbing** (Plot._draw): `opp`, `barLabels`,
        `showLineLabels`, `stackGroup`.
*/
export interface PlotPaintContext {
  // Data + domain
  data: DataPoint[];
  shapeData: [string, DataPoint[]][];
  axisData: DataPoint[];
  domains: Record<string, number[]>;
  discreteKeys: unknown[];
  stackData: number[][][];
  stackKeys: unknown[];
  xData: unknown[];
  yData: unknown[];
  x2Data: unknown[];
  y2Data: unknown[];
  xDomain: number[];
  yDomain: number[];
  x2Domain: number[];
  y2Domain: number[];
  // Accessors + scales
  x: PlotAxisFn;
  y: PlotAxisFn;
  x2: PlotAxisFn;
  y2: PlotAxisFn;
  xScale: string;
  yScale: string;
  xConfigScale: string;
  yConfigScale: string;
  x2ConfigScale: string;
  y2ConfigScale: string;
  // Axis configs + visibility
  defaultConfig: Record<string, unknown>;
  defaultX2Config: Record<string, unknown>;
  defaultY2Config: Record<string, unknown>;
  showX: boolean;
  showY: boolean;
  x2Exists: boolean;
  y2Exists: boolean;
  xC: Record<string, unknown>;
  yC: Record<string, unknown>;
  // Axis measurements
  xTicks: unknown[];
  yTicks: unknown[];
  x2Ticks: unknown[];
  y2Ticks: unknown[];
  labelWidths: LabelWidth[];
  largestLabel: number;
  /** The room left of the x range for the lines' left-end labels. */
  startLabelSpace?: number;
  xRangeMax: number;
  xTest: Axis;
  yTest: Axis;
  x2Test: Axis;
  y2Test: Axis;
  xTestRange: number[];
  x2TestRange: number[];
  // Layout offsets + viewport
  yBounds: {width: number; height: number; x: number; y: number};
  y2Bounds: {width: number; height: number; x: number; y: number};
  yWidth: number | undefined;
  y2Width: number | undefined;
  xOffsetLeft: number;
  xOffsetRight: number;
  xHeight: number;
  x2Height: number;
  topOffset: number;
  height: number;
  width: number;
  horizontalMargin: number;
  verticalMargin: number;
  // Paint plumbing
  opp: "x" | "y" | undefined;
  barLabels: string[];
  /** The category axis names the bars, which drop their labels (see `Plot/barLabelFit.ts`). */
  barLabelsOnAxis?: boolean;
  showLineLabels: boolean;
  stackGroup: unknown;
  /** How the x axis is labeled (see `plotEndLabels.ts`); "axis" when omitted. */
  xLabelMode?: XLabelMode;
  /** Per-axis config a zoom repaint layers over each production axis (see `Plot/plotZoom.ts`). */
  zoomAxes?: Partial<Record<"x" | "x2" | "y" | "y2", Record<string, unknown>>>;
  /** Where a zoom repaint's unzoomed x/y plot ranges land (see `Plot/plotZoom.ts`). */
  zoomRanges?: Partial<Record<"x" | "y", number[]>>;
  /** Line rows with no plottable value, where `connectGaps` breaks lines. */
  missingRows?: PlotDatum[];
}

/**
    Result of the MEASURE phase of plotPaint. Captures everything the EMIT
    phase needs to know that was computed/reassigned during measure:
      - `x`/`y`: the production-axis accessor closures (reassigned by
        measure onto `viz._xFunc`/`viz._yFunc`).
      - `xRange`/`yRange`: recomputed from the production axes' outer
        bounds.
      - `xOffsetLeft`/`xOffsetRight`/`yWidth`/`y2Width`/`yBounds`/`y2Bounds`:
        production-axis bounds (the pCtx values were throwaway test-axis
        measurements; these are the real ones).
      - `axisSceneQueue`: deferred axis scenes, populated during measure
        and drained at the END of emit (so axes layer above shapes).
      - `yOffset`: half the x-axis bar stroke width — used to nudge
        annotation and shape y0/y1 baselines so shapes don't visually
        overlap the axis stroke.
      - `labelPositions`: map of line-label id → bumped y position
        (computed from `labelWidths`); read by the line-label
        `labelBounds` config in emit.
*/
export interface PlotMeasureResult {
  x: PlotAxisFn;
  y: PlotAxisFn;
  xRange: number[];
  yRange: number[];
  xOffsetLeft: number;
  xOffsetRight: number;
  yWidth: number | undefined;
  y2Width: number | undefined;
  yBounds: {width: number; height: number; x: number; y: number};
  y2Bounds: {width: number; height: number; x: number; y: number};
  axisSceneQueue: AxisScene[];
  yOffset: number;
  labelPositions: Record<string, number>;
  /** The x axis's positioned end labels (see `plotEndLabels.ts`); empty unless its ends are labeled. */
  xEndLabels?: EndLabelBox[];
  /** Pixels reserved under the value axis's range, above the x axis (see `_plotInsetBottom`). */
  insetBottom?: number;
  /** Pixels the plot moved in from its top and its bottom to hold its `aspectRatio`. */
  aspectInsetY?: number;
}

/**
    Emits the background Rect into `out` (prepended) when a non-transparent
    `backgroundConfig.fill` is set; no-op otherwise.
*/
function emitBackgroundRect(
  viz: Viz,
  out: SceneNode[],
  xRange: number[],
  yRange: number[],
): void {
  // Background Rect: skip rendering when transparent (the default) — under
  // the scene path it would emit a 5th `rect.d3plus-render-rect` that
  // confuses bar-counting tests. When a user customizes
  // `backgroundConfig.fill` to a real color, render it normally.
  const bgConfig = viz._backgroundConfig;
  if (bgConfig && bgConfig.fill && bgConfig.fill !== "transparent") {
    // Coords are relative to `_chartTransform` (margin.left, margin.top +
    // x2Height + topOffset), the origin `xRange` is already measured from.
    // yRange[0] = x2Height, so the y simplification is
    // (yRange[1] - yRange[0]) / 2.
    const bgRect = makeShape("Rect")
      .renderMode("compute")
      .data([{}])
      .x(xRange[0] + (xRange[1] - xRange[0]) / 2)
      .width(xRange[1] - xRange[0])
      .y((yRange[1] - yRange[0]) / 2)
      .height(yRange[1] - yRange[0])
      .config(bgConfig);
    bgRect.render();
    // Background must sit BEHIND chart shapes. Unshift onto `out` so
    // the z-order survives even if a future emit step pushes nodes
    // before this point (i.e. the invariant is enforced at the call
    // site rather than relying on the upstream contract that `out` is
    // empty here). `unshift(...nodes)` is O(out.length + nodes.length)
    // which is fine — `out` carries axis-queue items, not the full
    // shape scene, so the prepend is a few entries at most.
    const bgNodes = collectComputed(bgRect);
    out.unshift(...bgNodes);
  }
}

/** Builds the per-shape `shapeConfig` object shared across the shape loop. */
function buildShapeConfig(
  viz: Viz,
  x: PlotAxisFn,
  y: PlotAxisFn,
  domains: Record<string, number[]>,
  yOffset: number,
): Record<string, unknown> {
  const discrete = vizDiscrete(viz) || "x";
  const baseline = plotBaseline(viz);

  return markSharedConfig({
    discrete: vizDiscrete(viz),
    duration: effectiveDuration(viz),
    label: (d: PlotDatum) => viz._drawLabel(d.data, d.i),
    x: (d: PlotDatum) => (d.x2 !== undefined ? x(d.x2, "x2") : x(d.x)),
    x0:
      discrete === "x"
        ? (d: PlotDatum) => (d.x2 ? x(d.x2, "x2") : x(d.x))
        : x(typeof baseline === "number" ? baseline : domains.x[0]),
    x1:
      discrete === "x"
        ? null
        : (d: PlotDatum) => (d.x2 ? x(d.x2, "x2") : x(d.x)),
    y: (d: PlotDatum) => (d.y2 !== undefined ? y(d.y2, "y2") : y(d.y)),
    y0:
      discrete === "y"
        ? (d: PlotDatum) => (d.y2 ? y(d.y2, "y2") : y(d.y))
        : y(typeof baseline === "number" ? baseline : domains.y[0]) - yOffset,
    y1:
      discrete === "y"
        ? null
        : (d: PlotDatum) => (d.y2 ? y(d.y2, "y2") : y(d.y) - yOffset),
  });
}

/** Runs the main shape loop, pushing each shape's scene nodes onto `out`. */
function emitShapeLoop(
  viz: Viz,
  out: SceneNode[],
  pCtx: PlotPaintContext,
  mCtx: PlotMeasureResult,
  shapeConfig: Record<string, unknown>,
): void {
  const {
    shapeData,
    domains,
    discreteKeys,
    stackData,
    stackKeys,
    xDomain,
    yDomain,
  } = pCtx;
  const {xScale, yScale} = pCtx;
  const {labelWidths, largestLabel} = pCtx;
  const {width} = pCtx;
  const {opp, showLineLabels} = pCtx;
  const {x, y, xRange, yRange, labelPositions, yOffset} = mCtx;

  const events = Object.keys(viz.schema.on);
  // Precompute id→index and discrete→index Maps once per draw. Without
  // them the per-datum closures below run two linear `Array.indexOf`
  // scans for every shape coord access — O(stackKeys + discreteKeys)
  // per datum, per coord, per draw. For dense stacked plots (~5k
  // shapes × 4 coord reads × ~50 indexOf scans) that's millions of
  // comparisons per draw before scale evaluation.
  const stackKeyIndex = new Map<unknown, number>();
  for (let i = 0; i < stackKeys.length; i++) stackKeyIndex.set(stackKeys[i], i);
  const discreteKeyIndex = new Map<unknown, number>();
  for (let i = 0; i < discreteKeys.length; i++)
    discreteKeyIndex.set(discreteKeys[i], i);
  const shapeCtx: ShapeEmitContext = {
    viz,
    shapeConfig,
    events,
    x,
    y,
    xScale,
    yScale,
    xDomain,
    yDomain,
    xRange,
    yRange,
    opp,
    domains,
    stackData,
    stackKeyIndex,
    discreteKeyIndex,
    showLineLabels,
    labelWidths,
    largestLabel,
    labelPositions,
    width,
    values: [],
    valueExtent: valueAxisExtent(viz, {x2Height: pCtx.x2Height, yOffset}),
    barLabelsOnAxis: pCtx.barLabelsOnAxis,
    insetBottom: mCtx.insetBottom ?? 0,
    x2Height: pCtx.x2Height,
    zoomRanges: pCtx.zoomRanges,
    missingRows: pCtx.missingRows,
    valueScale: plotValueScale(
      viz,
      shapeData.flatMap(([, rows]) => rows) as unknown as PlotDatum[],
    ),
  };
  setDatumColor(viz, shapeCtx.valueScale);
  // `order` joins each series' points along its path (see `Plot/orderPath.ts`).
  const order = orderOf(viz);
  if (order) {
    const {marks, decor} = orderedMarks(shapeCtx, shapeData, order);
    out.push(...barHitsFirst(marks), ...decor);
    return;
  }
  out.push(
    ...barHitsFirst(
      shapeData.flatMap(([key, values]) =>
        emitShape({...shapeCtx, values}, key),
      ),
    ),
  );
}

/** Runs shape exits in compute mode and updates `viz._previousShapes`. */
function emitShapeExits(
  viz: Viz,
  shapeData: [string, DataPoint[]][],
  shapeConfig: Record<string, unknown>,
): void {
  const dataShapes = shapeData.map(([key]) => key);
  if (dataShapes.includes("Line")) {
    if (viz._confidence) dataShapes.push("Area");
    if (viz._lineMarkers) dataShapes.push("Circle");
  }
  // A chart's own emitters draw with registry shapes, so their keys have nothing to exit.
  const exitShapes = viz._previousShapes!.filter(
    d => !dataShapes.includes(d) && !viz._plotShapeEmitters?.[d],
  );

  // Run exits in compute mode so Box/Whisker/Shape don't fall through
  // to their body-svg / body-div fallback when `_select` is unset.
  // Without `.renderMode("compute")` here, every exited shape would
  // leak a detached <svg> (Box) or <div> (Shape) into <body>.
  exitShapes.forEach(shape => {
    const inst = makeShape(shape);
    if (typeof inst.renderMode === "function") inst.renderMode("compute");
    if (typeof inst.select === "function") inst.select(null);
    inst.config(shapeConfig).data([]).render();
  });

  viz._previousShapes = dataShapes;
}

const isGridNode = (node: SceneNode): boolean =>
  typeof node.key === "string" && node.key.startsWith("grid-");

/**
    Stamps `interactionGroup: "axis"` onto an axis scene subtree so the pointer
    bridge can skip shape tooltips on axis ticks, and so the hover/active
    dimming pass leaves the axes at full opacity.
*/
const tagAxisGroup = (node: SceneNode): void => {
  (node as {interactionGroup?: string}).interactionGroup = "axis";
  const kids = (node as {children?: SceneNode[]}).children;
  if (kids) for (const child of kids) tagAxisGroup(child);
};

/**
    Drains the deferred axis-scene queue, splitting each axis into its
    gridline children (rendered behind the data shapes) and everything else
    — ticks, tick labels, domain bar, title — which stays on top. Each axis
    is wrapped in a group with its axis-relative transform; the chart-cells
    group's `_chartTransform` composes with this to land at the right
    absolute position. A discrete axis's tick labels follow the hover (see
    `tagHoverTicks`), matched on the marks' value for that axis, and any
    axis's follow what the chart's `_tickHoverMatch` gives for it.
*/
function collectAxisScenes(
  viz: Viz,
  axisSceneQueue: PlotMeasureResult["axisSceneQueue"],
): {grid: SceneNode[]; rest: SceneNode[]} {
  const grid: SceneNode[] = [];
  const rest: SceneNode[] = [];
  axisSceneQueue.forEach(entry => {
    const {key, transform, axis, gridOnly} = entry;
    if (!axis || typeof axis.toScene !== "function") return;
    const scene = axis.toScene();
    if (!scene) return;
    const name = key.replace(/^plot-|-axis$/g, "");
    const match = viz._tickHoverMatch?.[name as "x" | "y" | "x2" | "y2"];
    if (match || discreteAxis(axis)) tagHoverTicks(scene, name, match);
    const children = scene.children || [];
    const gridChildren = children.filter(isGridNode);
    const restChildren = children.filter(c => !isGridNode(c));
    if (gridChildren.length) {
      const g: SceneNode = {
        type: "group",
        key: `${key}-grid`,
        transform,
        children: gridChildren,
      };
      tagAxisGroup(g);
      grid.push(g);
    }
    if (restChildren.length && !gridOnly) {
      const r: SceneNode = {
        type: "group",
        key,
        transform,
        children: crossChildren(restChildren, entry.cross, key),
      };
      tagAxisGroup(r);
      rest.push(r);
    }
  });
  return {grid, rest};
}

/**
    EMIT phase of plotPaint. Takes the `PlotMeasureResult` from
    `renderAxes` and produces ALL the scene nodes: background rect,
    connector lines, back/front annotations, the main shape loop, line
    markers, and the deferred axis scenes (drained from the queue).
    Returns the flat `SceneNode[]` array that the caller (`Plot._paint`)
    merges into `_chartScene`.
*/
export function plotEmit(
  viz: Viz,
  pCtx: PlotPaintContext,
  mCtx: PlotMeasureResult,
  clip?: ClipShape,
): SceneNode[] {
  const out: SceneNode[] = [];

  const {shapeData, domains} = pCtx;
  const {labelWidths} = pCtx;
  const {x, y, xRange, yRange, yOffset, axisSceneQueue} = mCtx;

  const axisScenes = collectAxisScenes(viz, axisSceneQueue);

  emitBackgroundRect(viz, out, xRange, yRange);

  // Gridlines sit just above the background, behind the data shapes, with
  // each axis break's lines across the plot among them.
  out.push(...axisScenes.grid);
  out.push(...breakLineNodes(viz, {xRange, yRange, x2Height: pCtx.x2Height}));
  out.push(...facetContextSlot(viz));

  out.push(...emitLineLabelConnectors(viz, labelWidths));

  const forecast = forecastRows(shapeData);
  const frame = plotAnnotationFrame(viz, {
    x,
    y,
    xRange,
    yRange,
    x2Height: pCtx.x2Height,
    x2Exists: pCtx.x2Exists,
    y2Exists: pCtx.y2Exists,
    slots: forecast.slots,
  });
  const frontAnnotations = emitAnnotations(
    viz,
    out,
    {x, y, frame},
    domains,
    yOffset,
  );

  // The forecast backdrop, rule and label sit behind the data marks.
  out.push(
    ...emitForecast(viz, forecast.rows, {x, y, xRange, yRange}, forecast.slots),
  );

  // Trend lines sit behind the marks they summarize. They and the shapes
  // are the data marks: where the domains cut them off, they are clipped
  // to the plot area (labels aside). A zoomed view's own clip already
  // confines them, so there they keep their groups with no clip, and a
  // zoom's frames tween.
  const marks: SceneNode[] = emitTrendLines(viz, x, y);

  const shapeConfig = buildShapeConfig(viz, x, y, domains, yOffset);

  // An underlay (Waterfall's connectors) sits behind the shapes, among the
  // data marks: it's drawn at data values a domain can cut off.
  const shapesStart = marks.length;
  emitShapeLoop(viz, marks, pCtx, mCtx, shapeConfig);
  // An emitter's own axis (Candlestick's volume axis) paints with the
  // plot's axes, clear of the plot's clips and masks.
  const shapeAxes = takeAxisNodes(marks, shapesStart);
  if (viz._plotUnderlay)
    marks.splice(
      shapesStart,
      0,
      ...viz._plotUnderlay(marks.slice(shapesStart), x, y),
    );
  // Shapes that each show their legend entry's name hide the default legend.
  countShapeLabels(viz, marks.slice(shapesStart));
  // Labels along the lines and the stacked bands sit above the marks.
  const edges = plotEdges(xRange, yRange, pCtx.x2Height);
  // Trend labels go last, to clear the line labels.
  marks.push(...emitAlongLabels(viz, marks, edges));
  marks.push(...holdAreaLabels(emitAreaLabels(viz, marks, edges)));
  marks.push(...emitTrendLabels(viz, x, y, edges, marks));
  // Outlier rings and their labels go over the marks, clear of every label.
  marks.splice(0, marks.length, ...withOutliers(viz, marks, {x, y, edges}));
  // The plot area reaches down through any room reserved under the value
  // axis's range (see `_plotInsetBottom`), so marks drawn there stay.
  const clipRange = [yRange[0], yRange[1] + (mCtx.insetBottom ?? 0)];
  out.push(
    ...clipToPlotArea(
      marks,
      clip
        ? undefined
        : {xRange, yRange: clipRange, x2Height: pCtx.x2Height, yOffset},
      maskedGaps(viz, {xRange, yRange, x2Height: pCtx.x2Height}),
    ),
  );

  emitShapeExits(viz, shapeData, shapeConfig);

  // Front annotations go AFTER the shape loop so they render above shapes,
  // with reference labels moved clear of the data labels.
  out.push(
    ...placeReferenceLabels(
      frontAnnotations,
      markBoxes(marks, undefined, notText, true),
      frame.plot,
    ),
  );

  // A zoomable plot keeps everything but the axes in one stably-keyed group
  // that clips to the plot rect while zoomed (see `Plot/plotZoom.ts`), so
  // rescaled shapes can't paint over the axes. The group is emitted
  // unzoomed too, so the first zoom tick updates it in place rather than
  // re-entering every shape.
  // Breaks with a mask cut their gap across everything below the axes.
  const masked = maskBreaks(viz, out, {
    xRange,
    yRange,
    x2Height: pCtx.x2Height,
  });
  const content = viz.schema.zoom
    ? [
        {
          type: "group",
          key: PLOT_ZOOM_CONTENT_KEY,
          ...(clip ? {clip} : {}),
          children: masked,
        } as SceneNode,
      ]
    : masked;

  const endLabels = emitEndLabels(viz._xAxis!, mCtx.xEndLabels ?? []);
  if (endLabels) tagAxisGroup(endLabels);

  // Ticks, tick labels, domain bar, title, and end labels render on top of the shapes.
  return [
    ...content,
    // The marginal strips sit outside the plot area, clear of its clips.
    ...emitMarginals(viz, pCtx.data as PlotDatum[], {
      ...mCtx,
      x2Height: pCtx.x2Height,
    }),
    ...shapeAxes,
    ...axisScenes.rest,
    ...(endLabels ? [endLabels] : []),
  ];
}

/** Whether a node is neither a group nor text, so `markBoxes` skips it when collecting label boxes. */
const notText = (node: SceneNode): boolean =>
  node.type !== "group" && node.type !== "text";

/** Removes the axis-tagged nodes from `nodes` (from index `start` on) and returns them. */
function takeAxisNodes(nodes: SceneNode[], start: number): SceneNode[] {
  const axes: SceneNode[] = [];
  for (let i = nodes.length - 1; i >= start; i--)
    if ((nodes[i] as {interactionGroup?: string}).interactionGroup === "axis")
      axes.unshift(...nodes.splice(i, 1));
  return axes;
}

/** Key of the group `plotEmit` wraps a zoomable plot's non-axis content in. */
export const PLOT_ZOOM_CONTENT_KEY = "plot-zoom-content";

/**
    Plot paint phase as a free function — orchestrates the axis render +
    EMIT.

    `renderAxes` (in `./axes.js`) renders the production axes, solves the
    final ranges/offsets, and sets `viz._xFunc`/`viz._yFunc`; `plotEmit`
    then produces the scene nodes (background rect → connectors → back
    annotations → shape loop → line markers → front annotations → axis
    scenes). `Plot._paint` is a thin shim that concats the returned nodes
    onto `viz._chartScene`.

    @param viz  The Plot instance (or any subclass: BarChart, LinePlot, …).
    @param pCtx Cross-phase locals produced by `Plot._draw`.
*/
export function plotPaint(viz: Viz, pCtx: PlotPaintContext): SceneNode[] {
  return plotPaintMeasured(viz, pCtx).nodes;
}

/**
    `plotPaint` that also returns the solved axis layout, and accepts a
    `frozen` layout to repaint against (plus a clip for the plot content) —
    how a zoom repaints the plot with rescaled domains.
*/
export function plotPaintMeasured(
  viz: Viz,
  pCtx: PlotPaintContext,
  frozen?: PlotMeasureResult,
  clip?: ClipShape,
): {nodes: SceneNode[]; layout: PlotMeasureResult} {
  const layout = renderAxes(viz, pCtx, frozen);
  // The drill-down morph's fractions are measured against the plot's actual
  // measured pixel rect — Plot bakes margins/axis offsets directly into
  // shape coordinates (no separate _chartTransform the way Treemap/Pack
  // have), so xRange/yRange already are that local rect.
  const {xRange, yRange} = layout;
  viz._bodyRect = {
    x: xRange[0],
    y: yRange[0],
    width: xRange[1] - xRange[0],
    height: yRange[1] - yRange[0],
  };
  viz._plotAxisDomains = {
    x: viz._xAxis?._d3Scale?.domain() ?? [],
    y: viz._yAxis?._d3Scale?.domain() ?? [],
  };
  // `xRange` is measured from the chart area's left edge, which is where
  // `_chartTransform` puts content space's origin.
  // The plot area takes in any room reserved under the value axis, which
  // charts draw into (Candlestick's volume strip).
  viz._plotArea = {
    x: xRange[0],
    y: 0,
    width: xRange[1] - xRange[0],
    height: yRange[1] - yRange[0] + (layout.insetBottom ?? 0),
  };
  return {nodes: plotEmit(viz, pCtx, layout, clip), layout};
}
