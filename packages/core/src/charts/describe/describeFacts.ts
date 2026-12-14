/**
    The facts a generated chart description states, read from the chart's
    drawn data: what it measures and by what, how many series or items it
    draws, its extremes, and the trend of a time series.

    @module
*/

import type {DataPoint} from "@d3plus/data";
import {formatAbbreviate} from "@d3plus/format";

import {axisIsYearLike} from "../../components/Axis/yearValues.js";
import {fieldNameOf} from "../../utils/fieldAccessor.js";
import {axisName, axisValue} from "../Plot/sharedTooltip.js";
import {vizDiscrete} from "../viz/discrete.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {chartKind} from "./chartKinds.js";
import type {DescribeMeasure} from "./chartKinds.js";
import {networkFacts} from "./networkFacts.js";

/** A labeled value, both written out. */
export interface DescribedPoint {
  label: string;
  value: string;
}

/** The direction of a time series, start to end. */
export type TrendDirection = "rose" | "fell" | "steady";

/** A time series' change from its first period to its last. */
export interface DescribedTrend {
  /** The series' label, or none for the total of several. */
  subject?: string;
  direction: TrendDirection;
  from: string;
  fromAt: string;
  to: string;
  toAt: string;
}

/** Everything a description can say about a chart. */
export interface DescriptionFacts {
  /** The chart's kind in words (an English translation key). */
  type: string;
  /**
      What the chart measures: an axis title or data field, `""` when it
      measures something with no name, or none when it measures nothing.
  */
  measure?: string;
  /** What a plot measures it by: its other axis's title or field. */
  by?: string;
  /** How many series, items, or nodes it draws. */
  count: number;
  unit: "series" | "items" | "nodes";
  /** A network's link count. */
  links?: number;
  /** A plot's lowest and highest values. */
  range?: {low: DescribedPoint; high: DescribedPoint};
  /** The largest and smallest parts of a whole, the largest with its share. */
  parts?: {high: DescribedPoint & {share: string}; low: DescribedPoint};
  /** A map's highest and lowest values. */
  extremes?: {high: DescribedPoint; low: DescribedPoint};
  /** A network's most connected node. */
  hub?: {label: string; links: number};
  trend?: DescribedTrend;
}

/** A row with its index and its measured value. */
interface Measured {
  d: DataPoint;
  i: number;
  raw: unknown;
  v: number;
}

type Accessor = (d: DataPoint, i: number) => unknown;

/** The chart's drawn rows. */
const rowsOf = (viz: VizInstance): DataPoint[] =>
  Array.isArray(viz._filteredData) ? viz._filteredData : [];

/** A value as a number for comparing: a Date's time, else `Number`. */
const numeric = (value: unknown): number =>
  value instanceof Date
    ? value.getTime()
    : typeof value === "number" || typeof value === "string"
      ? Number(value)
      : NaN;

/** The rows `value` reads a finite number from. */
export function measured(rows: DataPoint[], value: Accessor): Measured[] {
  const out: Measured[] = [];
  rows.forEach((d, i) => {
    const raw = value(d, i);
    const v = numeric(raw);
    if (raw !== null && raw !== "" && Number.isFinite(v))
      out.push({d, i, raw, v});
  });
  return out;
}

/** The rows with the lowest and highest values, or none for one or fewer. */
export function lowHigh(
  points: Measured[],
): {low: Measured; high: Measured} | undefined {
  if (points.length < 2) return undefined;
  let low = points[0];
  let high = points[0];
  for (const p of points) {
    if (p.v < low.v) low = p;
    if (p.v > high.v) high = p;
  }
  return low.v === high.v ? undefined : {low, high};
}

/** A row's label, as the chart draws it. */
const labelOf = (viz: VizInstance, d: DataPoint, i: number): string =>
  String(viz._drawLabel(d, i) ?? "");

/** A number in the chart's locale. */
const number = (viz: VizInstance, v: number): string =>
  formatAbbreviate(v, viz.schema.locale);

/**
    How a series moved from its first period to its last: `"steady"` when
    the two differ by no more than 1% of the larger.
*/
export function trendDirection(first: number, last: number): TrendDirection {
  const scale = Math.max(Math.abs(first), Math.abs(last));
  if (Math.abs(last - first) <= scale * 0.01) return "steady";
  return last > first ? "rose" : "fell";
}

/** Whether a plot's axis reads as time: a time axis, or one of years. */
function timeAxis(viz: VizInstance, k: "x" | "y"): boolean {
  if (viz[`_${k}Time`]) return true;
  const axis = viz[`_${k}Axis`];
  return Boolean(axis && axisIsYearLike(axis));
}

