/**
    The data table's `tableViewColumns`: a Table's column types (text,
    numbers, bars, sparklines, distributions, and charts) drawn into the
    table view's HTML cells, the marks as inline SVG and the charts as
    nested charts drawn into their cells once the table is in the page.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {
  columnDomain,
  columnHost,
  readTableRows,
  sortValue,
} from "../Table/applyLayout.js";
import type {TableRow} from "../Table/applyLayout.js";
import {tableColumns} from "../Table/columns.js";
import type {TableColumn} from "../Table/columns.js";
import {sortTableRows} from "../Table/tableSort.js";
import {
  barMarks,
  distributionMarks,
  sparklineMarks,
} from "../nested/microCharts.js";
import {microSvg} from "../nested/microMarkup.js";
import {
  destroyNestedChart,
  drawNestedChart,
  inheritedConfig,
  nestedChartClass,
  nestedChartConfig,
  withNestedColor,
} from "../nested/nestedChart.js";
import type {NestedChartDraw, NestedChartSlot} from "../nested/nestedChart.js";
import {nestedColorAccessor} from "../nested/nestedColor.js";
import {tableRowColor} from "../Table/rowColor.js";
import {backgroundInk, chartBackground} from "../viz/backgroundInk.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {escapeHtml} from "./controlButtonStyle.js";

/** A row's height in the table view, and with a chart column. */
export const VIEW_ROW_HEIGHT = 30;
export const VIEW_CHART_ROW_HEIGHT = 60;
/** A mark's and a chart's width in a cell, unless its column sets one. */
export const VIEW_MARK_WIDTH = 120;
export const VIEW_CHART_WIDTH = 180;

/** The room around a sparkline or distribution in its box, so its end dots and strokes aren't cut off. */
const MARK_INSET = 4;

/** The class of a chart cell's box, which its chart draws into. */
export const VIEW_CHART_CLASS = "d3plus-table-view-chart";

/** The data table's columns, read for its rows. */
export interface TableViewColumns {
  columns: TableColumn[];
  /** Each data row's cells. */
  rows: Map<DataPoint, TableRow>;
  domains: ([number, number] | undefined)[];
  rowHeight: number;
}

/** The id a column's header and sort go by. */
export const viewColumnId = (index: number): string => `column-${index}`;

/** `tableViewColumns`, when it lists any. */
export function viewColumnsConfig(viz: Viz): unknown[] | undefined {
  const config = viz.schema.tableViewColumns as unknown;
  return Array.isArray(config) && config.length ? config : undefined;
}

/** Whether a column list has a chart column. */
const hasChart = (config: unknown[]): boolean =>
  config.some(
    c =>
      c !== null &&
      typeof c === "object" &&
      ((c as {type?: unknown}).type === "chart" ||
        ((c as {type?: unknown}).type === undefined &&
          Boolean((c as {chart?: unknown}).chart))),
  );

/** The table view's row height for `tableViewColumns`: taller with a chart column. */
export function viewRowHeight(config: unknown[] | undefined): number {
  return config && hasChart(config) ? VIEW_CHART_ROW_HEIGHT : VIEW_ROW_HEIGHT;
}

/** Reads `tableViewColumns` for `data`'s rows. */
export function readViewColumns(
  viz: Viz,
  config: unknown[],
  data: DataPoint[],
): TableViewColumns {
  const host = viz as unknown as VizInstance;
  chartsOf(viz).draws = new Map();
  const columns = tableColumns(config, columnHost(host), data[0], []);
  const read = readTableRows(host, columns, data);
  return {
    columns,
    rows: new Map(read.map(row => [row.data, row])),
    domains: columns.map(c => columnDomain(c, read)),
    rowHeight: viewRowHeight(config),
  };
}

/** `data` sorted by the column with id `column`, `direction`-wise; unchanged for any other id. */
export function sortViewRows(
  view: TableViewColumns,
  data: DataPoint[],
  sort: {column: string; direction: "asc" | "desc"},
  locale: string,
): DataPoint[] {
  const index = view.columns.findIndex(
    c => viewColumnId(c.index) === sort.column,
  );
  if (index < 0) return data;
  const rows = data
    .map(d => view.rows.get(d))
    .filter((r): r is TableRow => Boolean(r));
  return sortTableRows(
    rows,
    {column: index, direction: sort.direction},
    view.columns,
    (column, row) => sortValue(column, row.cells[column.index]),
    locale,
  ).map(r => r.data);
}

/** The charts drawn in each chart's table view cells, and the draws planned for its last markup. */
interface ViewCharts {
  slots: Map<string, NestedChartSlot>;
  draws: Map<string, NestedChartDraw>;
}
const viewCharts = new WeakMap<object, ViewCharts>();

/** A chart's table view charts, made on first use. */
function chartsOf(viz: Viz): ViewCharts {
  let charts = viewCharts.get(viz);
  if (!charts)
    viewCharts.set(viz, (charts = {slots: new Map(), draws: new Map()}));
  return charts;
}

