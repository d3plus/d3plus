/**
    `"Bracket"` annotations: a bracket outside the plot spanning `from`–`to`
    on an axis (a time axis takes dates; a category axis of bars spans the
    whole slots of its end categories), in the room the chart keeps for it
    (see `bracketLayout.ts`): its label nearest the plot, its line past the
    label, and its ends pointing back toward the plot. An end cut off by the plot's edge is left open.
*/
import type {LineNode, Paint, SceneNode} from "@d3plus/render";

import {parseDash} from "../../shapes/Shape.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  axisSpan,
  clipSpan,
  isVertical,
  type AnnotationFrame,
  type PlotRect,
} from "./annotationFrame.js";
import {
  annotationAriaLabel,
  annotationTextNode,
  annotationTextStyle,
  type TextAlign,
} from "./annotationText.js";
import type {Annotation, AnnotationRef} from "./annotationTypes.js";
import {
  bracketAxis,
  bracketLabel,
  bracketSide,
  bracketSizes,
  LABEL_GAP,
  type BracketSide,
} from "./bracketLayout.js";
import type {Point} from "./calloutLayout.js";

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** A bracket's line and where its label goes. */
export interface BracketGeometry {
  /** The bracket: an end tick, the span, the other end tick (an open end has none). */
  points: Point[];
  /** Where the label's block goes: its top at `y`, lined up against `x` by `align`. */
  label: {x: number; y: number; align: TextAlign};
}

/**
    A bracket's geometry beside the plot's `side`, `distance` pixels out
    from it: `offset` more out, its label of `labelSize` (none when null) in
    a band `band` pixels deep (its own depth, by default), then its line
    spanning `[lo, hi]`, its `tick`-pixel ends pointing back toward the plot
    (at each end the span keeps; `open` ends have none).
    @param plot The plot area.
    @param span The span, in pixels along the bracket's axis.
    @param opts The side, the distance out, the offset, the tick length, the label size, the label band's depth, and which ends are open.
*/
export function bracketGeometry(
  plot: PlotRect,
  [lo, hi]: [number, number],
  opts: {
    side: BracketSide;
    distance: number;
    offset: number;
    tick: number;
    labelSize: {width: number; height: number} | null;
    band?: number;
    open?: [boolean, boolean];
  },
): BracketGeometry {
  const {side, distance, offset, tick, labelSize} = opts;
  const open = opts.open ?? [false, false];
  const vertical = side === "left" || side === "right";
  const w = labelSize?.width ?? 0,
    h = labelSize?.height ?? 0;
  const band = opts.band ?? (labelSize ? Math.ceil(vertical ? w : h) : 0);
  // Out from the plot: up and left are negative.
  const outward = side === "top" || side === "left" ? -1 : 1;
  const edge =
    side === "top"
      ? plot.y0
      : side === "bottom"
        ? plot.y1
        : side === "left"
          ? plot.x0
          : plot.x1;
  const tips =
    edge + outward * (distance + offset + (band ? band + LABEL_GAP : 0));
  const at = tips + outward * tick;
  const pt = (along: number, across: number): Point =>
    vertical ? [across, along] : [along, across];
  const points: Point[] = [];
  if (!open[0]) points.push(pt(lo, tips));
  points.push(pt(lo, at), pt(hi, at));
  if (!open[1]) points.push(pt(hi, tips));
  const mid = (lo + hi) / 2;
  // The label's side nearest the line, a gap in from the ticks' tips.
  const inner = tips - outward * LABEL_GAP;
  if (vertical) {
    const y = Math.max(plot.y0, Math.min(mid - h / 2, plot.y1 - h));
    return {
      points,
      label: {x: inner, y, align: side === "left" ? "start" : "end"},
    };
  }
  const x = Math.max(plot.x0 + w / 2, Math.min(mid, plot.x1 - w / 2));
  return {
    points,
    label: {x, y: side === "top" ? inner : inner - h, align: "middle"},
  };
}

/**
    The scene of a Bracket annotation, in its row outside the plot (see
    `planBrackets`): its line, which a screen reader reads as an image named
    by the label, and its label. Nothing when its span has no position on the axis or lies
    outside the plot.
    @param viz The chart.
    @param annotation The Bracket annotation.
    @param frame The plot area, its axes, and where the room past each side starts.
    @param key The annotation's key, which prefixes its nodes'.
*/
export function bracketNodes(
  viz: VizInstance,
  annotation: Annotation,
  frame: AnnotationFrame,
  key: string,
): SceneNode[] {
  const axis = bracketAxis(annotation);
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
  const plan = viz._plotBrackets;
  // Planned without a row: its side is left to a small-multiples grid's edge.
  if (!span || !clipped || (plan && !plan.slots.has(annotation))) return [];
  const style = annotationTextStyle(viz, k => annotation[k]);
  const labeled = bracketLabel(viz, annotation);
  const slot = plan?.slots.get(annotation);
  const side = slot?.side ?? bracketSide(axis, annotation.side);
  const geometry = bracketGeometry(plot, clipped, {
    side,
    distance: (frame.edges?.[side] ?? 0) + (slot?.start ?? 0),
    ...bracketSizes(annotation),
    labelSize: labeled,
    band: slot?.band,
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
      aria: {
        role: "img",
        label: annotationAriaLabel(viz, "Bracket", annotation.label),
      },
    } as LineNode,
  ];
  if (labeled)
    out.push({
      ...annotationTextNode(labeled, style, {
        key: `${key}-label`,
        ...geometry.label,
      }),
      aria: {hidden: true},
    });
  return out;
}
