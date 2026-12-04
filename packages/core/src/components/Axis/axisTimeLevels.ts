/**
    Two-tier time axes (`timeLevels`): a time axis labels its ticks with
    the unit they step by alone ("Jan", "Feb", … or "1", "8", …) and names
    the period around them once, in a row of its own past the tick labels
    (a column beside them on a vertical axis), centered across the part of
    each period the axis shows, with a divider at each period's start:
    months over years, days over months, hours and minutes over days.
    Which tiers draw follows the ticks the axis labels, so they change as a
    zoom changes the domain. A horizontal axis whose period labels don't
    fit (a narrow chart, or ticks too fine for their periods) draws one
    tier, its labels written in full; a vertical one leaves out the names
    its column can't hold, drawing one tier only when it can hold none.
*/
import {
  timeDay,
  timeHour,
  timeMinute,
  timeMonth,
  timeYear,
  utcDay,
  utcHour,
  utcMinute,
  utcMonth,
  utcYear,
} from "d3-time";
import type {CountableTimeInterval} from "d3-time";
import {dateInterval} from "@d3plus/format";

import type Axis from "./Axis.js";
import {extent} from "d3-array";

import {
  groupSpan,
  layoutAxisLevels,
  levelColumnFits,
  levelTextWidths,
  measureLevelRow,
} from "./axisLevels.js";
import type {
  AxisLevelBox,
  AxisLevelGroup,
  AxisLevelLayout,
} from "./axisLevels.js";
import {isDiscreteScale} from "./axisLabelKinds.js";
import {
  axisTimeLocale,
  axisUtc,
  defaultTimeFormat,
  isValidDate,
} from "./timeValues.js";

/** A calendar unit a tier's labels name. */
export type TimeTierUnit =
  "year" | "quarter" | "month" | "day" | "hour" | "minute";

/** The two tiers a time axis draws: the unit its ticks step by, and the period that holds them. */
export interface TimeTier {
  inner: TimeTierUnit;
  outer: TimeTierUnit;
}

/** The period each tick unit's labels are named within. */
const OUTER: Partial<Record<TimeTierUnit, TimeTierUnit>> = {
  quarter: "year",
  month: "year",
  day: "month",
  hour: "day",
  minute: "day",
};

/** The calendar intervals of the outer units, local and UTC. */
const INTERVALS: Record<
  string,
  {local: CountableTimeInterval; utc: CountableTimeInterval}
> = {
  year: {local: timeYear, utc: utcYear},
  month: {local: timeMonth, utc: utcMonth},
  day: {local: timeDay, utc: utcDay},
  hour: {local: timeHour, utc: utcHour},
};

/**
    The unit a set of ordered Dates steps by, as a tier names it: the
    calendar interval `dateInterval` reads, or `"minute"` for steps of
    whole minutes; `undefined` for finer steps or fewer than two dates.
    @param dates The dates, in order.
    @param utc Read them in UTC.
*/
export function timeTierUnit(
  dates: Date[],
  utc = false,
): TimeTierUnit | undefined {
  if (dates.length < 2) return undefined;
  const unit = dateInterval(dates, {utc});
  if (unit) return unit;
  const minute = utc ? utcMinute : timeMinute;
  return dates.every(d => +minute.floor(d) === +d) ? "minute" : undefined;
}

/**
    The tiers for ticks stepping by `unit`: the unit and the period that
    holds it, or `undefined` for a unit no wider period names (years).
    @param unit The unit the ticks step by.
*/
export function timeTierFor(
  unit: TimeTierUnit | undefined,
): TimeTier | undefined {
  const outer = unit && OUTER[unit];
  return unit && outer ? {inner: unit, outer} : undefined;
}

/** Whether a 24-hour clock writes times in the default time locale. */
function hour24(utc: boolean): boolean {
  const threePm = utc
    ? new Date(Date.UTC(2000, 0, 1, 15))
    : new Date(2000, 0, 1, 15);
  return defaultTimeFormat(utc)("%X")(threePm).includes("15");
}

