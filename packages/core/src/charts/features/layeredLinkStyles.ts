/**
    How the links of a layered layout are drawn (`linkStyle`): a smooth
    spline through each link's bends, straight segments between them, or
    a flowchart route (see `routeLayeredEdges`) with rounded or square
    corners.
*/

import {dropStraightPoints} from "./orthogonalRoutes.js";
import type {Point} from "./polyline.js";

/** A `linkStyle` value. */
export type LinkStyle = "spline" | "orthogonal" | "step" | "straight";

/** The values `linkStyle` takes. */
export const LINK_STYLES: readonly LinkStyle[] = [
  "spline",
  "orthogonal",
  "step",
  "straight",
];

/** A `linkStyle` value, or `"spline"` for anything else. */
export function linkStyleOf(value: unknown): LinkStyle {
  return LINK_STYLES.includes(value as LinkStyle)
    ? (value as LinkStyle)
    : "spline";
}

/** Whether a style routes its links like a flowchart, sharing stems. */
export const isRoutedStyle = (style: LinkStyle): boolean =>
  style === "orthogonal" || style === "step";

/** A cubic Bézier segment: its start, two control points, and end. */
export type CubicSegment = [Point, Point, Point, Point];

/** The points sampled along each segment of a spline. */
const SPLINE_SAMPLES = 12;

/**
    The slope across the layers (per pixel along them) a spline takes at
    an inner bend, from the slopes of the stretches either side of it:
    Steffen's monotone rule, so the curve never swings past a bend's
    neighbors, and turns square to the layers only where it changes side.
*/
function bendSlope(h0: number, s0: number, h1: number, s1: number): number {
  const p = (s0 * h1 + s1 * h0) / (h0 + h1);
  return (
    (Math.sign(s0) + Math.sign(s1)) *
    Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p))
  );
}

/**
    A layered link's bends as one smooth curve of cubic segments, a
    segment between each pair of bends. It leaves its first bend and meets
    its last square to the layers, each end's control point halfway along
    its segment (so a link with no bends between its ends is a tree's
    S-curve), and runs through the bends between with one slope each (see
    `bendSlope`), so it doesn't straighten at each layer it passes.
    @param points The bends, from the source's center to the target's.
    @param axis The axis the layers spread across: `"x"` when they run
    down or up, `"y"` when they run right or left.
*/
export function layerSplineSegments(
  points: readonly Point[],
  axis: "x" | "y",
): CubicSegment[] {
  // Work in [across, along].
  const flip = (p: Point): Point =>
    axis === "x" ? [p[0], p[1]] : [p[1], p[0]];
  const pts = points.map(flip);
  const last = pts.length - 1;
  if (last < 1) return [];
  const h = pts.slice(1).map((p, k) => p[1] - pts[k][1]);
  const flat = (k: number) => Math.abs(h[k]) < 1e-9;
  const s = h.map((hk, k) => (flat(k) ? 0 : (pts[k + 1][0] - pts[k][0]) / hk));
  const slope = pts.map((_, k) =>
    k === 0 || k === last || flat(k - 1) || flat(k)
      ? 0
      : bendSlope(h[k - 1], s[k - 1], h[k], s[k]),
  );
  return h.map((hk, k) => {
    const a = pts[k];
    const b = pts[k + 1];
    if (flat(k)) return ([a, a, b, b] as Point[]).map(flip) as CubicSegment;
    const lead = k === 0 ? hk / 2 : hk / 3;
    const tail = k + 1 === last ? hk / 2 : hk / 3;
    const segment: CubicSegment = [
      a,
      [a[0] + slope[k] * lead, a[1] + lead],
      [b[0] - slope[k + 1] * tail, b[1] - tail],
      b,
    ];
    return segment.map(flip) as CubicSegment;
  });
}

/** A point `t` of the way along a cubic segment. */
function cubicAt([p0, p1, p2, p3]: CubicSegment, t: number): Point {
  const u = 1 - t;
  const b0 = u * u * u;
  const b1 = 3 * u * u * t;
  const b2 = 3 * u * t * t;
  const b3 = t * t * t;
  return [
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
  ];
}

/** The most a spline's samples lie apart along the layers' direction, in pixels. */
const SAMPLE_STEP = 8;

/**
    A layered link's spline from its nodes' outlines: with a `reach` at an
    end, that end of the spline moves that far out from the node along the
    layers' direction (at most 45% of the way to the next bend), and takes
    a straight stub to the node's center.
*/
function splineCurve(
  points: readonly Point[],
  axis: "x" | "y",
  reach: {source?: number; target?: number},
): {segments: CubicSegment[]; stubs: [boolean, boolean]} {
  const last = points.length - 1;
  const along = axis === "x" ? 1 : 0;
  const inner = points.map(p => [...p] as Point);
  const pull = (k: number, toward: number, r = 0): boolean => {
    const d = points[toward][along] - points[k][along];
    const by = Math.sign(d) * Math.min(Math.max(0, r), Math.abs(d) * 0.45);
    inner[k][along] += by;
    return by !== 0;
  };
  const stubs: [boolean, boolean] = [
    pull(0, 1, reach.source),
    pull(last, last - 1, reach.target),
  ];
  return {segments: layerSplineSegments(inner, axis), stubs};
}

