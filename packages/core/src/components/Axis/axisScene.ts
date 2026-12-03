/**
    The axis's backend-agnostic scene: gridlines and the domain bar emitted
    natively, composed with the tick Shape's and title TextBox's scenes.
*/
import type {DataPoint} from "@d3plus/data";
import type {GroupNode, Paint, SceneNode, Transform} from "@d3plus/render";

import type Axis from "./Axis.js";
import {insideLabels} from "./axisInside.js";
import {textHalo} from "../../charts/features/textHalo.js";
import {inkBackground} from "../../utils/themeInk.js";
import {axisBarNodes} from "./axisBreak.js";
import {configureLevelBox} from "./axisLevels.js";
import TextBox from "../TextBox.js";
import {
  stampLevelTooltips,
  stampTickTooltips,
  stampTitleTooltip,
  tickRank,
} from "./axisTooltipTargets.js";

/**
    The title nodes `axisToScene` composes, so a chart that moves an axis
    (see `crossAt`) can keep its title at the edge.
*/
export const axisTitleNodes = new WeakSet<SceneNode>();

/** The halo width of inline tick labels (see `tickLabelPosition: "inside"`), in pixels. */
const INSIDE_LABEL_HALO = 3;

/**
    Converts an attribute-style config (e.g. gridConfig, barConfig) into a Paint.
    @private
*/
export function configToPaint(
  axis: Axis,
  cfg: Record<string, unknown>,
  datum?: unknown,
  index = 0,
): Paint {
  // Resolve a config value that may be a function (d3-selection style
  // accessor invocation pattern) or a literal. Functions are evaluated
  // against the Axis instance and receive the datum + index, so per-line
  // accessors (e.g. Plot's gridConfig.stroke, which reads `d.id` to make
  // the boundary line transparent) resolve correctly.
  const resolve = (v: unknown): unknown => {
    if (typeof v === "function") {
      try {
        return (v as (this: unknown, d: unknown, i: number) => unknown).call(
          axis,
          datum,
          index,
        );
      } catch {
        return undefined;
      }
    }
    return v;
  };
  const p: Paint = {};
  const stroke = resolve(cfg.stroke);
  if (stroke != null) p.stroke = String(stroke);
  const strokeWidth = resolve(cfg["stroke-width"]);
  if (strokeWidth != null) p.strokeWidth = Number(strokeWidth);
  const strokeOpacity = resolve(cfg["stroke-opacity"]);
  if (strokeOpacity != null) p.strokeOpacity = Number(strokeOpacity);
  const strokeLinecap = resolve(cfg["stroke-linecap"]);
  if (strokeLinecap != null)
    p.strokeLinecap = strokeLinecap as Paint["strokeLinecap"];
  const dasharray = resolve(cfg["stroke-dasharray"]);
  if (dasharray != null) {
    const parts = String(dasharray)
      .split(/[\s,]+/)
      .map(Number)
      .filter(n => Number.isFinite(n));
    if (parts.length) p.strokeDasharray = parts;
  }
  const opacity = resolve(cfg.opacity);
  if (opacity != null) p.opacity = Number(opacity);
  const fill = resolve(cfg.fill);
  if (fill != null) p.fill = String(fill);
  return p;
}

/**
    Replicates _gridPosition's math to compute each gridline's endpoints in the
    axis's internal coordinate space: of its grid lines, or of `data` (such
    as its minor grid lines).
    @private
*/
export function gridLinePoints(
  axis: Axis,
  data: {id: unknown}[] | undefined = axis._gridLineData,
): {points: [number, number][]}[] {
  if (!data || !data.length) return [];
  const {height, x: xKey, y: yKey, opposite} = axis._position;
  const offset = axis._margin[opposite];
  const position = ["top", "left"].includes(axis.schema.orient)
    ? axis._outerBounds[yKey] + axis._outerBounds[height] - offset
    : axis._outerBounds[yKey] + offset;
  const size = ["top", "left"].includes(axis.schema.orient) ? offset : -offset;
  const xDiff =
    axis.schema.scale === "band" ? axis._d3Scale!.bandwidth!() / 2 : 0;
  const isHorizontalAxis = xKey === "x";
  return data.map(d => {
    const xPos = (axis._getPosition(d.id) as number) + xDiff;
    const a: [number, number] = isHorizontalAxis
      ? [xPos, position]
      : [position, xPos];
    const b: [number, number] = isHorizontalAxis
      ? [xPos, position + size]
      : [position + size, xPos];
    return {points: [a, b]};
  });
}