/**
    The format specifier a tier's labels use: an inner label names its unit
    alone ("Jan", "5", "3 PM"), and an outer label its period in full
    ("2024", "January 2024", "Jan 5, 2024").
    @param unit The tier's unit.
    @param tier Which tier.
    @param clock24 Whether times read on a 24-hour clock.
*/
export function timeTierSpecifier(
  unit: TimeTierUnit,
  tier: "inner" | "outer",
  clock24 = false,
): string {
  if (tier === "outer")
    return unit === "year"
      ? "%Y"
      : unit === "month"
        ? "%B %Y"
        : unit === "day"
          ? "%b %-d, %Y"
          : clock24
            ? "%H:%M"
            : "%-I %p";
  return unit === "year"
    ? "%Y"
    : unit === "quarter"
      ? "Q%q"
      : unit === "month"
        ? "%b"
        : unit === "day"
          ? "%-d"
          : clock24
            ? "%H:%M"
            : unit === "hour"
              ? "%-I %p"
              : "%-I:%M %p";
}

/**
    Writes a date as a tier labels it, in the axis's time locale (the
    default locale the layout pass sets).
    @param axis The axis.
    @param unit The tier's unit.
    @param tier Which tier.
*/
export function timeTierFormat(
  axis: Axis,
  unit: TimeTierUnit,
  tier: "inner" | "outer",
): (d: Date) => string {
  const utc = axisUtc(axis);
  const format = defaultTimeFormat(utc)(
    timeTierSpecifier(unit, tier, hour24(utc)),
  );
  const quarter = axisTimeLocale(axis).quarter;
  return (d: Date) => format(new Date(+d)).replace(/^Q/, quarter);
}

/**
    Whether an axis may draw two tiers: an axis of time, or of Date
    categories, with `timeLevels` on and no `tickFormat` or `levels`.
*/
export function timeLevelsAllowed(axis: Axis): boolean {
  const {scale, timeLevels, tickFormat, levels} = axis.schema;
  return (
    timeLevels !== false &&
    (scale === "time" || isDiscreteScale(scale)) &&
    typeof tickFormat !== "function" &&
    typeof levels !== "function"
  );
}

/** The periods the axis shows: each period's start and the part of it inside the domain. */
export function timePeriods(
  domain: [Date, Date],
  outer: TimeTierUnit,
  utc = false,
): {start: Date; lo: Date; hi: Date}[] {
  const entry = INTERVALS[outer];
  if (!entry) return [];
  const interval = utc ? entry.utc : entry.local;
  const [d0, d1] = +domain[0] <= +domain[1] ? domain : [domain[1], domain[0]];
  return interval.range(interval.floor(d0), d1).map(start => {
    const end = interval.offset(start, 1);
    return {
      start,
      lo: new Date(Math.max(+start, +d0)),
      hi: new Date(Math.min(+end, +d1)),
    };
  });
}

/** The last tier decision each axis made, read again while its labels and scale stay the same. */
const memo = new WeakMap<
  Axis,
  {labels: unknown[]; key: string; result: TimeLevelPlan | undefined}
>();

/** The tiers an axis draws and its outer row's boxes, before the row is measured for depth. */
interface TimeLevelPlan {
  tier: TimeTier;
  boxes: AxisLevelBox[];
  dividers: number[];
}

/**
    Plans an axis's two tiers for the ticks it labels: the tiers, the outer
    row's labels across the periods the domain shows, and the dividers at
    each period's start; `undefined` when it draws one tier. A period the
    axis shows only part of leaves out a label that doesn't fit, as a
    vertical axis does any label; on a horizontal axis a whole period whose
    label doesn't fit falls back to one tier, as does a row with no label
    shown.
    @param axis The axis, its scale built for this layout pass.
    @param labels The values it labels.
*/
export function planTimeLevels(
  axis: Axis,
  labels: unknown[],
): TimeLevelPlan | undefined {
  const scale = axis._d3Scale;
  if (!timeLevelsAllowed(axis) || !scale) return undefined;
  const domain = scale.domain() as unknown[];
  // Every label's format reads the plan: the key costs the same at any
  // number of categories.
  const range = scale.range() as number[];
  const key = [
    domain.length,
    domain[0],
    domain[domain.length - 1],
    range.length,
    range[0],
    range[range.length - 1],
  ]
    .map(Number)
    .join(",");
  const cached = memo.get(axis);
  if (cached && cached.labels === labels && cached.key === key)
    return cached.result;
  const result = plan(axis, labels, domain);
  memo.set(axis, {labels, key, result});
  return result;
}

