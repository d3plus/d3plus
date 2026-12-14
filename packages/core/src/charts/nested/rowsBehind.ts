/**
    The raw rows behind a drawn row: what a chart's rollup merged into it
    (a bar summing 2010–2020 stands for those eleven rows), which a nested
    chart draws by default.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {computeTimeFilter, dataFilter} from "../pipeline/preDrawData.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {rolledRows} from "./rolledRows.js";

/** `d` unwrapped from the `{__d3plus__, data}` wrappers shapes carry. */
export function sourceRow(d: unknown): DataPoint {
  let row = d as DataPoint & {__d3plus__?: boolean; data?: unknown};
  while (row && row.__d3plus__ && row.data) row = row.data as typeof row;
  return row;
}

/**
    Looks up the raw rows behind drawn rows (see `rowsBehind`), grouping the
    chart's rows by their ids once, on the first row that needs them.
    @param viz The chart.
    @param allTime Whether rows from every period count.
*/
export function rowsBehindLookup(
  viz: VizInstance,
  allTime = false,
): (d: unknown, i: number) => DataPoint[] {
  let groups: Map<string, DataPoint[]> | undefined;
  const ids = typeof viz._ids === "function" ? viz._ids : undefined;
  const key = (d: DataPoint, i: number) => ids!(d, i).join("\u0000");
  const group = (): Map<string, DataPoint[]> => {
    const out = new Map<string, DataPoint[]>();
    const filter = dataFilter(viz);
    const timeFilter = allTime
      ? undefined
      : ((viz.schema.timeFilter || computeTimeFilter(viz)) as
          ((d: DataPoint, i: number) => boolean) | undefined);
    (viz._data ?? []).forEach((r, k) => {
      if ((filter && !filter(r, k)) || (timeFilter && !timeFilter(r, k)))
        return;
      const id = key(r, k);
      const list = out.get(id);
      if (list) list.push(r);
      else out.set(id, [r]);
    });
    return out;
  };
  return (d, i) => {
    const row = sourceRow(d);
    if (!row || typeof row !== "object") return [];
    if (!allTime) {
      const leaves = rolledRows(row);
      if (leaves) return leaves;
    }
    if (!ids || !viz._data?.length) return [row];
    groups ??= group();
    return groups.get(key(row, i)) ?? [row];
  };
}

/**
    The raw rows behind the drawn row `d`: the rows the chart's rollup
    merged into it; else the chart's rows that share its ids and pass its
    filters (the time filter too, unless `allTime`); else `d` alone. With
    `allTime`, rows sharing its ids in every period, as a sparkline of the
    row's history reads them.
    @param viz The chart.
    @param d The drawn row (or a shape's wrapper around it).
    @param i Its index.
    @param allTime Whether rows from every period count.
*/
export function rowsBehind(
  viz: VizInstance,
  d: unknown,
  i: number,
  allTime = false,
): DataPoint[] {
  return rowsBehindLookup(viz, allTime)(d, i);
}

/**
    The raw rows a drawn row stands for, read from it alone: what the
    chart's rollup merged into it, else the row itself. Where `rowsBehind`
    would also gather the rows sharing its ids (a point's whole series), this
    keeps to the rows a set of points was drawn from.
    @param d The drawn row (or a shape's wrapper around it).
*/
export function leafRows(d: unknown): DataPoint[] {
  const row = sourceRow(d);
  if (!row || typeof row !== "object") return [];
  return rolledRows(row) ?? [row];
}
