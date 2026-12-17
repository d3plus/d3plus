/**
    `applyTableLayout` — Table's layout stage: reads the columns, each drawn
    row's cells (its value, a sparkline's points from the row's history, a
    distribution's values from its rows in the period), sorts the rows,
    sizes the columns, and picks the page that shows. Stores the layout on
    `viz.ctx.table` and returns the page's rows.

    @module
*/
import {merge} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";
import {textWidth} from "@d3plus/dom";
import {fontFamilyStringify} from "@d3plus/text";

import {chartBounds} from "../features/chartGeometry.js";
import {kpiPeriods} from "../KPI/series.js";
import {boxStats} from "../nested/microCharts.js";
import type {SparkValue} from "../nested/microCharts.js";
import {rowsBehindLookup} from "../nested/rowsBehind.js";
import type {TransformStage} from "../pipeline/stages.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  accessorKeys,
  cellNumber,
  readsRawRows,
  tableColumns,
} from "./columns.js";
import type {ColumnHost, TableColumn} from "./columns.js";
import {planTableCharts} from "./tableCharts.js";
import {
  clampPage,
  resolveTableSort,
  sortTableRows,
  tableState,
} from "./tableSort.js";
import type {TableSort} from "./tableSort.js";
import {columnOffsets, columnWidths, tablePaging} from "./tableLayout.js";

/** A cell, read: its value, text, and the series or values a mark draws. */
export interface TableCell {
  value: unknown;
  /** The value as text. */
  text: string;
  /** A sparkline's points, in order. */
  points?: SparkValue[];
  /** A distribution's values. */
  values?: number[];
}

/** A drawn row: its row of data, cells, and place on the page. */
export interface TableRow {
  __d3plus__: true;
  data: DataPoint;
  i: number;
  /** A key stable across draws: the row's ids. */
  key: string;
  cells: TableCell[];
  /** The raw rows behind it in every period (a sparkline's or chart's). */
  history: DataPoint[];
  /** Its top, in the chart area (set for the page's rows). */
  y: number;
}

/** A column, placed. */
export interface TableColumnBox {
  column: TableColumn;
  x: number;
  width: number;
}

/** What `viz.ctx.table` holds after layout. */
export interface TableLayout {
  columns: TableColumnBox[];
  width: number;
  height: number;
  headerHeight: number;
  rowHeight: number;
  /** The page's rows. */
  rows: TableRow[];
  sort?: TableSort;
  page: number;
  pages: number;
  /** The rows on every page. */
  total: number;
  /** The page's first row (from 0) and the row after its last. */
  start: number;
  end: number;
  /** The pager's top, when there is more than one page. */
  pagerY?: number;
  /** Each column's extent, for its bars or distributions. */
  domains: ([number, number] | undefined)[];
  family: string;
  fontSize: number;
}

/** The header's and pager's height, in pixels. */
export const HEADER_HEIGHT = 32;
export const PAGER_HEIGHT = 34;
/** A row's height by default, and with a chart column. */
export const ROW_HEIGHT = 32;
export const CHART_ROW_HEIGHT = 60;
/** The cells' font size. */
export const FONT_SIZE = 12;
/** The room a sort chevron takes beside its header. */
export const SORT_ICON = 14;

/** The rows measured to fit a text column to its widest cell. */
const MEASURE_LIMIT = 500;

/** The values a sparkline draws: one per period of `rows` (by `x`), merged as the chart merges rows. */
export function sparkValues(
  column: TableColumn,
  rows: DataPoint[],
  aggs: Record<string, unknown> | undefined,
): SparkValue[] {
  const indexed = rows.map((row, i) => ({row, i}));
  const periods = column.x
    ? kpiPeriods(indexed, column.x)
    : indexed.map(r => ({time: r.i, rows: [r]}));
  return periods.map(p => {
    const merged =
      p.rows.length === 1
        ? p.rows[0].row
        : (merge(
            p.rows.map(r => r.row),
            aggs as Parameters<typeof merge>[1],
          ) as DataPoint);
    return {
      value: cellNumber(column.value(merged, p.rows[0].i)),
      current: true,
    };
  });
}

/** What a column sorts a row by: its value, a sparkline's last point, or a distribution's median. */
export function sortValue(column: TableColumn, cell: TableCell): unknown {
  if (column.type === "sparkline") {
    const last = [...(cell.points ?? [])]
      .reverse()
      .find(p => Number.isFinite(p.value));
    return last?.value;
  }
  if (column.type === "distribution")
    return boxStats(cell.values ?? [])?.median;
  if (column.type === "bar" || column.type === "number")
    return cellNumber(cell.value);
  return cell.value;
}

/** A column's extent: its own `domain`, else what its bars or distributions span. */
export function columnDomain(
  column: TableColumn,
  rows: TableRow[],
): [number, number] | undefined {
  if (column.domain) return column.domain;
  const values =
    column.type === "bar"
      ? rows.map(r => cellNumber(r.cells[column.index].value))
      : column.type === "distribution"
        ? rows.flatMap(r => r.cells[column.index].values ?? [])
        : [];
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return undefined;
  return [Math.min(...finite), Math.max(...finite)];
}

/** The header of the default first column: the drawn `groupBy` level's key. */
function labelHeader(viz: VizInstance): string {
  const raw = (viz as VizInstance & {_groupByRaw?: unknown})._groupByRaw;
  const level = Array.isArray(raw) ? raw[viz._drawDepth ?? 0] : raw;
  return typeof level === "string" ? level : "";
}

