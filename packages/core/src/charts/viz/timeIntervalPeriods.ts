/**
    The calendar periods `timeInterval` rolls dates up to, and the d3-time
    intervals that floor dates to them.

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

import {date} from "@d3plus/dom";

import type {TimeIntervalName} from "./timeIntervalTypes.js";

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

/** A value as a Date, or undefined when it doesn't read as one. */
export function asDate(value: unknown, utc: boolean): Date | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (Array.isArray(value)) return undefined;
  const d = date(value as Parameters<typeof date>[0], {utc});
  return d instanceof Date && !isNaN(+d) ? d : undefined;
}