/** What a cell draws with: the row's color and the table's ink and background. */
function cellColors(viz: Viz, column: TableColumn, row: TableRow) {
  const host = viz as unknown as VizInstance;
  return {
    color: tableRowColor(host, row.data, row.i, column) ?? backgroundInk(host),
    background: chartBackground(host),
  };
}

/** A chart cell's box, its draw planned for `drawViewCharts`. */
function chartCellHtml(
  viz: Viz,
  view: TableViewColumns,
  column: TableColumn,
  row: TableRow,
): string {
  const spec = column.chart;
  const Chart = spec && nestedChartClass(spec.type);
  const config =
    spec &&
    nestedChartConfig(spec, {d: row.data, i: row.i, rows: row.history, viz});
  if (!Chart || !config) return "";
  const color = tableRowColor(
    viz as unknown as VizInstance,
    row.data,
    row.i,
    column,
  );
  const width = column.width ?? VIEW_CHART_WIDTH;
  const height = view.rowHeight - 8;
  const key = `${row.key}-${column.index}`;
  const inherited = inheritedConfig(viz as unknown as VizInstance);
  chartsOf(viz).draws.set(key, {
    Chart,
    config,
    data: row.history,
    width,
    height,
    inherited: withNestedColor(inherited, config, nestedColorAccessor({color})),
    key: [
      Chart,
      column.source,
      color,
      inherited.theme,
      row.data,
      width,
      height,
      ...row.history,
    ],
  });
  return `<div class="${VIEW_CHART_CLASS}" data-chart="${escapeHtml(key)}" style="width:${width}px;height:${height}px;"></div>`;
}

/** One cell's inner markup: its text, or its mark as inline SVG with a bar's value after it. */
export function viewCellHtml(
  viz: Viz,
  view: TableViewColumns,
  column: TableColumn,
  data: DataPoint,
): string {
  const row = view.rows.get(data);
  if (!row) return "";
  const cell = row.cells[column.index];
  if (column.type === "text" || column.type === "number")
    return escapeHtml(cell.text);
  if (column.type === "chart") return chartCellHtml(viz, view, column, row);
  const {color, background} = cellColors(viz, column, row);
  const width = column.width ?? VIEW_MARK_WIDTH;
  const height = Math.max(8, view.rowHeight - 14);
  const inset = MARK_INSET;
  const box = {
    x: inset,
    y: inset,
    width: width - inset * 2,
    height: height - inset * 2,
  };
  const key = "view";
  const domain = view.domains[column.index] ?? [0, 1];
  if (column.type === "bar") {
    const barHeight = Math.min(16, height * 0.7);
    const bar = microSvg(
      barMarks(
        Number(cell.value),
        domain,
        {
          x: 0,
          y: (height - barHeight) / 2,
          width,
          height: barHeight,
        },
        color,
        key,
        {},
      ),
      width,
      height,
    );
    return `<div style="display:flex;align-items:center;gap:6px;">${bar}<span>${escapeHtml(cell.text)}</span></div>`;
  }
  const nodes =
    column.type === "sparkline"
      ? sparklineMarks(
          cell.points ?? [],
          box,
          column.sparkline,
          color,
          key,
          {},
          background,
        )
      : distributionMarks(
          cell.values ?? [],
          domain,
          box,
          column.distribution,
          color,
          key,
          {},
        );
  return microSvg(nodes, width, height);
}

/** The CSV of the table: each column's header and value (a mark's sort value), chart columns left out. */
export function viewCsvTable(
  view: TableViewColumns,
  data: DataPoint[],
): {header: string[]; rows: unknown[][]} {
  const columns = view.columns.filter(c => c.type !== "chart");
  return {
    header: columns.map(c => c.label),
    rows: data.map(d => {
      const row = view.rows.get(d);
      return columns.map(c =>
        row ? sortValue(c, row.cells[c.index]) : undefined,
      );
    }),
  };
}

/**
    Draws each chart cell in `host` its chart (kept by cell across draws)
    and tears down the charts of cells no longer in it.
*/
export function drawViewCharts(host: HTMLElement, viz: Viz): void {
  const charts = viewCharts.get(viz);
  if (!charts) return;
  const shown = new Set<string>();
  host.querySelectorAll<HTMLElement>(`.${VIEW_CHART_CLASS}`).forEach(el => {
    const key = el.dataset.chart;
    const draw = key ? charts.draws.get(key) : undefined;
    if (!key || !draw) return;
    shown.add(key);
    let slot = charts.slots.get(key);
    if (!slot) charts.slots.set(key, (slot = {}));
    drawNestedChart(slot, el, draw);
  });
  for (const [key, slot] of charts.slots)
    if (!shown.has(key)) {
      destroyNestedChart(slot);
      charts.slots.delete(key);
    }
}

/** Tears down every chart drawn in the chart's table view. */
export function destroyViewCharts(viz: Viz): void {
  const charts = viewCharts.get(viz);
  if (!charts) return;
  charts.slots.forEach(destroyNestedChart);
  viewCharts.delete(viz);
}
