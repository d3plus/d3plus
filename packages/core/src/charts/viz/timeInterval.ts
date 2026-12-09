/**
    `timeInterval`: rolls a chart's dates up to a calendar period. Before a
    draw's data prep, every row's time fields (the chart's `time` key, and
    on a Plot each axis key that plots dates) are floored to the period's
    start, in copies of the rows, so rows in the same period aggregate with
    the chart's usual `aggs` and the timeline, the time filter, the axes,
    and the tooltips all read the period's start. Weeks start on the
    locale's first day of the week, and an axis in UTC floors in UTC.

    The chart's own rows are kept and floored again for every draw;
    `viz._data` holds the floored copies meanwhile.

    @module
*/
import {
  timeDay,
  timeFriday,
  timeMonday,
  timeMonth,
  timeSaturday,
  timeSunday,
  timeThursday,
  timeTuesday,
  timeWednesday,
  timeYear,
  utcDay,
  utcFriday,
  utcMonday,
  utcMonth,
  utcSaturday,
  utcSunday,
  utcThursday,
  utcTuesday,
  utcWednesday,
  utcYear,
} from "d3-time";
import type {TimeInterval} from "d3-time";

import type {DataPoint} from "@d3plus/data";
import {date} from "@d3plus/dom";
import {findWeekStart} from "@d3plus/locales";

import {
  plotAxisUtc,
  scaleTimeAxis,
  timelineUtc,
  timeValueAxes,
} from "../Plot/plotRangeBreaks.js";
import type {TimeIntervalName} from "./timeIntervalTypes.js";
import type {VizInstance} from "./vizTypes.js";

/** Every period, finest first. */
export const TIME_INTERVALS: TimeIntervalName[] = [
  "day",
  "week",
  "month",
  "quarter",
  "year",
];

/** Weeks starting on each day, Sunday first. */
const WEEKS = [
  timeSunday,
  timeMonday,
  timeTuesday,
  timeWednesday,
  timeThursday,
  timeFriday,
  timeSaturday,
];
const UTC_WEEKS = [
  utcSunday,
  utcMonday,
  utcTuesday,
  utcWednesday,
  utcThursday,
  utcFriday,
  utcSaturday,
];

/** Whether `value` names a period. */
export function isTimeInterval(value: unknown): value is TimeIntervalName {
  return TIME_INTERVALS.includes(value as TimeIntervalName);
}

/**
    The d3-time interval that floors dates to `name`'s periods: weeks start
    on `weekStart` (0 = Sunday … 6 = Saturday), quarters in January, April,
    July, and October.
    @param name The period.
    @param utc Floor in UTC.
    @param weekStart The week's first day.
*/
export function timeIntervalOf(
  name: TimeIntervalName,
  utc = false,
  weekStart = 0,
): TimeInterval {
  const day = ((Math.round(weekStart) % 7) + 7) % 7;
  if (name === "day") return utc ? utcDay : timeDay;
  if (name === "week") return (utc ? UTC_WEEKS : WEEKS)[day];
  if (name === "quarter") return (utc ? utcMonth : timeMonth).every(3)!;
  if (name === "month") return utc ? utcMonth : timeMonth;
  return utc ? utcYear : timeYear;
}

/** The axes a Plot plots values on. */
const AXES = ["x", "x2", "y", "y2"] as const;

/**
    The data keys `timeInterval` floors, each with whether it reads in UTC:
    the `time` key, and each Plot axis key whose axis plots dates (the
    `time` values, a `"time"` or `"utc"` scale over dates, or Dates). Only
    keys given as strings can be floored.
    @param viz The chart.
*/
export function timeIntervalFields(viz: VizInstance): Map<string, boolean> {
  const fields = new Map<string, boolean>();
  const add = (key: string, utc: boolean) =>
    fields.set(key, (fields.get(key) ?? false) || utc);
  const time = (viz as unknown as {_userTime?: unknown})._userTime;
  if (typeof time === "string") add(time, timelineUtc(viz));
  const row = viz._data?.[0];
  if (!row) return fields;
  const plotsTime = timeValueAxes(viz);
  for (const axis of AXES) {
    const key = (viz as unknown as Record<string, unknown>)[`_${axis}Key`];
    const read = viz[`_${axis}`] as
      ((d: DataPoint, i: number) => unknown) | undefined;
    if (typeof key !== "string" || typeof read !== "function") continue;
    const value = read(row, 0);
    if (
      plotsTime.includes(axis) ||
      scaleTimeAxis(viz, axis, value) ||
      (value instanceof Date && !isNaN(+value))
    )
      add(key, plotAxisUtc(viz, axis));
  }
  return fields;
}

/** A value as a Date, or undefined when it doesn't read as one. */
function asDate(value: unknown, utc: boolean): Date | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const d = date(value as Parameters<typeof date>[0], {utc});
  return d instanceof Date && !isNaN(+d) ? d : undefined;
}

