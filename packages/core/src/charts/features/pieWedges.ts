/**
    The wedges of a small pie or ring drawn as a single mark: a Geomap
    cluster's bubble, or a Plot or Matrix `"Pie"`/`"Donut"` glyph.
*/

import {arc} from "d3-shape";

/** One wedge: the path drawing it, centered on the origin, and its angles. */
export interface PieWedge {
  d: string;
  /** Its start angle, in radians clockwise from the top. */
  a0: number;
  /** Its end angle. */
  a1: number;
}

/**
    The wedges of a pie of radius `r` (a ring when `innerRadius` is above
    0), one per value, each spanning its share of the total, clockwise from
    the top in the order given. A value that isn't a positive number takes
    an empty wedge (`d` is `""`), as do all of them when none is positive.
    @param values Each wedge's value.
    @param r The outer radius.
    @param innerRadius The radius of the hole.
*/
export function pieWedges(
  values: number[],
  r: number,
  innerRadius = 0,
): PieWedge[] {
  const share = values.map(v => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = share.reduce((sum, v) => sum + v, 0);
  const shape = arc<{a0: number; a1: number}>()
    .innerRadius(Math.max(0, Math.min(innerRadius, r)))
    .outerRadius(Math.max(0, r))
    .startAngle(w => w.a0)
    .endAngle(w => w.a1);
  let a = 0;
  return share.map(v => {
    const a0 = a;
    if (total > 0) a += (2 * Math.PI * v) / total;
    return {a0, a1: a, d: v > 0 ? (shape({a0, a1: a}) ?? "") : ""};
  });
}
