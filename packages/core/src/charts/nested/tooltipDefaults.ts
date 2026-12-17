/**
    The chart a mark's tooltip shows when `tooltipConfig.chart` is unset,
    where the data allows one: the mark's measure over time, the members a
    mark rolls up, or every series at a Plot's hovered tick. Read on hover
    only, and kept per mark for the draw.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {vizDiscrete} from "../viz/discrete.js";
import {groupDepthOf} from "../viz/groupRow.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {chartMeasure} from "./chartMeasure.js";
import type {ChartMeasure} from "./chartMeasure.js";
import {
  drawLookups,
  markRows,
  mergeMarkRows,
  periodOf,
  chartPeriods,
} from "./markRows.js";
import {bucketRows} from "./rolledRows.js";
import {sourceRow} from "./rowsBehind.js";

type Accessor = (d: DataPoint, i: number) => unknown;

/** How many members or series a default bar chart lists before "+ N more". */
export const DEFAULT_BAR_LIMIT = 5;

/** One period of a mark's history. */
export interface HistoryPoint {
  /** The period's start. */
  period: Date;
  /** The mark's measure in that period. */
  value: number;
  /** Whether the chart shows that period. */
  current: boolean;
}

/** One bar of a default bar chart: a member, or a series. */
export interface DefaultBar {
  label: string;
  value: number;
  color?: string;
}

/** A default tooltip chart, before it is made into a chart config. */
export type TooltipDefault =
  | {
      kind: "sparkline";
      measure: ChartMeasure;
      points: HistoryPoint[];
      /** The raw rows it draws, which identify it. */
      rows: DataPoint[];
    }
  | {
      kind: "members" | "series";
      measure: ChartMeasure;
      bars: DefaultBar[];
      /** How many members or series it leaves out. */
      more: number;
      rows: DataPoint[];
    };

/**
    Whether `viz` plots its `time` on an axis (or its layout): a Plot whose
    axis reads the same value as `time`, or a time axis.
    @param viz The chart.
*/
export function timeOnAxis(viz: VizInstance): boolean {
  if (viz._timeOnDiscrete || viz._xTime || viz._yTime) return true;
  if (viz._x2Time || viz._y2Time) return true;
  const time = viz.schema.time as Accessor | undefined;
  const first = viz._filteredData?.[0];
  if (typeof time !== "function" || !first) return false;
  const t = time(first, 0);
  if (t === undefined || t === null) return false;
  return (["x", "y", "x2", "y2"] as const).some(k => {
    const read = viz[`_${k}`] as Accessor | undefined;
    return typeof read === "function" && read(first, 0) === t;
  });
}

/**
    The hovered mark's measure in every period, when the chart has `time`,
    shows one period, doesn't plot time on an axis, and the mark has rows in
    two periods or more. Undefined otherwise.
    @param viz The chart.
    @param d The hovered row.
    @param i Its index.
    @param measure The chart's measure.
*/
export function markHistory(
  viz: VizInstance,
  d: unknown,
  i: number,
  measure: ChartMeasure,
): {points: HistoryPoint[]; rows: DataPoint[]} | undefined {
  const periods = chartPeriods(viz);
  if (!periods || periods.shown.length !== 1 || timeOnAxis(viz)) return;
  const period = periodOf(viz)!;
  const rows = markRows(viz, d, i, true);
  const byPeriod = new Map<number, DataPoint[]>();
  rows.forEach((r, k) => {
    const ms = period(r, k);
    if (!Number.isFinite(ms)) return;
    const list = byPeriod.get(ms);
    if (list) list.push(r);
    else byPeriod.set(ms, [r]);
  });
  if (byPeriod.size < 2) return;
  const shown = periods.shown[0];
  const points = [...byPeriod.keys()]
    .sort((a, b) => a - b)
    .map(ms => ({
      period: new Date(ms),
      value: measure.value(mergeMarkRows(viz, byPeriod.get(ms)!), 0),
      current: ms === shown,
    }))
    .filter(p => Number.isFinite(p.value));
  return points.length >= 2 ? {points, rows} : undefined;
}

/** The color `viz` paints a row in, from its `shapeConfig.fill`. */
export function rowFill(viz: VizInstance, d: DataPoint): string | undefined {
  const fill = (viz.schema.shapeConfig as {fill?: unknown}).fill;
  const color =
    typeof fill === "function" ? (fill as Accessor)(d, 0) : (fill as unknown);
  return typeof color === "string" ? color : undefined;
}

/**
    `rows` grouped by `key`, each group merged and measured, largest first:
    the first `limit` as bars (each labelled by `label`, in the color the
    chart paints it), and how many groups are left over.
    @param viz The chart.
    @param rows The rows to group.
    @param key Each row's group.
    @param label A merged group's label.
    @param measure The chart's measure.
    @param limit How many bars to keep.
*/
export function rankedBars(
  viz: VizInstance,
  rows: DataPoint[],
  key: Accessor,
  label: (d: DataPoint) => string,
  measure: ChartMeasure,
  limit = DEFAULT_BAR_LIMIT,
): {bars: DefaultBar[]; groups: number; more: number} {
  const groups = new Map<string, DataPoint[]>();
  rows.forEach((r, k) => {
    const id = `${key(r, k)}`;
    const list = groups.get(id);
    if (list) list.push(r);
    else groups.set(id, [r]);
  });
  const ranked = [...groups.values()]
    .map(list => {
      const merged = mergeMarkRows(viz, list);
      return {merged, value: measure.value(merged, 0)};
    })
    .filter(g => Number.isFinite(g.value))
    .sort((a, b) => b.value - a.value);
  const bars = ranked.slice(0, limit).map(({merged, value}) => ({
    label: label(merged),
    value,
    color: rowFill(viz, merged),
  }));
  return {
    bars,
    groups: ranked.length,
    more: Math.max(0, ranked.length - limit),
  };
}

