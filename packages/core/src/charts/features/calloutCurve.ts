/**
    A curved callout connector: when a placed callout's box ends up far from
    its anchor, its connector bows to one side on its way there, so it reads
    as a pointer rather than as a line of the chart. The stroke and its
    arrowhead are laid out as a curved edge's are (see `curvedArrows.ts`).
*/
import type {Point} from "./calloutLayout.js";
import {cubicArrowEdge, cubicPolyline, pathPointBack} from "./curvedArrows.js";
import {cubicPathD, trimCubic} from "./edgeArrows.js";

type Cubic = [Point, Point, Point, Point];

/** How far a curved connector bows out from its chord, as a share of the chord's length. */
export const CURVE_BOW = 0.22;

/**
    The cubic Bézier curve a connector from `from` to `to` follows: bowed
    out from the chord by `CURVE_BOW` of its length, upward (toward the top
    of the plot), or to the right for a nearly vertical chord. Null when the
    ends meet.
    @param from Where the connector leaves the box.
    @param to The anchor.
*/
export function connectorCurve(from: Point, to: Point): Cubic | null {
  const vx = to[0] - from[0],
    vy = to[1] - from[1];
  const length = Math.hypot(vx, vy);
  if (length < 1) return null;
  let nx = -vy / length,
    ny = vx / length;
  // Bow upward, or rightward when the chord runs (nearly) straight up and down.
  const flip = Math.abs(ny) < 0.1 ? nx < 0 : ny > 0;
  if (flip) [nx, ny] = [-nx, -ny];
  const bow = length * CURVE_BOW;
  const at = (t: number): Point => [
    from[0] + vx * t + nx * bow,
    from[1] + vy * t + ny * bow,
  ];
  return [from, at(1 / 3), at(2 / 3), to];
}

/** A curved connector's stroke, and where its marker goes. */
export interface CurvedConnector {
  /** The stroke's path. */
  d: string;
  /** The arrowhead's tip and base, with an arrow marker. */
  arrow?: {tip: Point; base: Point};
  /** Where a dot marker sits: the stroke's end. */
  end: Point;
}

/**
    The stroke of a curved connector along `curve`, ending `standoff` pixels
    back along it from the anchor, and short of an arrowhead `size` pixels
    long there with `arrow`.
    @param curve The connector's curve, from the box to the anchor.
    @param marker The anchor's marker and its size.
    @param standoff The gap left before the anchor.
*/
export function curvedConnector(
  curve: Cubic,
  marker: {arrow: boolean; size: number; strokeWidth: number},
  standoff = 0,
): CurvedConnector {
  const arrow = marker.arrow && marker.size > 0;
  const end = pathPointBack(cubicPolyline(curve), Math.max(0, standoff));
  if (!arrow) return {d: cubicPathD(trimCubic(curve, 0, standoff)), end};
  const edge = cubicArrowEdge(
    curve,
    {
      ends: {source: false, target: true},
      size: marker.size,
      source: 0,
      target: marker.size,
      strokeWidth: marker.strokeWidth,
    },
    {source: 0, target: Math.max(0, standoff)},
  );
  if (!edge.target) return {d: edge.d, end};
  return {
    d: edge.d,
    arrow: {tip: edge.target.tip, base: edge.target.base},
    end,
  };
}
