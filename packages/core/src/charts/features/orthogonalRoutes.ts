/**
    Flowchart routes for the edges of a layered graph: each edge leaves its
    source straight along the layers' direction, jogs across in the gap
    between two layers (on the track `assignTracks` gives it), runs on
    straight through the layers between its ends, and enters its target
    straight along the layers' direction, its corners rounded. Edges that
    leave or reach one node on the same side share its stem (see
    `trackGroups`).
*/

import type {LinkAnchor} from "./linkLabelGeometry.js";
import type {Point} from "./polyline.js";
import {
  assignTracks,
  JOG_MIN,
  trackGroups,
  trackPositions,
} from "./orthogonalTracks.js";
import type {GapEnd, GapPiece, TrackGroup} from "./orthogonalTracks.js";

/** An edge to route: its bends, from its source's center to its target's. */
export interface RouteEdge {
  /** The source's center, the edge's virtual nodes, and the target's center. */
  points: Point[];
  source: string;
  target: string;
  /** How far each end's node reaches from its center along the layers' direction. */
  sourceReach?: number;
  targetReach?: number;
}

/** A routed edge. */
export interface RoutedEdge {
  /** The route, from the source's center to the target's, corners rounded. */
  points: Point[];
  /** The middle of its longest straight run no other edge shares, for a label. */
  label: LinkAnchor | null;
  /**
      The stems it leaves its source and reaches its target by: the node's
      id and the side of it, edges with the same stem sharing it.
  */
  stems: {source: string; target: string};
}

/**
    The largest radius a route's corner rounds to, as a share of the gap
    between the two layers it turns between.
*/
export const ROUTE_CORNER_SHARE = 0.15;

/** The largest radius a route's corner rounds to, in pixels, however wide its gap. */
export const ROUTE_CORNER_MAX = 16;

/** The widest sideways step between a long edge's virtual nodes that it runs straight past, in pixels. */
export const ROUTE_STEP_MAX = 8;

/** The points a rounded corner's arc is drawn with. */
const ARC_STEPS = 6;

const round = (n: number) => Math.round(n * 100) / 100;
const swap = ([a, b]: Point): Point => [b, a];

/**
    The radius a group's corners round to: at most `radius`, half of each
    jog, and no more than leaves room on each stem (a real node's stem
    keeps half its length straight, past the node).
    @param group The group (see `trackGroups`).
    @param at Where its jog runs along the layers' direction.
    @param radius The largest radius.
*/
export function groupRadius(
  group: TrackGroup,
  at: number,
  radius: number,
): number {
  const room = (end: GapEnd) => {
    const free = Math.max(0, Math.abs(at - end.along) - end.reach);
    return end.key.startsWith("v\u0000") ? free : free / 2;
  };
  let r = radius;
  for (const p of group.pieces) {
    const jog = Math.abs(p.hi.across - p.lo.across);
    if (jog < JOG_MIN) continue;
    r = Math.min(r, jog / 2, room(p.lo), room(p.hi));
  }
  return Math.max(0, r);
}

/**
    A polyline's corners rounded: each corner where the line turns square
    becomes a quarter circle `radii[k]` across (no more than an end
    segment's length, or half a segment between two corners). Other
    points are kept.
    @param points The polyline.
    @param radii Each point's radius (the ends' are ignored).
    @param steps The points each arc is drawn with.
*/
export function roundCorners(
  points: readonly Point[],
  radii: readonly number[],
  steps = ARC_STEPS,
): Point[] {
  const last = points.length - 1;
  const out: Point[] = points.length ? [[...points[0]] as Point] : [];
  for (let k = 1; k < last; k++) {
    const r = cornerRadius(points, radii, k);
    const [cx, cy] = points[k];
    if (!r) {
      out.push([cx, cy]);
      continue;
    }
    const u = unit(points[k - 1], points[k]);
    const v = unit(points[k], points[k + 1]);
    const ox = cx - u[0] * r + v[0] * r;
    const oy = cy - u[1] * r + v[1] * r;
    out.push([cx - u[0] * r, cy - u[1] * r]);
    for (let s = 1; s < steps; s++) {
      const t = (s / steps) * (Math.PI / 2);
      out.push([
        ox + r * (-v[0] * Math.cos(t) + u[0] * Math.sin(t)),
        oy + r * (-v[1] * Math.cos(t) + u[1] * Math.sin(t)),
      ]);
    }
    out.push([cx + v[0] * r, cy + v[1] * r]);
  }
  if (last > 0) out.push([...points[last]] as Point);
  return out;
}

