/**
    A nested chart's default color: the color of the mark (or row) it is
    drawn for. Its rows take the color of the mark they came from, and a
    row its own chart merged takes the color of the first row merged into
    it that has one (or, when the merge kept no rows, of the first row
    sharing its text fields).

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {rolledRows} from "./rolledRows.js";
import {sourceRow} from "./rowsBehind.js";

/** The colors a nested chart's rows take: one for all, and each row's own. */
export interface NestedColors {
  /** The color of the mark the chart is drawn for. */
  color?: string;
  /** The color of the mark each raw row came from. */
  rows?: Map<object, string>;
}

/** Each of `rows` mapped to `color`, added to `map`. */
export function colorNestedRows(
  map: Map<object, string>,
  rows: DataPoint[],
  color: string | undefined,
): Map<object, string> {
  if (color) for (const row of rows) map.set(row, color);
  return map;
}

/**
    A `color` accessor that colors a nested chart's rows as `colors` says:
    a row by the mark it came from (a merged row by the first of its rows
    that has one, else the first row sharing its text fields), else the one
    color. Undefined when there are no colors.
*/
export function nestedColorAccessor(
  colors: NestedColors | undefined,
): ((d: DataPoint) => string) | undefined {
  const map = colors?.rows;
  const fallback =
    colors?.color ?? (map ? map.values().next().value : undefined);
  if (!fallback) return undefined;
  if (!map || !map.size) return () => fallback;
  const found = new WeakMap<object, string>();
  return d => {
    const row = sourceRow(d) as object;
    if (!row || typeof row !== "object") return fallback;
    const own = map.get(row) ?? found.get(row);
    if (own) return own;
    let color: string | undefined;
    for (const leaf of rolledRows(row as DataPoint) || []) {
      color = map.get(leaf);
      if (color) break;
    }
    color ??= sharedTextColor(map, row as DataPoint) ?? fallback;
    found.set(row, color);
    return color;
  };
}

/**
    The color of the first colored row whose text fields all match `row`'s:
    a row the nested chart merged without keeping its rows (such as a line's
    series) matches the rows of its series by their ids.
*/
function sharedTextColor(
  map: Map<object, string>,
  row: DataPoint,
): string | undefined {
  const text = Object.entries(row).filter(([, v]) => typeof v === "string");
  if (!text.length) return undefined;
  for (const [r, color] of map)
    if (text.every(([k, v]) => (r as DataPoint)[k] === v)) return color;
  return undefined;
}
