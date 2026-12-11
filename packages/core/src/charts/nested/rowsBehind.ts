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
  const row = sourceRow(d);
  if (!row || typeof row !== "object") return [];
  if (!allTime) {
    const leaves = rolledRows(row);
    if (leaves) return leaves;
  }
  const data = viz._data ?? [];
  const ids = typeof viz._ids === "function" ? viz._ids : undefined;
  if (!ids || !data.length) return [row];
  const key = ids(row, i).join("\u0000");
  const filter = dataFilter(viz);
  const timeFilter = allTime
    ? undefined
    : ((viz.schema.timeFilter || computeTimeFilter(viz)) as
        ((d: DataPoint, i: number) => boolean) | undefined);
  const rows = data.filter(
    (r, k) =>
      (!filter || filter(r, k)) &&
      (!timeFilter || timeFilter(r, k)) &&
      ids(r, k).join("\u0000") === key,
  );
  return rows.length ? rows : [row];
}
