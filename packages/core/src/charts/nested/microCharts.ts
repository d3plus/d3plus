/**
    Word-sized charts drawn straight into a box as scene nodes: a bar for one
    value, a sparkline for a series, and a box plot or strip for a set of
    values. A KPI tile's sparkline, a Table's cells, and the table view's
    cells draw them.

    @module
*/
import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import {sparklinePoints} from "../KPI/tileLayout.js";
import type {Box, SparklineType} from "../KPI/tileLayout.js";

/** What every node of a mark carries: the row it stands for, and no pointer of its own. */
export interface MarkCommon {
  datum?: DataPoint;
  index?: number;
}

/** One point of a sparkline, and whether it is in the current period. */
export interface SparkValue {
  value: number;
  current?: boolean;
}

/** The fields every mark node takes from `common`. */
const shared = (common: MarkCommon) => ({
  ...(common.datum !== undefined ? {datum: common.datum} : {}),
  ...(common.index !== undefined ? {index: common.index} : {}),
  interactive: false,
});

/**
    A sparkline of `points` filling `box`: a line (with a dot on its last
    current point), the same over a faint area, or a bar per point, the
    current ones solid.
    @param points The series, in order.
    @param box Where it draws.
    @param type `"line"`, `"area"`, or `"bar"`.
    @param color The marks' color.
    @param key The key its node keys start with.
    @param common The row the marks stand for.
    @param ring The color around the last point's dot (the background).
*/
export function sparklineMarks(
  points: SparkValue[],
  box: Box,
  type: SparklineType,
  color: string,
  key: string,
  common: MarkCommon,
  ring: string,
): SceneNode[] {
  const placed = sparklinePoints(
    points.map(p => p.value),
    box,
    type,
  );
  const base = shared(common);
  if (type === "bar") {
    const step = box.width / Math.max(1, placed.length);
    const width = Math.max(1, step * 0.7);
    return placed.flatMap((p, k): SceneNode[] =>
      Number.isFinite(p.y)
        ? [
            {
              type: "rect",
              key: `${key}-bar-${k}`,
              x: p.x - width / 2,
              y: Math.min(p.y, p.base),
              width,
              height: Math.abs(p.base - p.y),
              paint: {fill: color, opacity: points[k].current ? 1 : 0.4},
              ...base,
            },
          ]
        : [],
    );
  }
  const line = placed
    .filter(p => Number.isFinite(p.y))
    .map(p => [p.x, p.y] as [number, number]);
  if (line.length < 2) return [];
  const nodes: SceneNode[] = [];
  if (type === "area")
    nodes.push({
      type: "area",
      key: `${key}-area`,
      topline: line,
      baseline: line.map(([x]) => [x, box.y + box.height]),
      paint: {fill: color, opacity: 0.15},
      ...base,
    });
  nodes.push({
    type: "line",
    key: `${key}-line`,
    points: line,
    paint: {fill: "none", stroke: color, strokeWidth: 2},
    ...base,
  });
  let last = -1;
  points.forEach((p, k) => {
    if (p.current && Number.isFinite(placed[k].y)) last = k;
  });
  if (last >= 0)
    nodes.push({
      type: "circle",
      key: `${key}-current`,
      cx: placed[last].x,
      cy: placed[last].y,
      r: 3.5,
      paint: {fill: color, stroke: ring, strokeWidth: 1.5},
      ...base,
    });
  return nodes;
}

/**
    A horizontal bar for `value` in `box`, from zero along `domain` (the
    smallest and largest values its column shows): to the right for a
    positive value, to the left for a negative one. None for a value that
    isn't a number.
*/
export function barMarks(
  value: number,
  domain: [number, number],
  box: Box,
  color: string,
  key: string,
  common: MarkCommon,
): SceneNode[] {
  if (!Number.isFinite(value)) return [];
  const lo = Math.min(0, domain[0]),
    hi = Math.max(0, domain[1]);
  const span = hi - lo || 1;
  const x = (v: number) => box.x + ((v - lo) / span) * box.width;
  const zero = x(0);
  const end = x(value);
  return [
    {
      type: "rect",
      key: `${key}-bar`,
      x: Math.min(zero, end),
      y: box.y,
      width: Math.max(value ? 1 : 0, Math.abs(end - zero)),
      height: box.height,
      paint: {fill: color},
      ...shared(common),
    },
  ];
}

/** A set of values' five-number summary, or undefined for none. */
export interface BoxStats {
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
}

/** The value at quantile `p` of `sorted` values, linearly interpolated. */
function quantile(sorted: number[], p: number): number {
  const at = (sorted.length - 1) * p;
  const lo = Math.floor(at),
    hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}

/** The five-number summary of the finite `values`, or undefined when there are none. */
export function boxStats(values: number[]): BoxStats | undefined {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return undefined;
  return {
    min: sorted[0],
    q1: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    q3: quantile(sorted, 0.75),
    max: sorted[sorted.length - 1],
  };
}

/** How a distribution draws: a box plot, or a strip of a tick per value. */
export type DistributionType = "box" | "strip";

/** A distribution setting read as `"box"` (the default) or `"strip"`. */
export function distributionType(value: unknown): DistributionType {
  return value === "strip" ? "strip" : "box";
}

/**
    The distribution of `values` in `box`, along `domain` (the smallest and
    largest values its column shows): a box plot (whiskers from the least to
    the greatest value, a box over the middle half, a line at the median),
    or a strip of a faint tick per value.
*/
export function distributionMarks(
  values: number[],
  domain: [number, number],
  box: Box,
  type: DistributionType,
  color: string,
  key: string,
  common: MarkCommon,
): SceneNode[] {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return [];
  const span = domain[1] - domain[0];
  const x = (v: number) =>
    span > 0
      ? box.x + ((v - domain[0]) / span) * box.width
      : box.x + box.width / 2;
  const base = shared(common);
  const mid = box.y + box.height / 2;
  if (type === "strip")
    return finite.map((v, k) => ({
      type: "line" as const,
      key: `${key}-tick-${k}`,
      points: [
        [x(v), box.y],
        [x(v), box.y + box.height],
      ] as [number, number][],
      paint: {stroke: color, strokeWidth: 1.5, opacity: 0.5},
      ...base,
    }));
  const stats = boxStats(finite)!;
  const half = box.height * 0.35;
  return [
    {
      type: "line",
      key: `${key}-whisker`,
      points: [
        [x(stats.min), mid],
        [x(stats.max), mid],
      ],
      paint: {stroke: color, strokeWidth: 1},
      ...base,
    },
    {
      type: "rect",
      key: `${key}-box`,
      x: x(stats.q1),
      y: mid - half,
      width: Math.max(1, x(stats.q3) - x(stats.q1)),
      height: half * 2,
      paint: {fill: color, fillOpacity: 0.35, stroke: color, strokeWidth: 1},
      ...base,
    },
    {
      type: "line",
      key: `${key}-median`,
      points: [
        [x(stats.median), mid - half],
        [x(stats.median), mid + half],
      ],
      paint: {stroke: color, strokeWidth: 2},
      ...base,
    },
  ];
}