/**
    Replicates _barPosition's math to compute the domain-bar endpoints.
    @private
*/
export function barLinePoints(axis: Axis): {points: [number, number][]} | null {
  if (!axis._d3Scale && !axis._d3ScaleNegative) return null;
  const {height, x: xKey, y: yKey, opposite} = axis._position;
  const offset = axis._margin[opposite];
  const position = ["top", "left"].includes(axis.schema.orient)
    ? axis._outerBounds[yKey] + axis._outerBounds[height] - offset
    : axis._outerBounds[yKey] + offset;
  // A point scale's outer padding splits between its ends by `align`.
  const align =
    axis.schema.scale === "point" && axis._d3Scale!.align
      ? axis._d3Scale!.align()
      : 0.5;
  const x1mod =
    axis.schema.scale === "band"
      ? axis._d3Scale!.step!() - axis._d3Scale!.bandwidth!()
      : axis.schema.scale === "point"
        ? axis._d3Scale!.step!() * axis._d3Scale!.padding!() * 2 * align
        : 0;
  const x2mod =
    axis.schema.scale === "band"
      ? axis._d3Scale!.step!()
      : axis.schema.scale === "point"
        ? axis._d3Scale!.step!() * axis._d3Scale!.padding!() * 2 * (1 - align)
        : 0;
  const sortedDomain = (
    axis._d3ScaleNegative ? axis._d3ScaleNegative.domain() : []
  )
    .concat(axis._d3Scale ? axis._d3Scale.domain() : [])
    .sort((a, b) => (a as number) - (b as number));
  if (!sortedDomain.length) return null;
  const x1 = (axis._getPosition(sortedDomain[0]) as number) - x1mod;
  const x2 =
    (axis._getPosition(sortedDomain[sortedDomain.length - 1]) as number) +
    x2mod;
  const isHorizontalAxis = xKey === "x";
  return {
    points: isHorizontalAxis
      ? [
          [x1, position],
          [x2, position],
        ]
      : [
          [position, x1],
          [position, x2],
        ],
  };
}

/**
    The outer level rows the last layout pass laid out (see `levels`): each
    row's labels centered across their groups, and a divider between
    neighboring groups, from the axis line out through the outermost row
    the groups it divides belong to, styled as the axis line is under
    `levelDividerConfig`.
    @private
*/
export function levelNodes(axis: Axis): SceneNode[] {
  const layout = axis._levelLayout;
  if (!layout) return [];
  const {height, x: xKey, y: yKey, opposite} = axis._position;
  const flip = ["top", "left"].includes(axis.schema.orient);
  const sign = flip ? -1 : 1;
  const line = flip
    ? axis._outerBounds[yKey] +
      axis._outerBounds[height] -
      axis._margin[opposite]
    : axis._outerBounds[yKey] + axis._margin[opposite];
  const horizontal = xKey === "x";
  const at = (along: number, across: number): [number, number] =>
    horizontal ? [along, across] : [across, along];

  // Where each row starts, past the axis line.
  const starts: number[] = [];
  layout.rows.reduce((start, row) => {
    starts.push(start);
    return start + row.depth;
  }, layout.start);

  const paint = configToPaint(axis, {
    ...(axis.schema.barConfig as Record<string, unknown>),
    ...(axis.schema.levelDividerConfig as Record<string, unknown>),
  });
  const nodes: SceneNode[] = layout.dividers.map((divider, i) => {
    const row = layout.rows[divider.row];
    const end = starts[divider.row] + row.text;
    // A divider kept clear of the tick labels starts at its first row.
    const from = divider.clear ? starts[0] : 0;
    return {
      type: "line",
      key: `level-divider-${i}`,
      points: [
        at(divider.at, line + sign * from),
        at(divider.at, line + sign * end),
      ],
      paint,
    };
  });

  const data = layout.rows.flatMap((row, r) =>
    row.boxes.map(box => {
      const near = line + sign * starts[r];
      const across = flip ? near - row.text : near;
      const p = horizontal ? (axis.schema.padding as number) : 0;
      return {
        id: box.id,
        text: box.text,
        value: box.value,
        level: box.level,
        [xKey]: box.lo + p / 2,
        [yKey]: across,
        [horizontal ? "width" : "height"]: Math.max(0, box.hi - box.lo - p),
        [horizontal ? "height" : "width"]: row.text,
      };
    }),
  );
  if (data.length) {
    const box = configureLevelBox(
      new TextBox().renderMode("compute"),
      axis,
    ).data(data as unknown as DataPoint[]);
    const labels = box.toScene().children as SceneNode[];
    stampLevelTooltips(labels, axis.schema.tickTooltip);
    nodes.push(...labels);
  }
  return nodes;
}

