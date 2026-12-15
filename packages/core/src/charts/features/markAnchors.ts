/**
    Where a chart's drawn marks sit, by id, read off its scene: the anchors
    of callouts that name their marks by `id` (or pick them by `filter`)
    rather than by `x`/`y` values.
*/
import {polygonArea, polygonCentroid, polygonContains} from "d3-polygon";

import type {DataPoint} from "@d3plus/data";
import {path2polygon} from "@d3plus/math";
import type {SceneNode, Transform} from "@d3plus/render";

import type {VizInstance} from "../viz/vizTypes.js";
import type {Point} from "./calloutLayout.js";
import {mapper} from "./sceneBounds.js";

/** How finely a path's curves are traced, in pixels. */
const PATH_STEP = 4;

/** One drawn mark: where a callout anchors to it, its radius when it is a circle (else `0`), and the row it draws. */
export interface MarkAnchor {
  point: Point;
  r: number;
  row: DataPoint;
  i: number;
}

const num = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? v : 0;

/** The data row a drawn datum came from, and its index. */
export function markRow(datum: DataPoint): {row: DataPoint; i: number} {
  if (datum.__d3plus__ && datum.data)
    return {row: datum.data as DataPoint, i: num(datum.i)};
  return {row: datum, i: num(datum.i)};
}

/**
    The ids a drawn datum answers to: its row's id (the chart's `groupBy`
    value at the drawn depth) and the datum's own `id` (a Network node's, a
    map region's without data).
    @param viz The chart.
    @param datum The drawn datum.
*/
export function markIds(viz: VizInstance, datum: DataPoint): string[] {
  const {row, i} = markRow(datum);
  const out: string[] = [];
  let own: unknown;
  try {
    own = viz._id(row, i);
  } catch {
    own = undefined;
  }
  if (own !== undefined && own !== null) out.push(`${own}`);
  const id = datum.id;
  if (id !== undefined && id !== null && !out.includes(`${id}`))
    out.push(`${id}`);
  return out;
}

/**
    The subpaths of a path's `d`, each traced into a ring of points; none
    for a path with no `d` (a region its projection leaves out).
*/
export function subpathRings(
  d: string | null | undefined,
  step = PATH_STEP,
): Point[][] {
  if (typeof d !== "string") return [];
  return d
    .split(/(?=M)/)
    .map(part => path2polygon(part, step) as Point[])
    .filter(ring => ring.length > 2);
}

/**
    A point inside a ring: its centroid when that lies inside it, else the
    middle of the widest run across it through the centroid's height (a
    crescent's or a ring-shaped region's), else its box's center.
    @param ring The ring's points.
*/
export function interiorPoint(ring: Point[]): Point {
  const c = polygonCentroid(ring) as Point;
  if (c.every(Number.isFinite) && polygonContains(ring, c)) return c;
  const y = c[1];
  const xs: number[] = [];
  for (let k = 0; k < ring.length; k++) {
    const [x0, y0] = ring[k],
      [x1, y1] = ring[(k + 1) % ring.length];
    if (y0 === y1 || y < Math.min(y0, y1) || y >= Math.max(y0, y1)) continue;
    xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
  }
  xs.sort((a, b) => a - b);
  let best: Point | null = null,
    widest = 0;
  for (let k = 0; k + 1 < xs.length; k += 2) {
    const w = xs[k + 1] - xs[k];
    if (w > widest) {
      widest = w;
      best = [(xs[k] + xs[k + 1]) / 2, y];
    }
  }
  if (best) return best;
  const bx = ring.map(p => p[0]),
    by = ring.map(p => p[1]);
  return [
    (Math.min(...bx) + Math.max(...bx)) / 2,
    (Math.min(...by) + Math.max(...by)) / 2,
  ];
}

/** Where a callout anchors to a mark node, through `map`: the middle of a box or circle (with the circle's radius), inside a filled path's largest ring. */
function nodePoint(
  node: SceneNode,
  map: (p: Point) => Point,
): {point: Point; r: number} | null {
  switch (node.type) {
    case "circle": {
      const point = map([node.cx, node.cy]);
      const edge = map([node.cx + node.r, node.cy]);
      return {point, r: Math.hypot(edge[0] - point[0], edge[1] - point[1])};
    }
    case "rect":
    case "image":
      return {
        point: map([node.x + node.width / 2, node.y + node.height / 2]),
        r: 0,
      };
    case "path": {
      const rings = subpathRings(node.d).map(r => r.map(map));
      if (!rings.length) return null;
      const largest = rings.reduce((a, b) =>
        Math.abs(polygonArea(b)) > Math.abs(polygonArea(a)) ? b : a,
      );
      return {point: interiorPoint(largest), r: 0};
    }
    default:
      return null;
  }
}

/**
    Every drawn data mark of a scene, by each id it answers to (see
    `markIds`), in the space `chain` maps the scene into. A line or area
    gives a mark per point. Text, `::hit` copies and nodes without a datum
    are skipped.
    @param viz The chart.
    @param nodes The scene's nodes.
    @param chain The transforms that map them, outermost first.
*/
export function markAnchorIndex(
  viz: VizInstance,
  nodes: SceneNode[],
  chain: Transform[] = [],
): Map<string, MarkAnchor[]> {
  const index = new Map<string, MarkAnchor[]>();
  const add = (
    datum: DataPoint,
    at: {point: Point; r: number} | null,
  ): void => {
    if (!at || !at.point.every(Number.isFinite)) return;
    const {row, i} = markRow(datum);
    for (const id of markIds(viz, datum)) {
      const list = index.get(id) ?? [];
      list.push({...at, row, i});
      index.set(id, list);
    }
  };
  const walk = (list: SceneNode[], outer: Transform[]): void => {
    for (const node of list) {
      if (String(node.key).endsWith("::hit") || node.type === "text") continue;
      const next = node.transform ? [...outer, node.transform] : outer;
      if (node.type === "group") {
        walk(node.children, next);
        continue;
      }
      const points = node.interactionPoints;
      if (points?.length) {
        const toParent = mapper(outer);
        for (const p of points)
          if (p.datum)
            add(p.datum as DataPoint, {point: toParent([p.x, p.y]), r: 0});
        continue;
      }
      if (!node.datum || typeof node.datum !== "object") continue;
      add(node.datum as DataPoint, nodePoint(node, mapper(next)));
    }
  };
  walk(nodes, chain);
  return index;
}