const unit = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};

/** The radius corner `k` of a polyline rounds to (see `roundCorners`), 0 where it doesn't turn square. */
function cornerRadius(
  points: readonly Point[],
  radii: readonly number[],
  k: number,
): number {
  const last = points.length - 1;
  if (k <= 0 || k >= last || !(radii[k] > 0)) return 0;
  const u = unit(points[k - 1], points[k]);
  const v = unit(points[k], points[k + 1]);
  if (Math.abs(u[0] * v[0] + u[1] * v[1]) > 1e-6) return 0;
  const len = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  return Math.min(
    radii[k],
    len(points[k - 1], points[k]) * (k - 1 === 0 ? 1 : 0.5),
    len(points[k], points[k + 1]) * (k + 1 === last ? 1 : 0.5),
  );
}

/**
    An edge's bends with the small sideways steps between its virtual nodes
    taken out, so it runs on straight: from its source, each virtual node
    less than `snap` across from the column the edge runs in joins it,
    then the virtual nodes before its target that sit as close to the
    target's column take that. Its ends stay where they are.
    @param points The bends as `[across, along]`, from source to target.
    @param snap How far across a step must be to be kept.
*/
export function straightenColumns(
  points: readonly Point[],
  snap: number,
): Point[] {
  const out = points.map(p => [...p] as Point);
  const last = out.length - 1;
  let column = out[0]?.[0] ?? 0;
  for (let k = 1; k < last; k++) {
    if (Math.abs(out[k][0] - column) < snap) out[k][0] = column;
    else column = out[k][0];
  }
  column = out[last]?.[0] ?? 0;
  for (let k = last - 1; k > 0; k--) {
    if (Math.abs(out[k][0] - column) >= snap) break;
    out[k][0] = column;
  }
  return out;
}

/**
    An edge's bends with the sideways steps between its virtual nodes
    narrower than `share` of its smallest step between layers (and than
    `ROUTE_STEP_MAX`) taken out (see `straightenColumns`).
    @param points The bends as `[across, along]`, from source to target.
    @param share The share of the step between layers a step across must
    reach to be kept.
*/
export function straightenSteps(
  points: readonly Point[],
  share = ROUTE_CORNER_SHARE,
): Point[] {
  const step = Math.min(ROUTE_STEP_MAX, share * layerStep(points));
  return straightenColumns(points, step);
}

/** Drops the points of a polyline that sit on the line between their neighbors. */
export function dropStraightPoints(
  points: readonly Point[],
  radii: readonly number[],
): {points: Point[]; radii: number[]} {
  const out: Point[] = [];
  const rs: number[] = [];
  points.forEach((p, k) => {
    const prev = out[out.length - 1];
    if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) < 1e-9) {
      rs[rs.length - 1] = Math.max(rs[rs.length - 1], radii[k]);
      return;
    }
    const before = out[out.length - 2];
    if (before && prev) {
      const cross =
        (prev[0] - before[0]) * (p[1] - prev[1]) -
        (prev[1] - before[1]) * (p[0] - prev[0]);
      if (Math.abs(cross) < 1e-6) {
        out.pop();
        rs.pop();
      }
    }
    out.push(p);
    rs.push(radii[k]);
  });
  return {points: out, radii: rs};
}

/** The smallest distance between two of an edge's bends along the layers' direction. */
export function layerStep(points: readonly Point[]): number {
  let step = Infinity;
  for (let k = 1; k < points.length; k++) {
    const d = Math.abs(points[k][1] - points[k - 1][1]);
    if (d >= JOG_MIN) step = Math.min(step, d);
  }
  return Number.isFinite(step) ? step : 0;
}