/** What the columns read from the chart. */
export function columnHost(viz: VizInstance): ColumnHost {
  return {
    locale: viz.schema.locale as string,
    time: viz.schema.time as ColumnHost["time"],
    label: (d, i) => viz._drawLabel(d, i),
    labelHeader: labelHeader(viz),
  };
}

/**
    Reads each of `data`'s rows' cells for `columns`, with the raw rows
    behind each row in every period.
*/
export function readTableRows(
  viz: VizInstance,
  columns: TableColumn[],
  data: DataPoint[],
): TableRow[] {
  const period = rowsBehindLookup(viz);
  const history = rowsBehindLookup(viz, true);
  const aggs = viz.schema.aggs as Record<string, unknown> | undefined;
  const seen = new Map<string, number>();
  return data.map((d, i) => {
    const past = history(d, i);
    const ids = viz._ids(d, i).join("-");
    const n = seen.get(ids) ?? 0;
    seen.set(ids, n + 1);
    const cells = columns.map((column): TableCell => {
      if (!readsRawRows(column.type)) {
        const value = column.value(d, i);
        return {value, text: column.format(value, d, i)};
      }
      if (column.type === "sparkline")
        return {
          value: undefined,
          text: "",
          points: sparkValues(column, past, aggs),
        };
      const values = period(d, i)
        .map((r, k) => cellNumber(column.value(r, k)))
        .filter(Number.isFinite);
      return {value: undefined, text: "", values};
    });
    return {
      __d3plus__: true,
      data: d,
      i,
      key: n ? `${ids}-${n}` : ids,
      cells,
      history: past,
      y: 0,
    };
  });
}

/** A column's widest text: its header (with room for a sort chevron) and its cells. */
function naturalWidth(
  column: TableColumn,
  rows: TableRow[],
  family: string,
): number {
  const measure = (text: string, weight: number) =>
    text
      ? textWidth(text, {
          "font-family": family,
          "font-size": FONT_SIZE,
          "font-weight": weight,
        })
      : 0;
  let widest = measure(column.label, 600) + (column.sortable ? SORT_ICON : 0);
  for (const row of rows.slice(0, MEASURE_LIMIT))
    widest = Math.max(widest, measure(row.cells[column.index].text, 400));
  return widest;
}

export const applyTableLayout: TransformStage = ({viz}) => {
  const {width, height} = chartBounds(viz);
  const data = (viz._filteredData ?? []) as DataPoint[];
  const host = columnHost(viz);
  const skip = accessorKeys([
    ...([] as unknown[]).concat(
      (viz as VizInstance & {_groupByRaw?: unknown})._groupByRaw ?? [],
    ),
    viz.schema.time,
  ]);
  const columns = tableColumns(viz.schema.columns, host, data[0], skip);
  const family = fontFamilyStringify(viz.schema.fontFamily);
  const all = readTableRows(viz, columns, data);

  const state = tableState(viz);
  const keys = (
    Array.isArray(viz.schema.columns) ? viz.schema.columns : []
  ).map((c: unknown) =>
    typeof c === "string"
      ? c
      : c && typeof (c as {value?: unknown}).value === "string"
        ? (c as {value: string}).value
        : undefined,
  );
  const sort =
    state.sort && columns[state.sort.column]?.sortable
      ? state.sort
      : resolveTableSort(viz.schema.tableSort, columns, keys);
  const sorted = sortTableRows(
    all,
    sort,
    columns,
    (column, row) => sortValue(column, row.cells[column.index]),
    host.locale,
  );

  const widths = columnWidths(
    columns.map(column => ({
      width: column.width,
      flex: column.type !== "text" && column.type !== "number",
      natural:
        column.type === "text" || column.type === "number"
          ? naturalWidth(column, sorted, family)
          : 0,
    })),
    Math.max(0, width),
  );
  const offsets = columnOffsets(widths);
  const setting = Number(viz.schema.rowHeight);
  const rowHeight =
    setting > 0
      ? setting
      : columns.some(c => c.type === "chart")
        ? CHART_ROW_HEIGHT
        : ROW_HEIGHT;
  const paging = tablePaging(
    sorted.length,
    height,
    rowHeight,
    HEADER_HEIGHT,
    PAGER_HEIGHT,
  );
  const page = clampPage(state.page, paging.pages);
  state.page = page;
  const start = page * paging.pageSize;
  const end = Math.min(sorted.length, start + paging.pageSize);
  const rows = sorted.slice(start, end);
  rows.forEach((row, k) => (row.y = HEADER_HEIGHT + k * rowHeight));

  const placed = columns.map((column, k) => ({
    column,
    x: offsets[k],
    width: widths[k],
  }));
  const layout: TableLayout = {
    columns: placed,
    width: widths.reduce((a, b) => a + b, 0),
    height,
    headerHeight: HEADER_HEIGHT,
    rowHeight,
    rows,
    sort,
    page,
    pages: paging.pages,
    total: sorted.length,
    start,
    end,
    pagerY: paging.pager ? height - PAGER_HEIGHT : undefined,
    domains: columns.map(column => columnDomain(column, all)),
    family,
    fontSize: FONT_SIZE,
  };
  viz.ctx.table = layout;
  planTableCharts(viz, layout);
  return {shapeData: rows as unknown as DataPoint[]};
};
