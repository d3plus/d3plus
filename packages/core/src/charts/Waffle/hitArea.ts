/**
    Waffle hit areas: a transparent hover target behind each category's
    cells that covers the gaps between them, so the pointer stays on a
    category while it crosses from one of its cells to the next. Each cell
    claims its slot (the square of the grid's pitch around it, or its share
    of its ring on an arc), and a category's hit area is the union of its
    cells' slots, so neighboring categories meet exactly without
    overlapping. `shapeConfig.hitArea: false` turns them off.

    @module
*/

import {arcPath} from "@d3plus/render";
import type {SceneNode} from "@d3plus/render";

import type {WaffleCell} from "./applyLayout.js";
import type {WaffleArc} from "./arcStage.js";
import type {WaffleCellGeometry} from "./waffleLayout.js";

/** A rectangle, in the chart area's pixels. */
export interface SlotRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** An annular sector around the arc's center: radii in pixels, angles in radians. */
export interface SlotSector {
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
}

/** The suffix of a hit area's key (see `waffleHitNodes`). */
export const WAFFLE_HIT_SUFFIX = "::hit";

/**
    The box a grid of `rows × columns` cells covers, from the first cell's
    top-left corner to the last cell's bottom-right.
    @param geometry The grid's cell geometry (see `waffleCellGeometry`).
    @param grid The grid's rows and columns.
*/
export function waffleGridBounds(
  geometry: WaffleCellGeometry,
  grid: {rows: number; columns: number},
): SlotRect {
  const {size, padding, x, y} = geometry;
  const span = (n: number) => Math.max(0, n * size + (n - 1) * padding);
  return {
    x,
    y,
    width: span(Math.max(1, grid.columns)),
    height: span(Math.max(1, grid.rows)),
  };
}

/**
    A grid cell's slot: its square grown by half the gap on every side (the
    grid's pitch), clipped to the grid's `bounds`.
    @param cell The cell's top-left corner and side.
    @param padding The gap between neighboring cells.
    @param bounds The grid's box (see `waffleGridBounds`).
*/
export function waffleGridSlot(
  cell: Pick<WaffleCell, "x" | "y" | "size">,
  padding: number,
  bounds: SlotRect,
): SlotRect {
  const half = Math.max(0, padding) / 2;
  const x0 = Math.max(bounds.x, cell.x - half);
  const y0 = Math.max(bounds.y, cell.y - half);
  const x1 = Math.min(bounds.x + bounds.width, cell.x + cell.size + half);
  const y1 = Math.min(bounds.y + bounds.height, cell.y + cell.size + half);
  return {
    x: x0,
    y: y0,
    width: Math.max(0, x1 - x0),
    height: Math.max(0, y1 - y0),
  };
}

/**
    An arc seat's slot: its ring's band (the ring's centerline ± half the
    ring spacing, so the rings tile the arc from the inner radius to the
    outer) across its share of the ring (from halfway to the previous seat
    on the ring to halfway to the next, the first and last seats reaching
    the sweep's ends).
    @param seat The seat's ring (`row`, from 0 innermost) and place on it (`column`).
    @param arc The fitted arc, with its seats per ring.
*/
export function waffleArcSlot(
  seat: Pick<WaffleCell, "row" | "column">,
  arc: Pick<WaffleArc, "inner" | "radius" | "start" | "end" | "perRing">,
): SlotSector {
  const rings = Math.max(1, arc.perRing.length);
  const band = (arc.radius - arc.inner) / rings;
  const n = Math.max(1, arc.perRing[seat.row] ?? 1);
  const span = arc.end - arc.start;
  return {
    innerRadius: arc.inner + band * seat.row,
    outerRadius: arc.inner + band * (seat.row + 1),
    startAngle: arc.start + (span * seat.column) / n,
    endAngle: arc.start + (span * (seat.column + 1)) / n,
  };
}

/** Whether two numbers are equal but for floating-point error. */
const near = (a: number, b: number): boolean =>
  Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/**
    Joins rects that sit side by side on the same row (equal top and
    height, one's right edge on the next one's left) into one, so a run of
    slots draws as a single rect. Covers exactly the area `rects` do.
    @param rects The slots, in any order.
*/
export function mergeSlotRects(rects: SlotRect[]): SlotRect[] {
  const sorted = rects
    .filter(r => r.width > 0 && r.height > 0)
    .sort((a, b) => a.y - b.y || a.height - b.height || a.x - b.x);
  const out: SlotRect[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (
      last &&
      near(last.y, r.y) &&
      near(last.height, r.height) &&
      near(last.x + last.width, r.x)
    )
      last.width = r.x + r.width - last.x;
    else out.push({...r});
  }
  return out;
}

