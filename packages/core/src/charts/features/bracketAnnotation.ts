/**
    `"Bracket"` annotations: a bracket along an edge of the plot spanning
    `from`–`to` on an axis (a time axis takes dates; a category axis of bars
    spans the whole slots of its end categories), with its ends turned in
    toward the data and its label between it and the plot's edge. An x
    bracket runs along the top of the plot (or the bottom), a y bracket
    along its right side (or the left). An end cut off by the plot's edge
    is left open.
*/
import type {LineNode, Paint, SceneNode} from "@d3plus/render";

import {parseDash} from "../../shapes/Shape.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  axisSpan,
  clipSpan,
  isVertical,
  type AnnotationAxis,
  type AnnotationFrame,
  type PlotRect,
} from "./annotationFrame.js";
import {
  annotationTextNode,
  annotationTextStyle,
  wrapAnnotationText,
  type TextAlign,
} from "./annotationText.js";
import type {Annotation, AnnotationRef} from "./annotationTypes.js";
import type {Point} from "./calloutLayout.js";

/** The annotation shape that draws a bracket. */
export const BRACKET = "Bracket";

/** The plot edges a bracket can run along. */
export type BracketSide = "top" | "bottom" | "left" | "right";

/** The gap between a bracket and its label, in pixels. */
const LABEL_GAP = 3;

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/**
    The edge a bracket on `axis` runs along: its `side` when that suits the
    axis, else the top for an x bracket and the right for a y bracket.
    @param axis The axis.
    @param side The side asked for.
*/
export function bracketSide(axis: AnnotationAxis, side: unknown): BracketSide {
  if (isVertical(axis)) return side === "left" ? "left" : "right";
  return side === "bottom" ? "bottom" : "top";
}

/** A bracket's line and where its label goes. */
export interface BracketGeometry {
  /** The bracket: an end tick, the span, the other end tick (an open end has none). */
  points: Point[];
  /** Where the label's block goes: its top at `y`, lined up against `x` by `align`. */
  label: {x: number; y: number; align: TextAlign};
}

/**
    A bracket's geometry: the span `[lo, hi]` along the plot's edge on
    `side`, `offset` pixels in from it with a label of `labelSize` (none
    when null) between it and the edge, and `tick`-pixel ends turned toward
    the data, at each end the span keeps (`open` ends have none).
    @param plot The plot area.
    @param span The span, in pixels along the bracket's axis.
    @param opts The side, the offset, the tick length, the label size, and which ends are open.
*/
export function bracketGeometry(
  plot: PlotRect,
  [lo, hi]: [number, number],
  opts: {
    side: BracketSide;
    offset: number;
    tick: number;
    labelSize: {width: number; height: number} | null;
    open?: [boolean, boolean];
  },
): BracketGeometry {
  const {side, offset, tick, labelSize} = opts;
  const open = opts.open ?? [false, false];
  const room = labelSize
    ? (side === "top" || side === "bottom"
        ? labelSize.height
        : labelSize.width) + LABEL_GAP
    : 0;
  // The bracket's position across its axis, and the way its ends turn.
  const inward = side === "top" || side === "left" ? 1 : -1;
  const edge =
    side === "top"
      ? plot.y0
      : side === "bottom"
        ? plot.y1
        : side === "left"
          ? plot.x0
          : plot.x1;
  const at = edge + inward * (offset + room);
  const end = at + inward * tick;
  const vertical = side === "left" || side === "right";
  const pt = (along: number, across: number): Point =>
    vertical ? [across, along] : [along, across];
  const points: Point[] = [];
  if (!open[0]) points.push(pt(lo, end));
  points.push(pt(lo, at), pt(hi, at));
  if (!open[1]) points.push(pt(hi, end));
  const mid = (lo + hi) / 2;
  const outer = edge + inward * offset;
  let label: BracketGeometry["label"];
  if (vertical) {
    const h = labelSize?.height ?? 0;
    const y = Math.max(plot.y0, Math.min(mid - h / 2, plot.y1 - h));
    label = {x: outer, y, align: side === "left" ? "start" : "end"};
  } else {
    const w = labelSize?.width ?? 0;
    const x = Math.max(plot.x0 + w / 2, Math.min(mid, plot.x1 - w / 2));
    const h = labelSize?.height ?? 0;
    label = {x, y: side === "top" ? outer : outer - h, align: "middle"};
  }
  return {points, label};
}

/**
    The scene of a Bracket annotation: its line and label. Nothing when its
    span has no position on the axis or lies outside the plot.
    @param viz The chart.
    @param annotation The Bracket annotation.
    @param frame The plot area and its axes.
    @param key The annotation's key, which prefixes its nodes'.
*/
export function bracketNodes(
  viz: VizInstance,
  annotation: Annotation,
  frame: AnnotationFrame,
  key: string,
): SceneNode[] {
  const axis = (
    ["x", "y", "x2", "y2"].includes(annotation.axis as string)
      ? annotation.axis
      : "x"
  ) as AnnotationAxis;
  const span = axisSpan(
    frame,
    axis,
    [annotation.from, annotation.to],
    annotation.ref as AnnotationRef | undefined,
  );
  const {plot} = frame;
  const vertical = isVertical(axis);
  const [min, max] = vertical ? [plot.y0, plot.y1] : [plot.x0, plot.x1];
  const clipped = span && clipSpan(span, min, max);
  if (!span || !clipped) return [];
  const style = annotationTextStyle(viz, k => annotation[k]);
  const text = annotation.label;
  const block =
    text === undefined || text === null || text === false || text === ""
      ? null
      : wrapAnnotationText(`${text}`, style);
  const labeled = block && block.lines.length ? block : null;
  const geometry = bracketGeometry(plot, clipped, {
    side: bracketSide(axis, annotation.side),
    offset: Math.max(0, num(annotation.offset, 4)),
    tick: Math.max(0, num(annotation.tickSize, 6)),
    labelSize: labeled,
    open: [clipped[0] > span[0] + 0.5, clipped[1] < span[1] - 0.5],
  });
  const paint: Paint = {
    fill: "none",
    stroke: (annotation.stroke as string) || style.fontColor,
    strokeWidth: num(annotation.strokeWidth, 1),
    strokeOpacity: num(annotation.strokeOpacity, 1),
  };
  const dash = parseDash(annotation.strokeDasharray);
  if (dash) paint.strokeDasharray = dash;
  const out: SceneNode[] = [
    {
      type: "line",
      key: `${key}-bracket`,
      interactive: false,
      points: geometry.points,
      curve: "linear",
      paint,
    } as LineNode,
  ];
  if (labeled)
    out.push(
      annotationTextNode(labeled, style, {
        key: `${key}-label`,
        ...geometry.label,
      }),
    );
  return out;
}
