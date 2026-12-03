/**
    Axes that cross the plot at a value (`xConfig.crossAt`,
    `yConfig.crossAt`): the x axis's line, ticks, labels, and title draw
    across the plot where the y axis reads the value, and the y axis's where
    the x axis reads it, while their grid lines stay put. A value outside
    the other axis's domain pins the axis to the nearer edge of the plot.
    The axis claims room at the chart's edge only for what would reach past
    the plot's edge.
    @module
*/
import type {SceneNode} from "@d3plus/render";
import type Axis from "../../components/Axis/Axis.js";

/** The value an axis config crosses the plot at (`crossAt`), or `undefined`. */
export function crossValue(config: {crossAt?: unknown} | undefined): unknown {
  const v = config?.crossAt;
  return v === undefined || v === null || v === false ? undefined : v;
}

/**
    Where a crossing sits along the other axis's pixel range: 0 at the edge
    the crossing axis draws on and 1 at the far edge, clamped; `undefined`
    when the position isn't a number.
    @param position The crossing's pixel position.
    @param range The other axis's pixel range.
    @param edge The end of `range` the crossing axis draws at: `"end"` for
    an x axis below the plot (a y range runs down), `"start"` for a y axis
    on its left.
*/
export function crossFraction(
  position: number,
  range: number[],
  edge: "start" | "end",
): number | undefined {
  const lo = Math.min(...range),
    hi = Math.max(...range);
  if (!Number.isFinite(position) || !(hi > lo)) return undefined;
  const f =
    edge === "end" ? (hi - position) / (hi - lo) : (position - lo) / (hi - lo);
  return Math.min(1, Math.max(0, f));
}

/**
    The room a crossing axis's labels and title claim past the plot's edge:
    none when they fit between the crossing and the edge, else what they
    overhang.
    The plot grows by what the axis gives back, which moves the crossing
    out with it, so the claim solves `f * (span - claim) + claim >= depth`.
    @param depth The axis's depth past its line: ticks, labels, title.
    @param f The crossing's fraction (see `crossFraction`).
    @param span The plot's length with no room claimed for the labels.
*/
export function crossClaim(depth: number, f: number, span: number): number {
  if (f <= 0) return depth;
  if (f >= 1) return 0;
  return Math.min(depth, Math.max(0, Math.ceil((depth - f * span) / (1 - f))));
}

/**
    How far to move an axis whose line sits at `line` to cross at `at`,
    pinned inside `range`; 0 when it pins to the edge the axis draws on.
    @param line The axis line's pixel position.
    @param at The crossing's pixel position.
    @param range The other axis's pixel range.
    @param edge The end of `range` the axis draws at (see `crossFraction`).
*/
export function crossOffset(
  line: number,
  at: number,
  range: number[],
  edge: "start" | "end",
): number {
  const lo = Math.min(...range),
    hi = Math.max(...range);
  if (!Number.isFinite(at)) return 0;
  const pinned = Math.min(hi, Math.max(lo, at));
  if (edge === "end" ? pinned >= hi : pinned <= lo) return 0;
  return pinned - line;
}

/** An axis's line, in its own coordinates across its orient. */
export function axisLine(axis: Axis): number {
  const b = axis._outerBounds,
    m = axis._margin;
  switch (axis.schema.orient) {
    case "top":
      return b.y + b.height - m.bottom;
    case "left":
      return b.x + b.width - m.right;
    case "right":
      return b.x + m.left;
    default:
      return b.y + m.top;
  }
}

/**
    The room a crossing axis claims at the chart's edge: what its labels
    and title overhang the plot (see `crossClaim`); `undefined` when it
    doesn't cross or the crossing can't be placed.
    @param room The room the axis claims uncrossed.
    @param value The crossing value (see `crossValue`).
    @param other The other axis, measured against its final range.
    @param edge The end of the other axis's range the axis draws at.
*/
export function crossRoom(
  room: number,
  value: unknown,
  other: Axis,
  edge: "start" | "end",
): number | undefined {
  if (value === undefined) return undefined;
  const range = other._getRange() as number[];
  const f = crossFraction(other._getPosition(value), range, edge);
  if (f === undefined) return undefined;
  const span = Math.abs(range[range.length - 1] - range[0]) + room;
  return crossClaim(room, f, span);
}

/**
    An axis scene's children, less its grid lines, moved to where it
    crosses the plot (`cross`) in a group of their own.
    @param children The axis scene's children, less its grid lines.
    @param cross How far the axis moves to its crossing.
    @param key The axis group's key.
*/
export function crossChildren(
  children: SceneNode[],
  cross: {x: number; y: number} | undefined,
  key: string,
): SceneNode[] {
  if (!cross || (!cross.x && !cross.y) || !children.length) return children;
  return [{type: "group", key: `${key}-cross`, transform: cross, children}];
}

/**
    The plot's edges with the x axis's and y axis's moved to where they
    cross the plot (`viz._plotCross`), so hover guides and badges sit on
    the crossed lines.
    @param edges The plot area's edges.
    @param cross How far the x (`y`) and y (`x`) axes moved.
*/
export function crossedEdges<
  T extends {left: number; right: number; top: number; bottom: number},
>(edges: T, cross: {x: number; y: number} | undefined): T {
  if (!cross) return edges;
  return {...edges, left: edges.left + cross.x, bottom: edges.bottom + cross.y};
}