/** Each gap's pieces, keyed by the positions of its two layers. */
function gapPieces(edges: readonly RouteEdge[], bends: Point[][]) {
  const gaps = new Map<string, GapPiece[]>();
  bends.forEach((pts, e) => {
    const last = pts.length - 1;
    const end = (k: number): GapEnd => ({
      across: pts[k][0],
      along: pts[k][1],
      key: !k
        ? `n\u0000${edges[e].source}`
        : k === last
          ? `n\u0000${edges[e].target}`
          : `v\u0000${e}\u0000${k}`,
      reach: !k
        ? (edges[e].sourceReach ?? 0)
        : k === last
          ? (edges[e].targetReach ?? 0)
          : 0,
    });
    for (let k = 0; k < last; k++) {
      const a = end(k);
      const b = end(k + 1);
      const [lo, hi] = a.along <= b.along ? [a, b] : [b, a];
      if (hi.along - lo.along < JOG_MIN) continue;
      const key = `${round(lo.along)}\u0000${round(hi.along)}`;
      if (!gaps.has(key)) gaps.set(key, []);
      gaps.get(key)!.push({edge: e, index: k, lo, hi});
    }
  });
  return gaps;
}

/** How close two square-cornered jogs may come on one track, in pixels. */
export const STEP_TRACK_CLEARANCE = 6;

/** How far apart square-cornered routes' tracks are packed, in pixels. */
export const STEP_TRACK_PITCH = 10;

/**
    Where each piece that jogs does so, and the radius of its corners,
    keyed `edge:index`. Each gap's corners round to at most `share` of the
    gap (and `ROUTE_CORNER_MAX`), and jogs closer than twice that take
    separate tracks, spread across the gap. Square corners need less room:
    jogs closer than `STEP_TRACK_CLEARANCE` take separate tracks, packed
    `STEP_TRACK_PITCH` apart about the middle of the gap.
*/
function placeJogs(
  gaps: Map<string, GapPiece[]>,
  share: number,
  square: boolean,
): Map<string, {at: number; radius: number}> {
  const jogs = new Map<string, {at: number; radius: number}>();
  for (const pieces of gaps.values()) {
    const gap = pieces[0].hi.along - pieces[0].lo.along;
    const radius = Math.min(ROUTE_CORNER_MAX, share * gap);
    const groups = trackGroups(pieces);
    const {tracks, count} = assignTracks(
      groups,
      square ? Math.min(STEP_TRACK_CLEARANCE, radius * 2) : radius * 2,
    );
    const at = trackPositions(
      pieces[0].lo.along,
      pieces[0].hi.along,
      count,
      {
        lo: Math.max(...pieces.map(p => p.lo.reach)),
        hi: Math.max(...pieces.map(p => p.hi.reach)),
      },
      square ? STEP_TRACK_PITCH : undefined,
    );
    groups.forEach((g, k) => {
      if (tracks[k] < 0) return;
      const h = at[tracks[k]];
      const r = groupRadius(g, h, radius);
      for (const p of g.pieces)
        jogs.set(`${p.edge}:${p.index}`, {at: h, radius: r});
    });
  }
  return jogs;
}

/**
    Routes a layered graph's edges (see the module's notes).
    @param edges The edges, their bends in pixels.
    @param axis The axis the layers spread across: `"x"` when they run
    down or up, `"y"` when they run right or left.
    @param share The largest radius a corner rounds to, as a share of the
    gap it turns in (and no more than `ROUTE_CORNER_MAX`); a long edge runs straight past steps between its
    virtual nodes narrower than that (and than `ROUTE_STEP_MAX`, see
    `straightenColumns`).
    @param square Whether the corners stay square, the tracks packed
    closer (see `placeJogs`).
*/
export function routeLayeredEdges(
  edges: readonly RouteEdge[],
  axis: "x" | "y",
  share = ROUTE_CORNER_SHARE,
  square = false,
): RoutedEdge[] {
  const flip = (p: Point): Point => (axis === "x" ? [p[0], p[1]] : swap(p));
  const bends = edges.map(e => straightenSteps(e.points.map(flip), share));
  const jogs = placeJogs(gapPieces(edges, bends), share, square);
  const lines = bends.map((pts, e) => {
    const out: Point[] = pts.length ? [pts[0]] : [];
    const radii: number[] = pts.length ? [0] : [];
    for (let k = 0; k < pts.length - 1; k++) {
      const [a, b] = [pts[k], pts[k + 1]];
      const jog = jogs.get(`${e}:${k}`);
      if (jog && Math.abs(b[0] - a[0]) >= JOG_MIN) {
        out.push([a[0], jog.at], [b[0], jog.at]);
        radii.push(square ? 0 : jog.radius, square ? 0 : jog.radius);
      }
      out.push(b);
      radii.push(0);
    }
    return dropStraightPoints(out, radii);
  });
  const runs = lines.map((line, e) =>
    straightRuns(line.points, line.radii, edges[e]),
  );
  return lines.map((line, e) => {
    const pts = bends[e];
    const side = (from: Point | undefined, to: Point | undefined) =>
      from && to && to[1] < from[1] ? "-" : "+";
    return {
      points: roundCorners(line.points, line.radii).map(flip),
      label: labelAnchor(runs, e, flip),
      stems: {
        source: `${edges[e].source}\u0000${side(pts[0], pts[1])}`,
        target: `${edges[e].target}\u0000${side(pts.at(-1), pts.at(-2))}`,
      },
    };
  });
}