/**
    The last of a list of marks: the one with the largest `rank` (the
    latest drawn of a tie), or without a `rank`, the last drawn.
    @param marks The marks, in drawn order.
    @param rank Where each mark falls along the chart's series (see `xRank`).
*/
export function lastMark(
  marks: MarkAnchor[],
  rank?: ((mark: MarkAnchor) => number) | null,
): MarkAnchor | null {
  if (!marks.length) return null;
  if (!rank) return marks[marks.length - 1];
  let best = marks[0],
    top = -Infinity;
  for (const mark of marks) {
    const r = rank(mark);
    const value = Number.isNaN(r) ? -Infinity : r;
    if (value >= top) {
      top = value;
      best = mark;
    }
  }
  return best;
}

/**
    The mark a callout anchors to among those with an id: the one mark, or
    of several (a line's points), the last (see `lastMark`). Null when no
    mark has the id.
    @param index The marks by id (see `markAnchorIndex`).
    @param id The id.
    @param rank Where each mark falls along the chart's series (see `xRank`).
*/
export function markAnchor(
  index: Map<string, MarkAnchor[]>,
  id: unknown,
  rank?: ((mark: MarkAnchor) => number) | null,
): MarkAnchor | null {
  return lastMark(index.get(`${id}`) ?? [], rank);
}

/**
    Where each mark falls along a Plot whose discrete axis is x: its row's
    x value (a number, a date's time, or a label's place in the axis
    domain), so the last mark is the one with the largest x value however
    the axis runs. Null on any other chart, whose marks go by drawn order.
    @param viz The chart.
*/
export function xRank(viz: VizInstance): ((mark: MarkAnchor) => number) | null {
  const x = viz._x;
  if (viz._discrete !== "x" || typeof x !== "function") return null;
  let labels: string[] | undefined;
  return ({row, i}) => {
    const value = x(row, i);
    if (value instanceof Date) return value.getTime();
    if (typeof value === "number") return value;
    labels ??= (viz._xAxis?._d3Scale?.domain() ?? []).map(String);
    const k = labels.indexOf(`${value}`);
    return k < 0 ? NaN : k;
  };
}

/**
    Whether a callout row names its mark by `id`: it sets one and no `x`,
    `x2`, `y`, or `y2`.
    @param d The row.
*/
export function idAnchored(d: Record<string, unknown>): boolean {
  return (
    d.id !== undefined &&
    d.id !== null &&
    d.x === undefined &&
    d.x2 === undefined &&
    d.y === undefined &&
    d.y2 === undefined
  );
}

/** The mark each `filter`-picked callout row was picked for (see `filterAnchorRows`). */
const picked = new WeakMap<object, MarkAnchor>();

/**
    The mark a `filter` picked a callout row for, which the row anchors on
    in place of the mark its `id` names.
    @param d The callout row.
*/
export function pickedMark(d: object): MarkAnchor | undefined {
  return picked.get(d);
}

/**
    A copy of a callout row with `changes`, still anchored on the mark a
    `filter` picked it for.
    @param d The callout row.
    @param changes What the copy changes.
*/
export function withRowChanges(
  d: Record<string, unknown>,
  changes: Record<string, unknown>,
): Record<string, unknown> {
  const next = {...d, ...changes};
  const mark = picked.get(d);
  if (mark) picked.set(next, mark);
  return next;
}

/**
    The callout rows a `filter` picks: one per drawn mark id, in drawing
    order, for the last of the id's rows (a line's points; see `lastMark`)
    it returns true for, each with the mark's `id`, that row as `data`, and
    (unless the callout sets a `label`) the chart's label for it. Each
    anchors on the mark of that row (see `pickedMark`), so a filter that
    keeps a whole line calls it out once, at its last point, as a callout
    naming the line by `id` does.
    @param viz The chart.
    @param filter The callout's `filter`.
    @param index The marks by id (see `markAnchorIndex`).
    @param labeled Whether the callout sets its own `label`.
*/
export function filterAnchorRows(
  viz: VizInstance,
  filter: (d: DataPoint, i: number) => unknown,
  index: Map<string, MarkAnchor[]>,
  labeled = false,
): Record<string, unknown>[] {
  const seen = new Set<DataPoint>();
  const rank = xRank(viz);
  const out: Record<string, unknown>[] = [];
  for (const [id, marks] of index) {
    // An id another id answers to as well (a Plot's "a" and "a_a") picks once.
    if (marks.some(m => seen.has(m.row))) continue;
    marks.forEach(m => seen.add(m.row));
    const mark = lastMark(
      marks.filter(m => filter(m.row, m.i)),
      rank,
    );
    if (!mark) continue;
    const d: Record<string, unknown> = {id, data: mark.row};
    if (!labeled) d.label = viz._drawLabel(mark.row, mark.i);
    picked.set(d, mark);
    out.push(d);
  }
  return out;
}
