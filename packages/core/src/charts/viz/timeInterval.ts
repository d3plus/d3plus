/**
    `timeInterval`: rolls a chart's dates up to a calendar period. Before a
    draw's data prep, every row's time fields (the chart's `time`, and on a
    Plot each axis that plots dates) are floored to the period's start, in
    copies of the rows, so rows in the same period aggregate with the
    chart's usual `aggs` and the timeline, the time filter, the axes, and
    the tooltips all read the period's start. A key floors in place; an
    accessor's floored Date is kept on the copy under an internal key, and
    the accessor is wrapped to read it for the draw (and to floor what it
    returns for any other row). Weeks start on the locale's first day of the
    week, and an axis in UTC floors in UTC.

    The chart's own rows stay as given: `data()` returns them, and each
    draw floors them again (`viz._data` holds the copies meanwhile).

    @module
*/

import type {DataPoint} from "@d3plus/data";
import {findWeekStart} from "@d3plus/locales";

import {INTERNAL_KEY_PREFIX} from "../features/shareKey.js";

import {
  plotAxisUtc,
  scaleTimeAxis,
  timelineUtc,
  timeValueAxes,
} from "../Plot/plotRangeBreaks.js";
import {
  asDate,
  isTimeInterval,
  TIME_INTERVALS,
  timeIntervalOf,
} from "./timeIntervalPeriods.js";
import {mapTimeSelection, pickedPeriods} from "./timeIntervalRange.js";
import {timeIntervalSource} from "./timeIntervalState.js";
import type {TimeIntervalState} from "./timeIntervalState.js";
import type {TimeIntervalName} from "./timeIntervalTypes.js";
import type {VizInstance} from "./vizTypes.js";

/** The axes a Plot plots values on. */
const AXES = ["x", "x2", "y", "y2"] as const;

/** Where a chart keeps an accessor `timeInterval` can floor. */
export type TimeIntervalSlot = "time" | (typeof AXES)[number];

type Read = (d: DataPoint, i: number) => unknown;

/** A field `timeInterval` floors: a data key, or an accessor whose Dates it floors. */
export interface TimeIntervalField {
  /** The accessors that read it. */
  slots: TimeIntervalSlot[];
  /** The data key, floored in place. */
  key?: string;
  /** The accessor, whose floored Date each copy keeps under `flooredKey`. */
  read?: Read;
  /** Whether it reads in UTC. */
  utc: boolean;
}

/** The internal key a copy keeps the floored Date of the accessor in `slot` under. */
export function flooredKey(slot: TimeIntervalSlot): string {
  return `${INTERNAL_KEY_PREFIX}Interval_${slot}`;
}

/** The accessors `wrapAccessor` wrapped, each with the one it wraps. */
const originals = new WeakMap<Read, Read>();

/** The accessor in `slot`, as the chart was given it. */
function accessorIn(viz: VizInstance, slot: TimeIntervalSlot): unknown {
  const fn =
    slot === "time"
      ? viz.schema.time
      : (viz as unknown as Record<string, unknown>)[`_${slot}`];
  return typeof fn === "function" ? (originals.get(fn as Read) ?? fn) : fn;
}

/** Puts `fn` in `slot`. */
function setAccessor(viz: VizInstance, slot: TimeIntervalSlot, fn: Read): void {
  if (slot === "time") viz.schema.time = fn as typeof viz.schema.time;
  else (viz as unknown as Record<string, unknown>)[`_${slot}`] = fn;
}

/** Puts back the accessors `applyTimeInterval` wrapped. */
function unwrapAccessors(viz: VizInstance): void {
  for (const slot of ["time", ...AXES] as TimeIntervalSlot[]) {
    const fn = accessorIn(viz, slot);
    if (typeof fn === "function") setAccessor(viz, slot, fn as Read);
  }
}

/**
    An accessor that reads the floored Date a copy keeps under `key`, and
    floors what `read` returns for a row without one.
    @param read The accessor.
    @param key The internal key.
    @param floor Floors a Date.
    @param utc Whether it reads in UTC.
*/
export function wrapAccessor(
  read: Read,
  key: string,
  floor: (d: Date) => Date,
  utc = false,
): Read {
  const wrapped: Read = (d, i) => {
    if (d && typeof d === "object" && key in d) return d[key];
    const value = read(d, i);
    const day = asDate(value, utc);
    return day ? floor(day) : value;
  };
  originals.set(wrapped, read);
  return wrapped;
}

