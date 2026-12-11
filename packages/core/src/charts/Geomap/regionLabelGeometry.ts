/**
    Where a map region's name can go, in the map's own space before any
    zoom: the largest level rectangle inside its main landmass, for a name
    written straight across it, and its centerline, the longest path
    through the middle of the shape (the medial axis, read off the Voronoi
    diagram of its outline), for a name that follows a long, thin region.
*/
import {Delaunay} from "d3-delaunay";
import {polygonArea, polygonContains} from "d3-polygon";

import {largestRect, simplify} from "@d3plus/math";

import type {Pt} from "../features/pathLabelGeometry.js";
import {subpathRings} from "../features/markAnchors.js";

/** A rectangle, by its center and size. */
export interface CenterRect {
  cx: number;
  cy: number;
  width: number;
  height: number;
}

/** A region's centerline, with how far each of its points lies from the region's edge. */
export interface Centerline {
  points: Pt[];
  radii: number[];
}

/** How many points a ring's outline is sampled into for its centerline, at most. */
const OUTLINE_SAMPLES = 300;

/**
    The ring of a region's outline with the largest area (its mainland), or
    null when the path has no ring.
    @param d The region's path.
*/
export function mainRing(d: string | null | undefined): Pt[] | null {
  const rings = subpathRings(d, 1);
  if (!rings.length) return null;
  return rings.reduce((a, b) =>
    Math.abs(polygonArea(b)) > Math.abs(polygonArea(a)) ? b : a,
  );
}

/**
    The ring with points added along each edge, none farther apart than
    `step`.
    @param ring The ring.
    @param step The longest gap.
*/
export function densifyRing(ring: Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length];
    const n = Math.max(
      1,
      Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step),
    );
    for (let s = 0; s < n; s++)
      out.push([
        a[0] + ((b[0] - a[0]) * s) / n,
        a[1] + ((b[1] - a[1]) * s) / n,
      ]);
  }
  return out;
}

/**
    The largest level rectangle of a given shape (`aspect`, its width over
    its height) inside a ring, or null when none fits.
    @param ring The ring.
    @param aspect The rectangle's width over its height.
*/
export function ringLabelRect(
  ring: Pt[],
  aspect: number,
  tries = 100,
): CenterRect | null {
  const rect = largestRect(ring, {
    angle: 0,
    nTries: tries,
    aspectRatio: Math.max(1, aspect),
    maxAspectRatio: Math.max(15, aspect),
    cache: false,
  });
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
  return {cx: rect.cx, cy: rect.cy, width: rect.width, height: rect.height};
}

/** The center of the circle through three points, or null when they lie on a line. */
function circumcenter(a: Pt, b: Pt, c: Pt): Pt | null {
  const bx = b[0] - a[0],
    by = b[1] - a[1],
    cx = c[0] - a[0],
    cy = c[1] - a[1];
  const d = 2 * (bx * cy - by * cx);
  if (!d) return null;
  const b2 = bx * bx + by * by,
    c2 = cx * cx + cy * cy;
  return [a[0] + (cy * b2 - by * c2) / d, a[1] + (bx * c2 - cx * b2) / d];
}

/** The farthest node from `start` along the graph, and each node's previous step there. */
function farthest(
  start: number,
  edges: Map<number, [number, number][]>,
): {node: number; prev: Map<number, number>} {
  const dist = new Map<number, number>([[start, 0]]);
  const prev = new Map<number, number>();
  // The skeleton is nearly a tree, so a plain queue settles it.
  const queue = [start];
  let far = start;
  while (queue.length) {
    const node = queue.shift()!;
    const base = dist.get(node)!;
    if (base > dist.get(far)!) far = node;
    for (const [next, w] of edges.get(node) ?? []) {
      const total = base + w;
      if (total < (dist.get(next) ?? Infinity)) {
        dist.set(next, total);
        prev.set(next, node);
        queue.push(next);
      }
    }
  }
  return {node: far, prev};
}

/**
    A ring's centerline: the longest path through its skeleton (the Voronoi
    vertices of its sampled outline that fall inside it), simplified, with
    each point's distance to the outline. Null when the ring is too small
    to have one.
    @param ring The ring.
*/
export function ringCenterline(ring: Pt[]): Centerline | null {
  let perimeter = 0;
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length];
    perimeter += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  if (!(perimeter > 0)) return null;
  const step = perimeter / OUTLINE_SAMPLES;
  const outline = densifyRing(simplify(ring, step / 4), step);
  if (outline.length < 4) return null;
  const {triangles, halfedges} = Delaunay.from(outline);
  const centers: (Pt | null)[] = [];
  const radii: number[] = [];
  for (let t = 0; t < triangles.length / 3; t++) {
    const a = outline[triangles[3 * t]];
    const c = circumcenter(
      a,
      outline[triangles[3 * t + 1]],
      outline[triangles[3 * t + 2]],
    );
    const inside = c && c.every(Number.isFinite) && polygonContains(ring, c);
    centers.push(inside ? c : null);
    radii.push(inside ? Math.hypot(c[0] - a[0], c[1] - a[1]) : 0);
  }
  const edges = new Map<number, [number, number][]>();
  for (let e = 0; e < halfedges.length; e++) {
    const f = halfedges[e];
    if (f < e) continue;
    const t1 = Math.floor(e / 3),
      t2 = Math.floor(f / 3);
    const p = centers[t1],
      q = centers[t2];
    if (!p || !q) continue;
    const w = Math.hypot(q[0] - p[0], q[1] - p[1]);
    edges.set(t1, [...(edges.get(t1) ?? []), [t2, w]]);
    edges.set(t2, [...(edges.get(t2) ?? []), [t1, w]]);
  }
  if (!edges.size) return null;
  // Start deep inside, at the widest point, so the path stays in its piece.
  let start = -1;
  for (const t of edges.keys())
    if (start < 0 || radii[t] > radii[start]) start = t;
  const a = farthest(start, edges).node;
  const {node: b, prev} = farthest(a, edges);
  const path: number[] = [b];
  while (path[path.length - 1] !== a)
    path.push(prev.get(path[path.length - 1])!);
  const points = path.map(t => centers[t]!);
  const kept = new Set(simplify(points, step / 2, true));
  // Each kept point's clearance is the least along the stretch it ends.
  const out: Centerline = {points: [], radii: []};
  let least = Infinity;
  path.forEach((t, k) => {
    least = Math.min(least, radii[t]);
    if (!kept.has(points[k])) return;
    out.points.push(points[k]);
    out.radii.push(least);
    least = radii[t];
  });
  return out.points.length > 1 ? out : null;
}
