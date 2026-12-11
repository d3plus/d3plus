/**
    Carries a chart's timeline selection and `timeFilter` over when its
    `timeInterval` changes (see `timeInterval.ts`): the dates the filter
    kept, read at the old period, widen to whole periods of the new one, and
    the selection becomes the new periods they cover. A selection that
    covers every period falls back to the chart's default one.

    @module
*/
import {max, min} from "d3-array";

import type {DataPoint} from "@d3plus/data";
import {date} from "@d3plus/dom";

import {timelineUtc} from "../Plot/plotRangeBreaks.js";
import {asDate, timeIntervalOf} from "./timeIntervalPeriods.js";
import type {TimeIntervalName} from "./timeIntervalTypes.js";
import type {VizInstance} from "./vizTypes.js";

type Read = (d: DataPoint, i: number) => unknown;

/** The chart's time values in `rows`, as Dates. */
function timeDates(viz: VizInstance, rows: DataPoint[]): Date[] {
  const time = viz.schema.time as Read | undefined;
  if (typeof time !== "function") return [];
  const utc = timelineUtc(viz);
  const out: Date[] = [];
  rows.forEach((d, i) => {
    const value = time(d, i);
    for (const v of Array.isArray(value) ? value : [value]) {
      const day = asDate(v, utc);
      if (day) out.push(day);
    }
  });
  return out;
}

/**
    The span of time `timeFilter` keeps among `rows`, from the start of its
    first period to the last moment of its last (`name`'s periods, or the
    dates themselves without one). Undefined when the chart has no
    `timeFilter`, and null when it keeps no row.
    @param viz The chart.
    @param rows The rows the filter was set on.
    @param name Their period.
    @param weekStart The week's first day.
*/
export function pickedPeriods(
  viz: VizInstance,
  rows: DataPoint[],
  name: TimeIntervalName | undefined,
  weekStart = 0,
): [Date, Date] | null | undefined {
  const filter = viz.schema.timeFilter as
    ((d: DataPoint, i: number) => boolean) | false | undefined;
  if (typeof filter !== "function" || !rows?.length) return undefined;
  const dates = timeDates(
    viz,
    rows.filter((d, i) => filter(d, i)),
  );
  if (!dates.length) return null;
  const first = new Date(min(dates, Number)!);
  const last = new Date(max(dates, Number)!);
  if (!name) return [first, last];
  const interval = timeIntervalOf(name, timelineUtc(viz), weekStart);
  const end = interval.offset(interval.floor(last), 1);
  return [interval.floor(first), new Date(+end - 1)];
}

/**
    Sets the timeline selection and `timeFilter` to the periods of `name`
    that `picked` reaches into (see `pickedPeriods`), widened outward to
    whole periods. With nothing picked, a pick that keeps nothing, or one
    that covers every period, both go back to the chart's default.
    @param viz The chart.
    @param rows The rows, floored to `name`.
    @param picked The span the old selection kept.
    @param name The new period.
    @param weekStart The week's first day.
*/
export function mapTimeSelection(
  viz: VizInstance,
  rows: DataPoint[],
  picked: [Date, Date] | null | undefined,
  name: TimeIntervalName | undefined,
  weekStart = 0,
): void {
  viz._timelineSelection = false;
  viz.schema.timeFilter = false;
  if (!picked) return;
  const utc = timelineUtc(viz);
  const interval = name ? timeIntervalOf(name, utc, weekStart) : undefined;
  const lo = interval ? +interval.floor(picked[0]) : +picked[0];
  const hi = interval
    ? +interval.offset(interval.floor(picked[1]), 1) - 1
    : +picked[1];
  const times = timeDates(viz, rows).map(Number);
  const inside = times.filter(t => t >= lo && t <= hi);
  if (!inside.length) return;
  const from = min(inside)!,
    to = max(inside)!;
  if (from <= min(times)! && to >= max(times)!) return;
  viz._timelineSelection = [new Date(from), new Date(to)];
  viz.schema.timeFilter = (d: DataPoint, i: number) => {
    const value = (viz.schema.time as Read)(d, i);
    const ms = +(date(value as Parameters<typeof date>[0], {utc}) as Date);
    return ms >= from && ms <= to;
  };
}
