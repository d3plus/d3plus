/**
    Where a glyph sits: the keys a chart places its marks by (a Plot's `x`
    and `y`, a Matrix's `row` and `column`) take the value its wedge rows
    share, or their mean, rather than the sum merging rows gives, so data
    repeating a place on every wedge row draws the glyph there. A key the
    chart's `aggs` sets merges as `aggs` says.

    @module
*/

import type {DataPoint} from "@d3plus/data";

import {fieldNameOf} from "../../utils/fieldAccessor.js";
import type {VizInstance} from "../viz/vizTypes.js";

/**
    The data keys a chart places its marks by, less those its `aggs` sets.
    @param viz The chart.
*/
export function glyphPlaceKeys(viz: VizInstance): string[] {
  const slots = viz as VizInstance & {_x2Key?: string; _y2Key?: string};
  const aggs = (viz.schema.aggs ?? {}) as Record<string, unknown>;
  const keys = [
    slots._xKey,
    slots._yKey,
    slots._x2Key,
    slots._y2Key,
    fieldNameOf(viz.schema.row),
    fieldNameOf(viz.schema.column),
  ].filter((k): k is string => typeof k === "string" && !(k in aggs));
  return [...new Set(keys)];
}

/** A value as a number to compare and average by: a number, or a date's time. */
const numeric = (v: unknown): number =>
  v instanceof Date ? v.getTime() : typeof v === "number" ? v : NaN;

/**
    The value rows placed together share: the one they all hold, else the
    mean of their numbers or dates. Undefined when they hold none, or
    disagree on values that aren't all numbers or all dates.
    @param values The rows' values; missing ones are skipped.
*/
export function sharedOrMean(values: unknown[]): unknown {
  const present = values.filter(v => v !== undefined && v !== null);
  if (!present.length) return undefined;
  const [first] = present;
  const same = (v: unknown) =>
    v === first || (v instanceof Date && numeric(v) === numeric(first));
  if (present.every(same)) return first;
  const dates = present.every(v => v instanceof Date);
  const numbers = present.map(numeric);
  if (!dates && !present.every(v => typeof v === "number")) return undefined;
  if (!numbers.every(Number.isFinite)) return undefined;
  const mean = numbers.reduce((sum, v) => sum + v, 0) / numbers.length;
  return dates ? new Date(mean) : mean;
}

/**
    Writes each of `keys` on a merged row as `rows` share it (see
    `sharedOrMean`), leaving the merge's value where they disagree on
    values with no mean.
    @param d The merged row.
    @param rows The rows merged into it.
    @param keys The keys to place by (see `glyphPlaceKeys`).
*/
export function placeMergedRow(
  d: DataPoint,
  rows: DataPoint[],
  keys: string[],
): void {
  for (const key of keys) {
    const value = sharedOrMean(rows.map(r => r[key]));
    if (value !== undefined) d[key] = value as DataPoint[keyof DataPoint];
  }
}
