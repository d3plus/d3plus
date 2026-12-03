/**
    The room a Plot's `"Bracket"` annotations take outside its plot area,
    claimed before the axes are measured: each bracket goes on a side (an x
    bracket below the x axis's labels, or above the plot; a y bracket left
    of the y axis's labels, or right of the plot), and the brackets on a
    side share a row unless their spans overlap or their labels would meet,
    when they stack outward in rows (columns, beside the plot). Each row
    holds its labels nearest the plot and its lines past them, ticks
    pointing back toward the plot. The x and y axes keep the room below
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

/** Where a bracket goes: its side, how far out from the side's start its row begins, and how deep its row's label band is. */
export interface BracketSlot {
  side: BracketSide;
  start: number;
  band: number;
}

/** The brackets' rows, the room each side takes, and the room held for the sides a small-multiple panel leaves to the grid's outer edge. */
export interface BracketPlan {
  slots: Map<Annotation, BracketSlot>;
  room: Record<BracketSide, number>;
  held: Record<BracketSide, number>;
}

/** The least space between two labels sharing a row, in pixels. */
export const LABEL_SPACING = 8;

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

/** How far a label reaches out from its side: as tall as it is beside a horizontal side, as wide beside a vertical one. */
export function labelBand(side: BracketSide, label: TextBlock | null): number {
  if (!label) return 0;
  return Math.ceil(
    side === "left" || side === "right" ? label.width : label.height,
  );
}

/**
    How deep a bracket's row is, out from the row's start: its gap, a band
    of `band` pixels for the row's labels (none when 0), and its ticks.
*/
export function bracketDepth(annotation: Annotation, band: number): number {
  const {offset, tick} = bracketSizes(annotation);
  return offset + (band ? band + LABEL_GAP : 0) + tick;
}

/**
    Where a label of `size` lies along its side, between `0` and `length`:
    centered on the span `[lo, hi]`, kept within the plot's ends.
*/
export function labelExtent(
  [lo, hi]: [number, number],
  size: number,
  length: number,
): [number, number] {
  const start = Math.max(0, Math.min((lo + hi) / 2 - size / 2, length - size));
  return [start, start + size];
}

/** An axis's frame along `[0, length]`, from a scale ahead of the axes. */
function provisionalAxis(
  scale: D3Scale | undefined,
  time: boolean,
  length: number,
): AxisFrame | undefined {
  if (!scale || typeof scale.copy !== "function") return undefined;
  const s = scale.copy().range([0, length]);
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

/** A bracket placed along its side, ahead of the rows. */
interface Placed {
  annotation: Annotation;
  lo: number;
  hi: number;
  band: number;
  label: [number, number] | null;
}

/** A side's brackets in rows, and where each row starts. */
function stackRows(list: Placed[]): {
  rows: number[];
  starts: number[];
  room: number;
  bands: number[];
} {
  const rows: {
    end: number;
    labelEnd: number;
    band: number;
    members: Placed[];
  }[] = [];
  const of: number[] = [];
  list
    .map((b, i) => ({b, i}))
    .sort((p, q) => p.b.lo - q.b.lo || p.i - q.i)
    .forEach(({b, i}) => {
      let row = rows.findIndex(
        r =>
          b.lo >= r.end - 0.5 &&
          (!b.label || b.label[0] >= r.labelEnd + LABEL_SPACING),
      );
      if (row < 0)
        row =
          rows.push({
            end: -Infinity,
            labelEnd: -Infinity,
            band: 0,
            members: [],
          }) - 1;
      const r = rows[row];
      r.end = b.hi;
      if (b.label) r.labelEnd = Math.max(r.labelEnd, b.label[1]);
      r.band = Math.max(r.band, b.band);
      r.members.push(b);
      of[i] = row;
    });
  const depths = rows.map(r =>
    Math.max(...r.members.map(b => bracketDepth(b.annotation, r.band))),
  );
  const starts = depths.map((_, r) =>
    depths.slice(0, r).reduce((sum, d) => sum + d, 0),
  );
  return {
    rows: of,
    starts,
    room: depths.reduce((sum, d) => sum + d, 0),
    bands: rows.map(r => r.band),
  };
}

/**
    Lays out a Plot's brackets in rows on each side, from its scales ahead
    of the axes laid along the chart area (`size`): on each side, the
    brackets in order of where they start, each in the first row whose
    brackets' spans it does not overlap and whose labels its label clears
    by `LABEL_SPACING`. A row's labels share a band, so its lines line up.
    A bracket whose ends have no place on its axis takes none. The sides a
    small-multiple panel leaves to the grid's outer edge (`_facetBrackets`)
    get no rows; the room they would take is `held`. Null when the chart has
    no brackets.
    @param viz The chart.
    @param scales The chart's x, y, x2, and y2 scales.
    @param size The chart area's width and height.
*/
export function planBrackets(
  viz: VizInstance,
  scales: Partial<Record<AnnotationAxis, D3Scale>>,
  size: {width: number; height: number},
): BracketPlan | null {
  const own = (viz._annotations || []) as unknown as Annotation[];
  const brackets = own.filter(a => a && a.shape === BRACKET);
  if (!brackets.length) return null;
  const times = viz as unknown as Record<string, unknown>;
  const width = Math.max(1, size.width),
    height = Math.max(1, size.height);
  const frame: AnnotationFrame = {
    plot: {x0: 0, y0: 0, x1: width, y1: height},
    axes: {},
  };
  (["x", "y", "x2", "y2"] as const).forEach(axis => {
    const length = isVertical(axis) ? height : width;
    const time = Boolean(times[`_${axis}Time`]);
    const a = provisionalAxis(scales[axis], time, length);
    if (a) frame.axes[axis] = a;
  });
  const sides = new Map<BracketSide, Placed[]>();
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
    const label = bracketLabel(viz, annotation);
    const vertical = side === "left" || side === "right";
    const list = sides.get(side) ?? [];
    list.push({
      annotation,
      lo: span[0],
      hi: span[1],
      band: labelBand(side, label),
      label: label
        ? labelExtent(
            span,
            vertical ? label.height : label.width,
            vertical ? height : width,
          )
        : null,
    });
    sides.set(side, list);
  });
  const none = () => ({top: 0, bottom: 0, left: 0, right: 0});
  const plan: BracketPlan = {slots: new Map(), room: none(), held: none()};
  const drawn = viz._facetBrackets;
  sides.forEach((list, side) => {
    const {rows, starts, room, bands} = stackRows(list);
    if (drawn && drawn[side] === false) {
      plan.held[side] = room;
      return;
    }
    list.forEach((b, i) =>
      plan.slots.set(b.annotation, {
        side,
        start: starts[rows[i]],
        band: bands[rows[i]],
      }),
    );
    plan.room[side] = room;
  });
  return plan;
}

/**
    The axis config that keeps room past the x axis's labels (for the
    brackets below the plot) or the y axis's (for those left of it); `0`
    with none, since an axis keeps its config between draws.
    @param viz The chart.
    @param axis The axis.
*/
export function bracketAxisConfig(
  viz: VizInstance,
  axis: "x" | "y",
): {outerSize: number} {
  const room = viz._plotBrackets?.room[axis === "x" ? "bottom" : "left"];
  return {outerSize: room ?? 0};
}