/** A period the axis shows, in pixels along it. */
interface PeriodSpan {
  start: Date;
  lo: number;
  hi: number;
  /** Whether the axis shows all of it. */
  whole: boolean;
}

/** `planTimeLevels` without the memo. */
function plan(
  axis: Axis,
  labels: unknown[],
  domain: unknown[],
): TimeLevelPlan | undefined {
  const utc = axisUtc(axis);
  // A time axis may label timestamps; a category axis labels Dates.
  const stamps = axis.schema.scale === "time";
  const dates = labels
    .map(d =>
      isValidDate(d)
        ? new Date(+d)
        : stamps && typeof d === "number"
          ? new Date(d)
          : d,
    )
    .filter(isValidDate)
    .sort((a, b) => +a - +b);
  if (dates.length !== labels.length) return undefined;
  const tier = timeTierFor(timeTierUnit(dates, utc));
  if (!tier || domain.length < 2) return undefined;
  const spans =
    axis.schema.scale === "time"
      ? continuousSpans(axis, domain as Date[], tier.outer, utc)
      : categorySpans(axis, domain, tier.outer, utc);
  if (!spans) return undefined;
  const format = timeTierFormat(axis, tier.outer, "outer");
  const texts = spans.periods.map(p => format(p.start));
  const fit = periodFits(axis, texts, spans.periods);
  let shown = 0;
  const boxes: AxisLevelBox[] = [];
  for (let i = 0; i < spans.periods.length; i++) {
    const {start, lo, hi, whole} = spans.periods[i];
    const fits = fit[i];
    // A horizontal axis showing a period whole must label it; a vertical
    // one leaves out each name its column can't hold.
    if (!fits && whole && axis._position.horizontal) return undefined;
    if (fits) shown++;
    boxes.push({
      id: `time-level-${i}`,
      text: fits ? texts[i] : "",
      value: start,
      level: 0,
      lo,
      hi,
    });
  }
  return shown ? {tier, boxes, dividers: spans.dividers} : undefined;
}

/** How many times its own height a vertical axis's period label needs along the axis. */
const COLUMN_ROOM = 2;

/**
    Whether each period's label fits its span: along a horizontal axis, its
    width on one line; in a vertical axis's column, its lines, wrapped no
    wider than the column may grow, within half the span's height.
    @param axis The axis.
    @param texts Each period's label.
    @param periods Each period's span along the axis.
*/
function periodFits(
  axis: Axis,
  texts: string[],
  periods: PeriodSpan[],
): boolean[] {
  if (!axis._position.horizontal)
    return levelColumnFits(
      axis,
      texts,
      periods.map(({lo, hi}) => (hi - lo) / COLUMN_ROOM),
    );
  const widths = levelTextWidths(axis, texts);
  const p = axis.schema.padding as number;
  return periods.map(({lo, hi}, i) => widths[i] + p <= hi - lo);
}

/** The periods a time scale's domain shows, and the dividers at their starts. */
function continuousSpans(
  axis: Axis,
  domain: Date[],
  outer: TimeTierUnit,
  utc: boolean,
): {periods: PeriodSpan[]; dividers: number[]} {
  const [d0, d1] = [domain[0], domain[domain.length - 1]]
    .map(Number)
    .sort((a, b) => a - b);
  const entry = INTERVALS[outer];
  const interval = utc ? entry.utc : entry.local;
  const periods = timePeriods([new Date(d0), new Date(d1)], outer, utc).map(
    period => {
      const a = axis._getPosition(period.lo),
        b = axis._getPosition(period.hi);
      return {
        start: period.start,
        lo: Math.min(a, b),
        hi: Math.max(a, b),
        whole:
          +period.lo === +period.start &&
          +period.hi === +interval.offset(period.start, 1),
      };
    },
  );
  const dividers = periods
    .filter(period => +period.start > d0 && +period.start < d1)
    .map(period => axis._getPosition(period.start));
  return {periods, dividers};
}

