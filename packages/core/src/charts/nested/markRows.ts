/**
    The raw rows behind a hovered mark, read on hover for the default
    tooltip charts: in the shown period or in every period, for a group
    row (a Treemap's group header) as well as a drawn row, and the chart's
    periods. Each lookup is built once per draw, on the first hover that
    needs it.

    @module
*/
import {merge} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";
import {date} from "@d3plus/dom";

import {timelineUtc} from "../Plot/plotRangeBreaks.js";
import {computeTimeFilter, dataFilter} from "../pipeline/preDrawData.js";
import {groupDepthOf, groupPath} from "../viz/groupRow.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {rowsBehindLookup, sourceRow} from "./rowsBehind.js";

type Accessor = (d: DataPoint, i: number) => unknown;
type RowTest = (d: DataPoint, i: number) => boolean;

/** What one draw's lookups keep, by the draw's `_filteredData`. */
interface DrawLookups {
  shown?: (d: unknown, i: number) => DataPoint[];
  allTime?: (d: unknown, i: number) => DataPoint[];
  periods?: TimePeriods | null;
}

const lookups = new WeakMap<object, DrawLookups>();

/** The lookups kept for `viz`'s current draw. */
export function drawLookups(viz: VizInstance): DrawLookups {
  const key = (viz._filteredData ?? viz) as object;
  let found = lookups.get(key);
  if (!found) lookups.set(key, (found = {}));
  return found;
}

/** `viz`'s time filter for the shown period(s): its `timeFilter`, else the one its timeline synthesizes. */
function shownFilter(viz: VizInstance): RowTest | undefined {
  return (viz.schema.timeFilter || computeTimeFilter(viz)) as
    RowTest | undefined;
}

/** A row's period, in milliseconds, or NaN. */
export function periodOf(
  viz: VizInstance,
): ((d: DataPoint, i: number) => number) | undefined {
  const time = viz.schema.time as Accessor | undefined;
  if (typeof time !== "function") return undefined;
  const utc = timelineUtc(viz);
  return (d, i) => {
    const value = time(d, i);
    if (value === undefined || value === null || value === "") return NaN;
    return Number(date(value as Parameters<typeof date>[0], {utc}));
  };
}

/** A chart's periods: every one its rows hold, and those its timeline shows. */
export interface TimePeriods {
  /** Every period, in order (milliseconds). */
  all: number[];
  /** The periods shown, in order. */
  shown: number[];
}

/**
    The periods `viz`'s rows (those passing its filters) hold, and which of
    them its timeline (or `timeFilter`) shows. Undefined without `time`.
    @param viz The chart.
*/
export function chartPeriods(viz: VizInstance): TimePeriods | undefined {
  const kept = drawLookups(viz);
  if (kept.periods !== undefined) return kept.periods ?? undefined;
  const period = periodOf(viz);
  if (!period) {
    kept.periods = null;
    return undefined;
  }
  const filter = dataFilter(viz);
  const timeFilter = shownFilter(viz);
  const all = new Set<number>(),
    shown = new Set<number>();
  (viz._data ?? []).forEach((r, k) => {
    if (filter && !filter(r, k)) return;
    const ms = period(r, k);
    if (!Number.isFinite(ms)) return;
    all.add(ms);
    if (!timeFilter || timeFilter(r, k)) shown.add(ms);
  });
  const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b);
  kept.periods = {all: sorted(all), shown: sorted(shown)};
  return kept.periods;
}

/**
    The raw rows in the group a group row stands for (its key at each
    `groupBy` level down to its own), passing the chart's filters, and its
    time filter unless `allTime`.
*/
function groupRowsOf(
  viz: VizInstance,
  d: DataPoint,
  depth: number,
  allTime: boolean,
): DataPoint[] {
  const groupBy = viz.schema.groupBy as Accessor[];
  const path = groupPath(groupBy, d, depth).map(v => `${v}`);
  const filter = dataFilter(viz);
  const timeFilter = allTime ? undefined : shownFilter(viz);
  return (viz._data ?? []).filter(
    (r, k) =>
      (!filter || filter(r, k)) &&
      (!timeFilter || timeFilter(r, k)) &&
      path.every((key, level) => `${groupBy[level](r, k)}` === key),
  );
}

/**
    The raw rows behind the hovered mark `d`: a group row's group (or, in
    every period, the group of a mark drawn above the deepest `groupBy`
    level), else the rows its rollup merged (see `rowsBehind`), in the
    shown period, or in every period with `allTime`.
    @param viz The chart.
    @param d The hovered row (or a shape's wrapper around it).
    @param i Its index.
    @param allTime Whether rows from every period count.
*/
export function markRows(
  viz: VizInstance,
  d: unknown,
  i: number,
  allTime = false,
): DataPoint[] {
  const row = sourceRow(d);
  if (!row || typeof row !== "object") return [];
  const depth = groupDepthOf(row);
  if (depth !== undefined) return groupRowsOf(viz, row, depth, allTime);
  // A mark drawn above the deepest level holds its group's rows.
  const drawDepth = viz._drawDepth;
  if (allTime && drawDepth < (viz.schema.groupBy as Accessor[]).length - 1)
    return groupRowsOf(viz, row, drawDepth, true);
  const kept = drawLookups(viz);
  if (!allTime) return (kept.shown ??= rowsBehindLookup(viz))(row, i);
  return (kept.allTime ??= rowsBehindLookup(viz, true))(row, i);
}

/** `rows` merged into one, as the chart merges a mark's rows. */
export function mergeMarkRows(viz: VizInstance, rows: DataPoint[]): DataPoint {
  if (rows.length === 1) return rows[0];
  return viz._mergeRows
    ? viz._mergeRows(rows)
    : (merge(rows, viz.schema.aggs) as DataPoint);
}