/** A segment's points, `count` of them after its start. */
const sampleSegment = (segment: CubicSegment, count: number): Point[] =>
  Array.from({length: count}, (_, k) => cubicAt(segment, (k + 1) / count));

/** How many points a segment is sampled with: `samples`, or more on a long one. */
const sampleCount = (segment: CubicSegment, samples: number, step: number) =>
  Math.max(
    samples,
    Math.ceil(
      Math.hypot(segment[3][0] - segment[0][0], segment[3][1] - segment[0][1]) /
        step,
    ),
  );

/**
    A layered link's spline (see `layerSplineSegments`), sampled at least
    `samples` times along each segment (and every `SAMPLE_STEP` pixels on
    a long one), from its first bend to its last. With a `reach` at an end,
    the spline starts (or ends) that far out from the node along the
    layers' direction, where the node's outline is, so it leaves the node
    square to its layer, a straight stub joining it to the node's center.
    @param points The bends, from the source's center to the target's.
    @param axis The axis the layers spread across.
    @param reach How far each end's node reaches along the layers'
    direction.
    @param samples The fewest points sampled along each segment.
*/
export function layerSplinePoints(
  points: readonly Point[],
  axis: "x" | "y",
  reach: {source?: number; target?: number} = {},
  samples = SPLINE_SAMPLES,
): Point[] {
  const last = points.length - 1;
  if (last < 1) return points.map(p => [...p] as Point);
  const {segments, stubs} = splineCurve(points, axis, reach);
  const out: Point[] = stubs[0] ? [[...points[0]] as Point] : [];
  out.push([...segments[0][0]] as Point);
  for (const segment of segments)
    out.push(
      ...sampleSegment(segment, sampleCount(segment, samples, SAMPLE_STEP)),
    );
  if (stubs[1]) out.push([...points[last]] as Point);
  return out;
}

/** A node a spline keeps clear of: its center, and how far it reaches each way. */
export interface SplineObstacle {
  x: number;
  y: number;
  /** Its half width; a circle's radius. */
  dx: number;
  /** Its half height. */
  dy: number;
  /** Whether it is a circle (else a box). */
  round: boolean;
}

/** How far a spline keeps from the nodes it passes, in pixels. */
export const SPLINE_CLEARANCE = 4;

/** Whether a point lies within `margin` of an obstacle. */
function hits(o: SplineObstacle, [x, y]: Point, margin: number): boolean {
  if (o.round) return Math.hypot(x - o.x, y - o.y) < o.dx + margin;
  return Math.abs(x - o.x) < o.dx + margin && Math.abs(y - o.y) < o.dy + margin;
}

/**
    The bends a layered link's spline needs (see `layerSplinePoints`): its
    ends, and only those of its virtual nodes that steer it clear of the
    `obstacles`. Starting from one curve between its ends, each stretch of
    the curve that comes within `margin` of an obstacle takes back the
    virtual node between its bends nearest the hit along the layers, and
    the curve is fitted again, until it clears them all or keeps every
    bend.
    @param points The bends, from the source's center to the target's.
    @param axis The axis the layers spread across.
    @param obstacles The nodes to keep clear of (not the link's own).
    @param reach How far each end's node reaches along the layers'
    direction.
    @param margin How far to keep from each obstacle.
*/
export function splineBends(
  points: readonly Point[],
  axis: "x" | "y",
  obstacles: readonly SplineObstacle[],
  reach: {source?: number; target?: number} = {},
  margin = SPLINE_CLEARANCE,
): Point[] {
  const last = points.length - 1;
  if (last < 2) return points.map(p => [...p] as Point);
  const along = axis === "x" ? 1 : 0;
  let kept = [0, last];
  for (let round = 0; round < last; round++) {
    const {segments} = splineCurve(
      kept.map(k => points[k]),
      axis,
      reach,
    );
    const added: number[] = [];
    segments.forEach((segment, s) => {
      const [from, to] = [kept[s], kept[s + 1]];
      if (to - from < 2) return;
      const hit = sampleSegment(
        segment,
        sampleCount(segment, SPLINE_SAMPLES, margin),
      ).find(p => obstacles.some(o => hits(o, p, margin)));
      if (!hit) return;
      let best = from + 1;
      for (let k = from + 2; k < to; k++)
        if (
          Math.abs(points[k][along] - hit[along]) <
          Math.abs(points[best][along] - hit[along])
        )
          best = k;
      added.push(best);
    });
    if (!added.length) break;
    kept = [...kept, ...added].sort((a, b) => a - b);
  }
  return kept.map(k => [...points[k]] as Point);
}

/**
    A layered link's bends joined by straight segments, the bends that sit
    on the line between their neighbors left out: a link between
    neighboring layers is one straight line.
    @param points The bends, from the source's center to the target's.
*/
export function straightLinkPoints(points: readonly Point[]): Point[] {
  return dropStraightPoints(
    points.map(p => [...p] as Point),
    points.map(() => 0),
  ).points;
}