/**
    The fields `timeInterval` floors: the `time` key or accessor, and each
    Plot axis key or accessor whose axis plots dates (the `time` values, a
    `"time"` or `"utc"` scale over dates, or Dates), each with whether it
    reads in UTC. A key or accessor two of them share is one field.
    @param viz The chart.
*/
export function timeIntervalFields(viz: VizInstance): TimeIntervalField[] {
  const fields: TimeIntervalField[] = [];
  const add = (slot: TimeIntervalSlot, given: unknown, utc: boolean) => {
    const key = typeof given === "string" ? given : undefined;
    const read = typeof given === "function" ? (given as Read) : undefined;
    if (!key && !read) return;
    const same = fields.find(f => (key ? f.key === key : f.read === read));
    if (same) {
      same.slots.push(slot);
      same.utc ||= utc;
    } else fields.push({slots: [slot], ...(key ? {key} : {read}), utc});
  };
  const row = viz._data?.[0];
  if (!row) return fields;
  // A key, when the accessor reads it (one given as a function keeps the
  // key it replaced).
  const keyOf = (key: unknown, read: unknown): unknown =>
    typeof key === "string" &&
    typeof read === "function" &&
    (read as Read)(row, 0) === row[key]
      ? key
      : read;
  const time = accessorIn(viz, "time");
  const user = (viz as unknown as {_userTime?: unknown})._userTime;
  add("time", keyOf(user, time), timelineUtc(viz));
  const plotsTime = timeValueAxes(viz);
  for (const axis of AXES) {
    const key = (viz as unknown as Record<string, unknown>)[`_${axis}Key`];
    const read = accessorIn(viz, axis);
    if (typeof read !== "function") continue;
    const value = (read as Read)(row, 0);
    if (
      plotsTime.includes(axis) ||
      scaleTimeAxis(viz, axis, value) ||
      (value instanceof Date && !isNaN(+value))
    )
      add(axis, keyOf(key, read), plotAxisUtc(viz, axis));
  }
  return fields;
}

/**
    Copies of `rows` with each of `fields` floored to `name`'s period (see
    `timeIntervalOf`): a key in place, an accessor's Date under its
    `flooredKey`. A row with no date to floor is kept as it is.
    @param rows The rows.
    @param fields The fields to floor (see `timeIntervalFields`).
    @param name The period.
    @param weekStart The week's first day.
*/
export function floorRows(
  rows: DataPoint[],
  fields: TimeIntervalField[],
  name: TimeIntervalName,
  weekStart = 0,
): DataPoint[] {
  if (!fields.length) return rows;
  const floors = fields.map(field => ({
    field,
    interval: timeIntervalOf(name, field.utc, weekStart),
  }));
  return rows.map((row, i) => {
    let out: DataPoint | undefined;
    for (const {field, interval} of floors) {
      const value = field.key ? row[field.key] : field.read!(row, i);
      const d = asDate(value, field.utc);
      if (!d) continue;
      out ??= {...row};
      const key = field.key ?? flooredKey(field.slots[0]);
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

export {asDate, isTimeInterval, TIME_INTERVALS, timeIntervalOf};
export {timeIntervalSource};

/**
    Floors the chart's rows to `timeInterval` for the coming draw (see the
    module docs), or puts its own rows and accessors back once it has none.
    A change of period carries the timeline's selection and `timeFilter`
    over to the new periods (see `mapTimeSelection`). A chart that never
    sets `timeInterval` is left alone.
    @param viz The chart.
*/
export function applyTimeInterval(viz: VizInstance): void {
  const state = viz.ctx.timeInterval as TimeIntervalState | undefined;
  const value = viz.schema.timeInterval;
  const name = isTimeInterval(value) ? value : undefined;
  if (!name && !state) return;
  const raw = timeIntervalSource(viz);
  const weekStart = chartWeekStart(viz);
  const changed = state?.name !== name;
  const picked = changed
    ? pickedPeriods(viz, state?.rows ?? raw, state?.name, weekStart)
    : undefined;
  unwrapAccessors(viz);
  viz._data = raw;
  let rows = raw;
  if (!name || !raw?.length) viz.ctx.timeInterval = undefined;
  else {
    const fields = timeIntervalFields(viz);
    rows = floorRows(raw, fields, name, weekStart);
    for (const field of fields) {
      if (!field.read) continue;
      const floor = timeIntervalOf(name, field.utc, weekStart);
      const wrapped = wrapAccessor(
        field.read,
        flooredKey(field.slots[0]),
        d => floor.floor(d),
        field.utc,
      );
      for (const slot of field.slots) setAccessor(viz, slot, wrapped);
    }
    viz.ctx.timeInterval = {raw, rows, name} satisfies TimeIntervalState;
    viz._data = rows;
  }
  if (changed) mapTimeSelection(viz, rows, picked, name, weekStart);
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
  const field = raw?.length ? timeIntervalFields(viz)[0] : undefined;
  if (!field) return keep(TIME_INTERVALS);
  const utc = field.utc;
  const dates = raw
    .map((row, i) =>
      asDate(field.key ? row[field.key] : field.read!(row, i), utc),
    )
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