/** A straight run of a route: from `from` to `to`, on one axis. */
export interface StraightRun {
  from: Point;
  to: Point;
}

/**
    A route's straight runs, between its rounded corners, and clear of the
    nodes at its ends. Runs that aren't square to an axis are left out.
*/
export function straightRuns(
  points: readonly Point[],
  radii: readonly number[],
  edge: Pick<RouteEdge, "sourceReach" | "targetReach">,
): StraightRun[] {
  const last = points.length - 1;
  const out: StraightRun[] = [];
  for (let k = 0; k < last; k++) {
    const a = points[k];
    const b = points[k + 1];
    if (Math.abs(a[0] - b[0]) > 1e-6 && Math.abs(a[1] - b[1]) > 1e-6) continue;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const start = k ? cornerRadius(points, radii, k) : (edge.sourceReach ?? 0);
    const end =
      k + 1 === last
        ? (edge.targetReach ?? 0)
        : cornerRadius(points, radii, k + 1);
    if (start + end >= len) continue;
    const [ux, uy] = unit(a, b);
    out.push({
      from: [a[0] + ux * start, a[1] + uy * start],
      to: [b[0] - ux * end, b[1] - uy * end],
    });
  }
  return out;
}

/**
    The longest stretch of `run` no run in `others` lies along: the run's
    own length, less the stretches of the others that overlap it on the
    same line.
*/
export function freeStretch(
  run: StraightRun,
  others: readonly StraightRun[],
): StraightRun | null {
  const vertical = Math.abs(run.from[0] - run.to[0]) < 1e-6;
  const fixed = vertical ? 0 : 1;
  const moving = 1 - fixed;
  const sign = run.to[moving] >= run.from[moving] ? 1 : -1;
  const t = (p: Point) => (p[moving] - run.from[moving]) * sign;
  const length = t(run.to);
  const taken = others
    .filter(
      o =>
        Math.abs(o.from[fixed] - o.to[fixed]) < 1e-6 &&
        Math.abs(o.from[fixed] - run.from[fixed]) < 1,
    )
    .map(o => [Math.min(t(o.from), t(o.to)), Math.max(t(o.from), t(o.to))])
    .sort((a, b) => a[0] - b[0]);
  let best: [number, number] | null = null;
  let at = 0;
  const consider = (s: number, e: number) => {
    if (e - s > 0 && (!best || e - s > best[1] - best[0])) best = [s, e];
  };
  for (const [s, e] of taken) {
    consider(at, Math.min(s, length));
    at = Math.max(at, e);
  }
  consider(at, length);
  if (!best) return null;
  const [s, e] = best as [number, number];
  const point = (d: number): Point => {
    const p: Point = [...run.from] as Point;
    p[moving] += d * sign;
    return p;
  };
  return {from: point(s), to: point(e)};
}

/**
    Where edge `e`'s label goes: the middle of its longest stretch no
    other edge shares (see `freeStretch`), else of its longest run.
*/
function labelAnchor(
  runs: readonly StraightRun[][],
  e: number,
  flip: (p: Point) => Point,
): LinkAnchor | null {
  const others = runs.flatMap((r, k) => (k === e ? [] : r));
  const len = (r: StraightRun) =>
    Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]);
  const longest = (list: StraightRun[]) =>
    list.reduce<StraightRun | null>(
      (best, r) => (!best || len(r) > len(best) ? r : best),
      null,
    );
  const run =
    longest(runs[e].flatMap(r => freeStretch(r, others) ?? [])) ??
    longest(runs[e]);
  if (!run) return null;
  const from = flip(run.from);
  const to = flip(run.to);
  return {
    x: (from[0] + to[0]) / 2,
    y: (from[1] + to[1]) / 2,
    angle: Math.atan2(to[1] - from[1], to[0] - from[0]),
  };
}