/**
    Copies of `rows` with each of `fields` floored to `name`'s period (see
    `timeIntervalOf`); a row with no date to floor is kept as it is.
    @param rows The rows.
    @param fields The keys to floor, each with whether it reads in UTC.
    @param name The period.
    @param weekStart The week's first day.
*/
export function floorRows(
  rows: DataPoint[],
  fields: Map<string, boolean>,
  name: TimeIntervalName,
  weekStart = 0,
): DataPoint[] {
  if (!fields.size) return rows;
  const floors = Array.from(fields, ([key, utc]) => ({
    key,
    utc,
    interval: timeIntervalOf(name, utc, weekStart),
  }));
  return rows.map(row => {
    let out: DataPoint | undefined;
    for (const {key, utc, interval} of floors) {
      const d = asDate(row[key], utc);
      if (!d) continue;
      out ??= {...row};
      out[key] = interval.floor(d) as unknown as DataPoint[string];
    }
    return out ?? row;
  });
}

/**
    How many periods of `name` the dates span, counting only the periods
    that hold a date.
*/
export function periodCount(
  dates: Date[],
  name: TimeIntervalName,
  utc = false,
  weekStart = 0,
): number {
  const interval = timeIntervalOf(name, utc, weekStart);
  return new Set(dates.map(d => +interval.floor(d))).size;
}

/** The first day of the week in the chart's locale. */
export function chartWeekStart(viz: Pick<VizInstance, "schema">): number {
  const locale = viz.schema.locale;
  return findWeekStart(typeof locale === "string" ? locale : "");
}

/** What `timeInterval` keeps between draws (on `viz.ctx.timeInterval`). */
interface TimeIntervalState {
  /** The chart's own rows. */
  raw: DataPoint[];
  /** The floored copies written to `viz._data`. */
  rows: DataPoint[];
  /** `viz._data` once the draw's data prep ran (a chart can derive rows of its own from the copies). */
  drawn?: DataPoint[];
  /** The period they were floored to. */
  name: TimeIntervalName;
}

/** The chart's own rows: `viz._data`, unless it holds rows `applyTimeInterval` floored (or a draw derived from them). */
export function timeIntervalSource(viz: VizInstance): DataPoint[] {
  const state = viz.ctx.timeInterval as TimeIntervalState | undefined;
  return state && (viz._data === state.rows || viz._data === state.drawn)
    ? state.raw
    : viz._data;
}

/**
    Floors the chart's rows to `timeInterval` for the coming draw (see the
    module docs), or puts its own rows back once it has none. A change of
    period drops the timeline's selection and `timeFilter`, whose dates
    belong to the old periods. A chart that never sets `timeInterval` is
    left alone.
    @param viz The chart.
*/
export function applyTimeInterval(viz: VizInstance): void {
  const state = viz.ctx.timeInterval as TimeIntervalState | undefined;
  const value = viz.schema.timeInterval;
  const name = isTimeInterval(value) ? value : undefined;
  if (!name && !state) return;
  const raw = timeIntervalSource(viz);
  if (state && state.name !== name && state.raw === raw) {
    viz.schema.timeFilter = false;
    viz._timelineSelection = false;
  }
  viz._data = raw;
  if (!name || !raw?.length) {
    viz.ctx.timeInterval = undefined;
    return;
  }
  const fields = timeIntervalFields(viz);
  const rows = floorRows(raw, fields, name, chartWeekStart(viz));
  viz.ctx.timeInterval = {raw, rows, name} satisfies TimeIntervalState;
  viz._data = rows;
}

/**
    Records the rows the draw's data prep left in `viz._data`, so the next
    `applyTimeInterval` knows them for rows it derived from the floored
    copies rather than new rows of the chart's own.
    @param viz The chart.
*/
export function settleTimeInterval(viz: VizInstance): void {
  const state = viz.ctx.timeInterval as TimeIntervalState | undefined;
  if (state) state.drawn = viz._data;
}

/**
    The periods `timeInterval`'s switcher offers: `timeIntervalConfig.intervals`
    when set, else each period that splits the chart's dates into more than
    one period, leaving out one that splits them exactly as a coarser one
    does (daily rows offer no "week" if every week holds one row, monthly
    rows no "day" or "week"). The current period is always offered.
    @param viz The chart.
*/
export function offeredIntervals(viz: VizInstance): TimeIntervalName[] {
  const current = viz.schema.timeInterval;
  const config = (viz.schema.timeIntervalConfig ?? {}) as {
    intervals?: unknown;
  };
  const keep = (list: TimeIntervalName[]): TimeIntervalName[] =>
    TIME_INTERVALS.filter(n => list.includes(n) || n === current);
  if (Array.isArray(config.intervals))
    return keep(config.intervals.filter(isTimeInterval));
  const raw = timeIntervalSource(viz);
  const fields = raw?.length ? timeIntervalFields(viz) : new Map();
  const [key, utc] = Array.from(fields)[0] ?? [];
  if (key === undefined) return keep(TIME_INTERVALS);
  const dates = raw
    .map(row => asDate(row[key], Boolean(utc)))
    .filter((d): d is Date => d !== undefined);
  const weekStart = chartWeekStart(viz);
  const counts = TIME_INTERVALS.map(n =>
    periodCount(dates, n, Boolean(utc), weekStart),
  );
  return keep(
    TIME_INTERVALS.filter(
      (_, i) => counts[i] > 1 && counts[i] !== counts[i + 1],
    ),
  );
}