/**
    Joins sectors on the same band whose angles meet (one's end on the
    next one's start) into one, so a run of seats on a ring draws as a
    single sector. Covers exactly the area `sectors` do.
    @param sectors The slots, in any order, all on one sweep direction.
*/
export function mergeSlotSectors(sectors: SlotSector[]): SlotSector[] {
  const dir = sectors.some(s => s.endAngle < s.startAngle) ? -1 : 1;
  const sorted = [...sectors].sort(
    (a, b) =>
      a.innerRadius - b.innerRadius ||
      a.outerRadius - b.outerRadius ||
      dir * (a.startAngle - b.startAngle),
  );
  const out: SlotSector[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (
      last &&
      near(last.innerRadius, s.innerRadius) &&
      near(last.outerRadius, s.outerRadius) &&
      near(last.endAngle, s.startAngle)
    )
      last.endAngle = s.endAngle;
    else out.push({...s});
  }
  return out;
}

/** A path drawing `rects` as one closed subpath each. */
export function slotRectsPath(rects: SlotRect[]): string {
  return rects
    .map(
      ({x, y, width, height}) => `M${x},${y}H${x + width}V${y + height}H${x}Z`,
    )
    .join("");
}

/**
    A path drawing `sectors` around the origin (the arc's center), one
    closed subpath each.
*/
export function slotSectorsPath(sectors: SlotSector[]): string {
  return sectors.map(s => arcPath(s)).join("");
}

/**
    The cells of each category, in fill order: one entry per category (by
    its index in the drawn data), its cells in the order they were laid out.
    @param cells The laid-out cells.
*/
export function waffleCategoryCells(cells: WaffleCell[]): WaffleCell[][] {
  const groups = new Map<number, WaffleCell[]>();
  for (const cell of cells) {
    const list = groups.get(cell.i);
    if (list) list.push(cell);
    else groups.set(cell.i, [cell]);
  }
  return [...groups.values()];
}

/** Where a Waffle's cells sit: on a fitted arc, or across a grid. */
export type WaffleSlotFrame =
  | {arc: WaffleArc}
  | {geometry: WaffleCellGeometry; grid: {rows: number; columns: number}};

/**
    The hit area of one category: the union of its cells' slots, as a path
    (and, on an arc, the transform to the arc's center).
    @param cells The category's cells.
    @param frame Where the cells sit.
*/
export function waffleCategoryHitPath(
  cells: WaffleCell[],
  frame: WaffleSlotFrame,
): {d: string; transform?: {x: number; y: number}} {
  if ("arc" in frame) {
    const {arc} = frame;
    const sectors = mergeSlotSectors(cells.map(c => waffleArcSlot(c, arc)));
    return {
      d: slotSectorsPath(sectors),
      transform: {x: arc.cx, y: arc.cy},
    };
  }
  const bounds = waffleGridBounds(frame.geometry, frame.grid);
  const pad = frame.geometry.padding;
  return {
    d: slotRectsPath(
      mergeSlotRects(cells.map(c => waffleGridSlot(c, pad, bounds))),
    ),
  };
}

/**
    One transparent hit area per category, behind its cells: the union of
    its cells' slots, carrying the category's row and index as its cells
    do. Keyed to the category's first cell (`waffle-<id>::hit`), so the
    tooltip reads that cell's paint, and kept out of keyboard navigation
    and the accessibility tree. Its `hoverPaint` is empty: no band shows on
    hover, and it stays behind the cells, never dimmed or raised.
    @param cells The laid-out cells.
    @param frame Where the cells sit.
*/
export function waffleHitNodes(
  cells: WaffleCell[],
  frame: WaffleSlotFrame,
): SceneNode[] {
  return waffleCategoryCells(cells).map(group => {
    const first = group[0];
    const {d, transform} = waffleCategoryHitPath(group, frame);
    return {
      type: "path",
      key: `waffle-${first.id}${WAFFLE_HIT_SUFFIX}`,
      d,
      ...(transform ? {transform} : {}),
      datum: first.data,
      index: first.i,
      paint: {fill: "transparent"},
      hoverPaint: {},
      aria: {hidden: true},
    } as SceneNode;
  });
}