/**
    Produces a backend-agnostic scene graph for the axis with no DOM dependency:
    gridlines + domain bar emitted natively, tick marks/labels composed from the
    tick Shape's toScene(), and the title from the title TextBox's toScene().
    @private
*/
export function axisToScene(axis: Axis): GroupNode {
  const children: SceneNode[] = [];

  // Minor grid lines sit beneath the grid lines.
  const minorData = axis._minorGridLineData ?? [];
  gridLinePoints(axis, minorData).forEach((g, i) => {
    children.push({
      type: "line",
      key: `grid-minor-${i}`,
      points: g.points,
      paint: configToPaint(
        axis,
        axis.schema.minorGridConfig as Record<string, unknown>,
        minorData[i],
        i,
      ),
    });
  });

  const gridData = axis._gridLineData ?? [];
  gridLinePoints(axis).forEach((g, i) => {
    const gridPaint = configToPaint(
      axis,
      axis.schema.gridConfig as Record<string, unknown>,
      gridData[i],
      i,
    );
    children.push({
      type: "line",
      key: `grid-${i}`,
      points: g.points,
      paint: gridPaint,
    });
  });

  const tickGroup =
    axis._tickShape && typeof axis._tickShape.toScene === "function"
      ? (axis._tickShape.toScene() as GroupNode)
      : null;
  if (tickGroup) children.push(tickGroup);
  // Tick LABELS — appended here because Shape.toScene no longer
  // includes _labelClass children (collectComputed is the canonical
  // aggregator for the chart pipeline; Axis composes labels itself).
  if (axis._tickShape) {
    const lbl = (
      axis._tickShape as {
        _labelClass?: {toScene?: () => GroupNode; _data?: unknown[]};
      }
    )._labelClass;
    if (
      lbl &&
      typeof lbl.toScene === "function" &&
      lbl._data &&
      lbl._data.length
    ) {
      const lblScene = lbl.toScene();
      if (lblScene && Array.isArray(lblScene.children)) {
        // Inline labels sit over the marks, haloed in the background color.
        const labels = insideLabels(axis)
          ? textHalo(
              lblScene.children as SceneNode[],
              inkBackground(axis),
              INSIDE_LABEL_HALO,
            )
          : (lblScene.children as SceneNode[]);
        stampTickTooltips(labels, axis.schema.tickTooltip, tickRank(axis));
        children.push(...labels);
      }
    }
  }

  children.push(...levelNodes(axis));

  const bar = barLinePoints(axis);
  if (bar)
    children.push(
      ...axisBarNodes(axis, bar.points, cfg => configToPaint(axis, cfg)),
    );

  if (
    axis._titleClass &&
    typeof (axis._titleClass as {toScene?: unknown}).toScene === "function" &&
    (axis._titleClass as {_data?: unknown[]})._data &&
    ((axis._titleClass as {_data?: unknown[]})._data as unknown[]).length
  ) {
    const title = (axis._titleClass as {toScene: () => GroupNode}).toScene();
    stampTitleTooltip([title], axis.schema.title, axis.schema.titleTooltip);
    axisTitleNodes.add(title);
    children.push(title);
  }

  // The axis was placed inside a container the caller positioned (e.g. Plot's
  // xGroup); preserve that placement on the scene root.
  let transform: Transform | undefined;
  const node =
    axis._select && typeof axis._select.node === "function"
      ? (axis._select.node() as Element | null)
      : null;
  if (node && typeof node.getAttribute === "function") {
    const attr = node.getAttribute("transform");
    if (attr) {
      const m = /translate\(\s*([-\d.eE]+)[\s,]+([-\d.eE]+)/.exec(attr);
      if (m) transform = {x: Number(m[1]), y: Number(m[2])};
    }
  }

  return {
    type: "group",
    key: `Axis-${axis._uuid.slice(0, 8)}`,
    ...(transform ? {transform} : {}),
    children,
  };
}
