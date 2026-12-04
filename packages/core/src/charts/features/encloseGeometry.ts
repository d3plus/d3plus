/**
    The outline an `"Enclose"` annotation draws around its marks: their
    convex hull, an ellipse, or a rectangle, each `padding` pixels clear of
    every mark. Pure geometry.
*/
import {polygonHull} from "d3-polygon";

import type {Box, Point} from "./calloutLayout.js";

/** A mark an enclosure takes in: a circle (a point is one of radius 0), or a box. */
export type EncloseMark = {x: number; y: number; r: number} | Box;

/** The outline kinds an enclosure draws. */
export type EncloseType = "hull" | "ellipse" | "rect";

/** An enclosure's outline: a convex polygon, and the box around it. */
export interface Enclosure {
  type: EncloseType;
  /** The outline, a convex polygon. */
  points: Point[];
  /** The box around the outline. */
  box: Box;
}

/** How many points trace each round end of a padded mark. */
const ARC_STEPS = 16;

/** How many points trace an ellipse. */
const ELLIPSE_STEPS = 72;

const isCircle = (m: EncloseMark): m is {x: number; y: number; r: number} =>
  "r" in m;

/** `steps` points on a circle, from `from` to `to` radians. */
function arc(
  [cx, cy]: Point,
  r: number,
  from: number,
  to: number,
  steps: number,
): Point[] {
  return Array.from({length: steps + 1}, (_, k) => {
    const a = from + ((to - from) * k) / steps;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Point;
  });
}

/**
    Points tracing each mark grown by `padding`: a circle's outline, or a
    box's sides with rounded corners.
    @param marks The marks.
    @param padding The room kept around each.
*/
export function paddedPoints(
  marks: readonly EncloseMark[],
  padding: number,
): Point[] {
  const pad = Math.max(0, padding);
  return marks.flatMap((m): Point[] => {
    if (isCircle(m)) {
      const r = Math.max(0, m.r) + pad;
      return r ? arc([m.x, m.y], r, 0, Math.PI * 2, ARC_STEPS) : [[m.x, m.y]];
    }
    const corners: [Point, number][] = [
      [[m.x + m.width, m.y + m.height], 0],
      [[m.x, m.y + m.height], Math.PI / 2],
      [[m.x, m.y], Math.PI],
      [[m.x + m.width, m.y], (Math.PI * 3) / 2],
    ];
    return corners.flatMap(([corner, from]) =>
      pad
        ? arc(corner, pad, from, from + Math.PI / 2, ARC_STEPS / 4)
        : [corner],
    );
  });
}

/** The box around a list of points. */
export function pointsBox(points: readonly Point[]): Box {
  const xs = points.map(p => p[0]),
    ys = points.map(p => p[1]);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y};
}

/**
    The ellipse around a set of points, turned along their principal axis:
    centered on the middle of their extent along it and across it, and
    scaled up just enough to take in every point.
    @param points The points.
*/
export function ellipseAround(points: readonly Point[]): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  angle: number;
} {
  const n = points.length;
  const mx = points.reduce((s, p) => s + p[0], 0) / n,
    my = points.reduce((s, p) => s + p[1], 0) / n;
  let sxx = 0,
    syy = 0,
    sxy = 0;
  for (const [x, y] of points) {
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
    sxy += (x - mx) * (y - my);
  }
  const angle = Math.abs(sxy) < 1e-9 ? 0 : 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const local = points.map(([x, y]): Point => [
    x * cos + y * sin,
    -x * sin + y * cos,
  ]);
  const b = pointsBox(local);
  const u0 = b.x + b.width / 2,
    v0 = b.y + b.height / 2;
  const a = Math.max(b.width / 2, 0.5),
    c = Math.max(b.height / 2, 0.5);
  const k = Math.max(
    1,
    ...local.map(([u, v]) => Math.hypot((u - u0) / a, (v - v0) / c)),
  );
  return {
    cx: u0 * cos - v0 * sin,
    cy: u0 * sin + v0 * cos,
    rx: a * k,
    ry: c * k,
    angle,
  };
}