/**
    The members a hovered mark rolls up: a threshold bucket's items, or,
    for a mark drawn above the deepest `groupBy` level, the groups at the
    next level its rows span (two or more). Undefined otherwise.
    @param viz The chart.
    @param d The hovered row.
    @param i Its index.
    @param measure The chart's measure.
    @param bucketsOnly Whether to look for a threshold bucket alone.
*/
export function memberBars(
  viz: VizInstance,
  d: unknown,
  i: number,
  measure: ChartMeasure,
  bucketsOnly = false,
): {bars: DefaultBar[]; more: number; rows: DataPoint[]} | undefined {
  const row = sourceRow(d);
  if (!row || typeof row !== "object") return;
  const groupBy = viz.schema.groupBy as Accessor[];
  const bucket = bucketRows(row);
  let level: number;
  let rows: DataPoint[];
  if (bucket) {
    level = viz._drawDepth ?? groupBy.length - 1;
    rows = bucket;
  } else {
    if (bucketsOnly) return;
    level = (groupDepthOf(row) ?? viz._drawDepth ?? groupBy.length - 1) + 1;
    if (level >= groupBy.length) return;
    rows = markRows(viz, row, i);
  }
  const key = groupBy[level];
  if (!key) return;
  const out = rankedBars(
    viz,
    rows,
    key,
    merged => viz._drawLabel(merged, 0, level),
    measure,
  );
  return out.groups >= 2 ? {bars: out.bars, more: out.more, rows} : undefined;
}

/**
    Every series at a Plot's hovered tick, when its tooltip isn't shared
    (`tooltipShared` off), its discrete axis isn't time, and the tick holds
    two series or more. Undefined otherwise.
    @param viz The chart.
    @param d The hovered row.
    @param measure The chart's measure.
*/
export function seriesBars(
  viz: VizInstance,
  d: unknown,
  measure: ChartMeasure,
): {bars: DefaultBar[]; more: number; rows: DataPoint[]} | undefined {
  if (viz.schema.tooltipShared) return;
  if (measure.field !== "plot" || timeOnAxis(viz)) return;
  const discrete = vizDiscrete(viz);
  if (discrete !== "x" && discrete !== "y") return;
  const read = (discrete === "x" ? viz._x : viz._y) as Accessor | undefined;
  const row = sourceRow(d);
  if (typeof read !== "function" || !row || typeof row !== "object") return;
  const at = `${read(row, 0)}`;
  const rows = (viz._filteredData ?? []).filter(
    (r, k) => `${read(r, k)}` === at,
  );
  const id = viz._id as Accessor;
  const out = rankedBars(
    viz,
    rows,
    id,
    merged => viz._drawLabel(merged, 0),
    measure,
  );
  return out.groups >= 2 ? {bars: out.bars, more: out.more, rows} : undefined;
}

/**
    The chart a hovered mark's tooltip shows by default, or undefined when
    the data allows none (or the chart has no measure). A threshold
    bucket's members come first (its history mixes whatever it held in each
    period), then the mark's history, then the members a group rolls up,
    then every series at a Plot's tick.
    @param viz The chart.
    @param d The hovered row (or a shape's wrapper around it).
    @param i Its index.
*/
export function tooltipDefault(
  viz: VizInstance,
  d: unknown,
  i: number,
): TooltipDefault | undefined {
  const measure = chartMeasure(viz);
  if (!measure) return;
  const bucket = memberBars(viz, d, i, measure, true);
  if (bucket) return {kind: "members", measure, ...bucket};
  const spark = markHistory(viz, d, i, measure);
  if (spark) return {kind: "sparkline", measure, ...spark};
  const members = memberBars(viz, d, i, measure);
  if (members) return {kind: "members", measure, ...members};
  const series = seriesBars(viz, d, measure);
  if (series) return {kind: "series", measure, ...series};
  return undefined;
}

/** Each hovered row's default, kept for the draw. */
const kept = new WeakMap<object, WeakMap<object, TooltipDefault | null>>();

/** `tooltipDefault`, worked out once per hovered row for each draw. */
export function cachedTooltipDefault(
  viz: VizInstance,
  d: unknown,
  i: number,
): TooltipDefault | undefined {
  const row = sourceRow(d);
  if (!row || typeof row !== "object") return;
  const draw = drawLookups(viz) as object;
  let map = kept.get(draw);
  if (!map) kept.set(draw, (map = new WeakMap()));
  if (!map.has(row)) map.set(row, tooltipDefault(viz, row, i) ?? null);
  return map.get(row) ?? undefined;
}
