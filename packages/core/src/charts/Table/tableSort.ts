/**
    A Table's sort and page: what it starts on (`tableSort`), what a header
    click or the pager moves it to, and the rows in that order.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {compareValues} from "../drawSteps/tableViewMarkup.js";
import type {TableColumn} from "./columns.js";

/** Which column the rows are sorted by, and which way. */
export interface TableSort {
  /** The column's index. */
  column: number;
  direction: "asc" | "desc";
}

/** What a Table keeps between draws: the sort a header click picked, and the page. */
export interface TableState {
  /** The sort a header click picked, over `tableSort`. */
  sort?: TableSort;
  page: number;
}

/** The chart's table state, kept on its `ctx` and made on first use. */
export function tableState(viz: {ctx: Record<string, unknown>}): TableState {
  viz.ctx.tableState ??= {page: 0};
  return viz.ctx.tableState as TableState;
}

/**
    `tableSort` read against the columns: `{column, direction}`, where
    `column` is a column's index, its header, or its data key, and
    `direction` is `"asc"` (the default) or `"desc"`. Undefined for none, or
    for a column that isn't there or can't sort.
*/
export function resolveTableSort(
  setting: unknown,
  columns: TableColumn[],
  keys: (string | undefined)[] = [],
): TableSort | undefined {
  if (!setting || typeof setting !== "object") return undefined;
  const {column, direction} = setting as Record<string, unknown>;
  const index =
    typeof column === "number"
      ? column
      : columns.findIndex((c, k) => c.label === column || keys[k] === column);
  const target = columns[index];
  if (!target || !target.sortable) return undefined;
  return {column: index, direction: direction === "desc" ? "desc" : "asc"};
}

/** The sort a click on `column`'s header gives: the other way when it already sorts, else ascending. */
export function nextSort(
  current: TableSort | undefined,
  column: number,
): TableSort {
  return current?.column === column
    ? {column, direction: current.direction === "asc" ? "desc" : "asc"}
    : {column, direction: "asc"};
}

/**
    `rows` (with their index in the drawn rows) in `sort`'s order: by the
    column's own comparator, or else by `valueOf`, numbers by size, dates in
    time, text in the locale's order (missing values last either way). Ties
    keep their drawn order.
*/
export function sortTableRows<T extends {data: DataPoint; i: number}>(
  rows: T[],
  sort: TableSort | undefined,
  columns: TableColumn[],
  valueOf: (column: TableColumn, row: T) => unknown,
  locale: string,
): T[] {
  const column = sort && columns[sort.column];
  if (!sort || !column) return rows;
  const dir = sort.direction === "desc" ? -1 : 1;
  const keyed = rows.map((row, k) => ({row, k, v: valueOf(column, row)}));
  keyed.sort((a, b) => {
    const order = column.compare
      ? dir * column.compare(a.row.data, b.row.data)
      : nilsLast(a.v, b.v, dir, locale);
    return order || a.k - b.k;
  });
  return keyed.map(x => x.row);
}

/** Missing (or `NaN`) values last whichever way the sort runs; the rest compared `dir`-wise. */
function nilsLast(a: unknown, b: unknown, dir: number, locale: string): number {
  const nil = (v: unknown) =>
    v === null ||
    v === undefined ||
    v === "" ||
    (typeof v === "number" && !Number.isFinite(v));
  if (nil(a) || nil(b)) return nil(a) && nil(b) ? 0 : nil(a) ? 1 : -1;
  return dir * compareValues(a, b, locale);
}

/** The page `page` clamped to the pages there are. */
export function clampPage(page: number, pages: number): number {
  return Math.min(Math.max(0, Math.floor(page) || 0), Math.max(0, pages - 1));
}