/**
    The periods a category axis of Dates shows: its runs of neighboring
    categories in the same period, each across its categories' steps, and
    a divider at each run's first category but the first's. The first and
    last runs may hold only part
    of their periods; the ones between hold all of theirs that the data has.
*/
function categorySpans(
  axis: Axis,
  domain: unknown[],
  outer: TimeTierUnit,
  utc: boolean,
): {periods: PeriodSpan[]; dividers: number[]} | undefined {
  if (!domain.every(isValidDate)) return undefined;
  const scale = axis._d3Scale!;
  const entry = INTERVALS[outer];
  const interval = utc ? entry.utc : entry.local;
  const band = scale.bandwidth ? scale.bandwidth() / 2 : 0;
  const centers = domain.map(d => axis._getPosition(d) + band);
  const step = scale.step ? scale.step() : 0;
  const range = extent(scale.range() as number[]) as [number, number];
  const groups: AxisLevelGroup[] = [];
  let previous: number | undefined;
  domain.forEach((d, i) => {
    const key = +interval.floor(new Date(+(d as Date)));
    if (groups.length && key === previous) groups[groups.length - 1].last = i;
    else groups.push({value: new Date(key), first: i, last: i});
    previous = key;
  });
  const periods = groups.map((group, k) => {
    const [lo, hi] = groupSpan(group, centers, step, range);
    return {
      start: group.value as Date,
      lo,
      hi,
      whole: k > 0 && k < groups.length - 1,
    };
  });
  // A divider sits at the first category in time of the later period of
  // each two neighbors, whichever way the axis runs.
  const dividers = groups.slice(1).map((group, k) => {
    const before = groups[k];
    return +(group.value as Date) > +(before.value as Date)
      ? centers[group.first]
      : centers[before.last];
  });
  return {periods, dividers};
}

/**
    Lays out an axis's outer time row (see `planTimeLevels`) as the level
    rows `levels` draws, or `undefined` when it draws one tier.
    @param axis The axis, its scale built for this layout pass.
    @param labels The values it labels.
    @param hBuff How far its ticks reach past the axis line.
*/
export function layoutTimeLevels(
  axis: Axis,
  labels: unknown[],
  hBuff: number,
): AxisLevelLayout | undefined {
  const planned = planTimeLevels(axis, labels);
  if (!planned) return undefined;
  const row = measureLevelRow(axis, planned.boxes, axis._position.horizontal);
  return {
    rows: [row],
    dividers: planned.dividers.map(at => ({at, row: 0, clear: true})),
    room: row.depth,
    start: hBuff,
  };
}

/**
    The tier an axis's tick labels write their unit at, while it draws two
    (see `planTimeLevels`).
    @param axis The axis.
    @param labels The values it labels.
*/
export function axisTimeTier(
  axis: Axis,
  labels: unknown[],
): TimeTier | undefined {
  return planTimeLevels(axis, labels)?.tier;
}

/**
    The tiers an axis drew at its last layout, without planning anew (see
    `planTimeLevels`), or `undefined` for one tier.
    @param axis The axis, laid out.
*/
export function drawnTimeTier(axis: Axis): TimeTier | undefined {
  return timeLevelsAllowed(axis) ? memo.get(axis)?.result?.tier : undefined;
}

/**
    An axis's outer label rows: its category `levels`, else its time tiers
    (see `layoutTimeLevels`), else none.
    @param axis The axis, its scale built for this layout pass.
    @param labels The values it labels.
    @param hBuff How far its ticks reach past the axis line.
*/
export function outerLevels(
  axis: Axis,
  labels: unknown[],
  hBuff: number,
): AxisLevelLayout | undefined {
  return (
    layoutAxisLevels(axis, labels, hBuff) ??
    layoutTimeLevels(axis, labels, hBuff)
  );
}