/**
    A plot's trend over its time axis (dates, or years): the measure summed
    per period, from the first period to the last, for the one series or for
    the total of several.
*/
function plotTrend(
  viz: VizInstance,
  points: Measured[],
  m: "x" | "y",
  b: "x" | "y",
  series: number,
): DescribedTrend | undefined {
  const at = viz[`_${b}`] as Accessor;
  const time = timeAxis(viz, b);
  const totals = new Map<number, {raw: unknown; total: number}>();
  for (const p of points) {
    const raw = at(p.d, p.i);
    if (!time && !(raw instanceof Date)) return undefined;
    const key = numeric(raw);
    if (!Number.isFinite(key)) continue;
    const entry = totals.get(key) ?? {raw, total: 0};
    entry.total += p.v;
    totals.set(key, entry);
  }
  if (totals.size < 2) return undefined;
  const keys = [...totals.keys()].sort((x, y) => x - y);
  const first = totals.get(keys[0])!;
  const last = totals.get(keys[keys.length - 1])!;
  return {
    subject: series === 1 ? labelOf(viz, points[0].d, points[0].i) : undefined,
    direction: trendDirection(first.total, last.total),
    from: axisValue(viz, m, first.total),
    fromAt: axisValue(viz, b, first.raw),
    to: axisValue(viz, m, last.total),
    toAt: axisValue(viz, b, last.raw),
  };
}

/**
    A plot's facts: its measured axis (the one that isn't discrete, else y)
    by the other, its series, its range, and its trend over a time axis.
*/
export function plotFacts(viz: VizInstance, type: string): DescriptionFacts {
  const m: "x" | "y" = vizDiscrete(viz) === "y" ? "x" : "y";
  const b: "x" | "y" = m === "x" ? "y" : "x";
  const value = viz[`_${m}`] as Accessor | undefined;
  const at = viz[`_${b}`] as Accessor | undefined;
  const rows = rowsOf(viz);
  const points = value ? measured(rows, value) : [];
  const ids = new Set(rows.map((d, i) => String(viz._id(d, i))));
  const facts: DescriptionFacts = {
    type,
    measure: axisName(viz, m) || "",
    by: axisName(viz, b) || undefined,
    count: ids.size,
    unit: ids.size < rows.length ? "series" : "items",
  };
  const ends = lowHigh(points);
  if (ends && at) {
    const point = (p: Measured): DescribedPoint => {
      const label = labelOf(viz, p.d, p.i);
      const where = axisValue(viz, b, at(p.d, p.i));
      return {
        label: label && label !== where ? `${label}, ${where}` : where,
        value: axisValue(viz, m, p.raw),
      };
    };
    facts.range = {low: point(ends.low), high: point(ends.high)};
  }
  if (at) facts.trend = plotTrend(viz, points, m, b, ids.size);
  return facts;
}

/** The accessor a chart's measure names, with its data field. */
function measureOf(
  viz: VizInstance,
  measure: DescribeMeasure | undefined,
): {value?: Accessor; name?: string} {
  const value = measure ? viz.schema[measure] : undefined;
  if (typeof value !== "function") return {};
  return {value: value as Accessor, name: fieldNameOf(value)};
}

/**
    A part-to-whole chart's facts: its items, and its largest part (with
    its share of the total) and smallest.
*/
export function partsFacts(
  viz: VizInstance,
  type: string,
  measure?: DescribeMeasure,
): DescriptionFacts {
  const rows = rowsOf(viz);
  const {value, name} = measureOf(viz, measure);
  const facts: DescriptionFacts = {
    type,
    measure: value ? (name ?? "") : undefined,
    count: rows.length,
    unit: "items",
  };
  const points = value ? measured(rows, value).filter(p => p.v >= 0) : [];
  const ends = lowHigh(points);
  if (!ends) return facts;
  const total = points.reduce((sum, p) => sum + p.v, 0);
  const point = (p: Measured): DescribedPoint => ({
    label: labelOf(viz, p.d, p.i),
    value: number(viz, p.v),
  });
  facts.parts = {
    high: {
      ...point(ends.high),
      share: `${number(viz, (ends.high.v / total) * 100)}%`,
    },
    low: point(ends.low),
  };
  return facts;
}

/** A map's facts: its places, and the highest and lowest by its measure. */
export function mapFacts(
  viz: VizInstance,
  type: string,
  measure?: DescribeMeasure,
): DescriptionFacts {
  const rows = rowsOf(viz);
  const {value, name} = measureOf(viz, measure);
  const facts: DescriptionFacts = {
    type,
    measure: value ? (name ?? "") : undefined,
    count: rows.length,
    unit: "items",
  };
  const ends = value ? lowHigh(measured(rows, value)) : undefined;
  if (ends) {
    const point = (p: Measured): DescribedPoint => ({
      label: labelOf(viz, p.d, p.i),
      value: number(viz, p.v),
    });
    facts.extremes = {high: point(ends.high), low: point(ends.low)};
  }
  return facts;
}

/**
    The facts a chart's description states, read the way its kind reads
    its data (see `chartKind`).
    @param viz The chart, after a draw.
*/
export function describeFacts(viz: VizInstance): DescriptionFacts {
  const {type, family, measure} = chartKind(viz);
  switch (family) {
    case "plot":
      return plotFacts(viz, type);
    case "parts":
      return partsFacts(viz, type, measure);
    case "map":
      return mapFacts(viz, type, measure);
    case "network":
      return networkFacts(viz, type);
    default:
      return {type, count: rowsOf(viz).length, unit: "items"};
  }
}