/** Points around an ellipse. */
function ellipsePoints(e: ReturnType<typeof ellipseAround>): Point[] {
  const cos = Math.cos(e.angle),
    sin = Math.sin(e.angle);
  return Array.from({length: ELLIPSE_STEPS}, (_, k) => {
    const t = (k / ELLIPSE_STEPS) * Math.PI * 2;
    const u = Math.cos(t) * e.rx,
      v = Math.sin(t) * e.ry;
    return [e.cx + u * cos - v * sin, e.cy + u * sin + v * cos] as Point;
  });
}

/**
    A convex polygon cut to the part of it inside a box (Sutherland–Hodgman).
    @param points The polygon.
    @param box The box.
*/
export function clipPolygon(points: readonly Point[], box: Box): Point[] {
  const x1 = box.x + box.width,
    y1 = box.y + box.height;
  const edges: [(p: Point) => number, (a: Point, b: Point) => Point][] = [
    [p => p[0] - box.x, (a, b) => atX(a, b, box.x)],
    [p => x1 - p[0], (a, b) => atX(a, b, x1)],
    [p => p[1] - box.y, (a, b) => atY(a, b, box.y)],
    [p => y1 - p[1], (a, b) => atY(a, b, y1)],
  ];
  let out = [...points];
  for (const [inside, cross] of edges) {
    const list = out;
    out = [];
    list.forEach((cur, k) => {
      const prev = list[(k + list.length - 1) % list.length];
      if (inside(cur) >= 0) {
        if (inside(prev) < 0) out.push(cross(prev, cur));
        out.push(cur);
      } else if (inside(prev) >= 0) out.push(cross(prev, cur));
    });
    if (!out.length) break;
  }
  return out;
}

/** Where the segment `a`–`b` crosses the vertical line at `x`. */
const atX = (a: Point, b: Point, x: number): Point => [
  x,
  a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]),
];

/** Where the segment `a`–`b` crosses the horizontal line at `y`. */
const atY = (a: Point, b: Point, y: number): Point => [
  a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]),
  y,
];

/**
    The outline around `marks`, `padding` pixels clear of each: their convex
    hull, the ellipse around that, or the box around it, cut to `clip` when
    given. Null without marks, or when nothing of it is left in `clip`.
    @param marks The marks.
    @param type The outline's kind.
    @param padding The room kept around each mark.
    @param clip The box it is cut to, such as the plot area.
*/
export function enclosure(
  marks: readonly EncloseMark[],
  type: EncloseType,
  padding: number,
  clip?: Box,
): Enclosure | null {
  const shape = outline(marks, type, padding);
  if (!shape || !clip) return shape;
  const points = clipPolygon(shape.points, clip);
  return points.length > 2 ? {type, points, box: pointsBox(points)} : null;
}

/** The outline around `marks` (see `enclosure`), uncut. */
function outline(
  marks: readonly EncloseMark[],
  type: EncloseType,
  padding: number,
): Enclosure | null {
  const traced = paddedPoints(marks, padding).filter(p =>
    p.every(Number.isFinite),
  );
  if (!traced.length) return null;
  if (type === "rect") {
    const box = pointsBox(traced);
    const {x, y, width, height} = box;
    const points: Point[] = [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ];
    return {type, points, box};
  }
  const hull = polygonHull(traced) ?? traced;
  const points = type === "ellipse" ? ellipsePoints(ellipseAround(hull)) : hull;
  return {type, points, box: pointsBox(points)};
}

/**
    A closed polygon as a path's `d`.
    @param points The polygon.
*/
export function polygonPathD(points: readonly Point[]): string {
  const round = (n: number) => Math.round(n * 100) / 100;
  return points.length
    ? `${points.map((p, i) => `${i ? "L" : "M"}${round(p[0])},${round(p[1])}`).join("")}Z`
    : "";
}
