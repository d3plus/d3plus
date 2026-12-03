/**
    The room a Plot's `"Bracket"` annotations take outside its plot area,
    claimed before the axes are measured: each bracket goes on a side (an x
    bracket below the x axis's labels, or above the plot; a y bracket left
    of the y axis's labels, or right of the plot), and the brackets on a
    side share a row unless their spans overlap, when they stack outward in
    rows (columns, beside the plot). The x and y axes keep the room below
    and left of their labels (`outerSize`), before their titles; the room
    above and right of the plot lies past any x2/y2 axis and marginal strip.
*/
import type {D3Scale} from "../../utils/D3Scale.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  axisSpan,
  isVertical,
  type AnnotationAxis,
  type AnnotationFrame,
  type AxisFrame,
} from "./annotationFrame.js";
import {
  annotationTextStyle,
  wrapAnnotationText,
  type TextBlock,
} from "./annotationText.js";
import type {Annotation, AnnotationRef} from "./annotationTypes.js";

/** The annotation shape that draws a bracket. */
export const BRACKET = "Bracket";

/** The sides of the plot a bracket can run along. */
export type BracketSide = "top" | "bottom" | "left" | "right";

/** The gap between a bracket and its label, in pixels. */
export const LABEL_GAP = 3;

/** Where a bracket goes: its side, and how far out from the side's start its row begins. */
export interface BracketSlot {
  side: BracketSide;
  start: number;
}

/** The brackets' rows, and the room each side takes. */
export interface BracketPlan {
  slots: Map<Annotation, BracketSlot>;
  room: Record<BracketSide, number>;
}

/** The length the provisional spans are laid along, in pixels. */
const SPAN = 1000;

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** The axis a bracket spans: its `axis`, or `"x"`. */
export function bracketAxis(annotation: Annotation): AnnotationAxis {
  return (
    ["x", "y", "x2", "y2"].includes(annotation.axis as string)
      ? annotation.axis
      : "x"
  ) as AnnotationAxis;
}

/**
    The side a bracket on `axis` runs along: its `side` when that suits the
    axis, else below the plot for an x bracket (above, for x2) and left of
    it for a y bracket (right, for y2).
    @param axis The axis.
    @param side The side asked for.
*/
export function bracketSide(axis: AnnotationAxis, side: unknown): BracketSide {
  if (isVertical(axis)) {
    if (side === "left" || side === "right") return side;
    return axis === "y2" ? "right" : "left";
  }
  if (side === "top" || side === "bottom") return side;
  return axis === "x2" ? "top" : "bottom";
}

/** A bracket's gap from what lies inside it, and its end ticks' length. */
export function bracketSizes(annotation: Annotation): {
  offset: number;
  tick: number;
} {
  return {
    offset: Math.max(0, num(annotation.offset, 4)),
    tick: Math.max(0, num(annotation.tickSize, 6)),
  };
}

/** A bracket's label wrapped, or null when it has none. */
export function bracketLabel(
  viz: VizInstance,
  annotation: Annotation,
): TextBlock | null {
  const text = annotation.label;
  if (text === undefined || text === null || text === false || text === "")
    return null;
  const block = wrapAnnotationText(
    `${text}`,
    annotationTextStyle(viz, k => annotation[k]),
  );
  return block.lines.length ? block : null;
}

/**
    How deep a bracket's row is, out from the row's start: its gap, its
    ticks, and its label past the line (as tall as the label beside a
    horizontal side, as wide beside a vertical one).
*/
export function bracketDepth(
  annotation: Annotation,
  side: BracketSide,
  label: TextBlock | null,
): number {
  const {offset, tick} = bracketSizes(annotation);
  const across = side === "left" || side === "right" ? "width" : "height";
  return offset + tick + (label ? LABEL_GAP + Math.ceil(label[across]) : 0);
}

/** An axis's frame along `[0, SPAN]`, from a scale ahead of the axes. */
function provisionalAxis(
  scale: D3Scale | undefined,
  time: boolean,
): AxisFrame | undefined {
  if (!scale || typeof scale.copy !== "function") return undefined;
  const s = scale.copy().range([0, SPAN]);
  const frame: AxisFrame = {scale: v => s(v as number | string | Date), time};
  if (typeof s.step === "function") {
    const categories = s.domain();
    frame.categories = categories;
    frame.slots = true;
    if (categories.length && categories.every(c => c instanceof Date))
      frame.time = true;
  }
  return frame;
}

/**
    Lays out a Plot's brackets in rows on each side, from its scales ahead
    of the axes: on each side, the brackets in order of where they start,
    each in the first row whose brackets it does not overlap. A bracket
    whose ends have no place on its axis takes none. Null when the chart
    has no brackets.
    @param viz The chart.
    @param scales The chart's x, y, x2, and y2 scales.
*/
export function planBrackets(
  viz: VizInstance,
  scales: Partial<Record<AnnotationAxis, D3Scale>>,
): BracketPlan | null {
  const own = (viz._annotations || []) as unknown as Annotation[];
  const brackets = own.filter(a => a && a.shape === BRACKET);
  if (!brackets.length) return null;
  const times = viz as unknown as Record<string, unknown>;
  const frame: AnnotationFrame = {
    plot: {x0: 0, y0: 0, x1: SPAN, y1: SPAN},
    axes: {},
  };
  (["x", "y", "x2", "y2"] as const).forEach(axis => {
    const a = provisionalAxis(scales[axis], Boolean(times[`_${axis}Time`]));
    if (a) frame.axes[axis] = a;
  });
  const sides = new Map<
    BracketSide,
    {annotation: Annotation; lo: number; hi: number; depth: number}[]
  >();
  brackets.forEach(annotation => {
    const axis = bracketAxis(annotation);
    const span = axisSpan(
      frame,
      axis,
      [annotation.from, annotation.to],
      annotation.ref as AnnotationRef | undefined,
    );
    if (!span) return;
    const side = bracketSide(axis, annotation.side);
    const depth = bracketDepth(annotation, side, bracketLabel(viz, annotation));
    const list = sides.get(side) ?? [];
    list.push({annotation, lo: span[0], hi: span[1], depth});
    sides.set(side, list);
  });
  const plan: BracketPlan = {
    slots: new Map(),
    room: {top: 0, bottom: 0, left: 0, right: 0},
  };
  sides.forEach((list, side) => {
    const rows: {end: number; depth: number}[] = [];
    const placed = list
      .map((b, i) => ({...b, i}))
      .sort((a, b) => a.lo - b.lo || a.i - b.i)
      .map(b => {
        let row = rows.findIndex(r => b.lo >= r.end - 0.5);
        if (row < 0) row = rows.push({end: -Infinity, depth: 0}) - 1;
        rows[row].end = b.hi;
        rows[row].depth = Math.max(rows[row].depth, b.depth);
        return {annotation: b.annotation, row};
      });
    const starts = rows.map((_, r) =>
      rows.slice(0, r).reduce((sum, row) => sum + row.depth, 0),
    );
    placed.forEach(({annotation, row}) =>
      plan.slots.set(annotation, {side, start: starts[row]}),
    );
    plan.room[side] = rows.reduce((sum, row) => sum + row.depth, 0);
  });
  return plan;
}

/**
    The axis config that keeps room past the x axis's labels (for the
    brackets below the plot) or the y axis's (for those left of it).
    @param viz The chart.
    @param axis The axis.
*/
export function bracketAxisConfig(
  viz: VizInstance,
  axis: "x" | "y",
): {outerSize?: number} {
  const room = viz._plotBrackets?.room[axis === "x" ? "bottom" : "left"];
  return room ? {outerSize: room} : {};
}
