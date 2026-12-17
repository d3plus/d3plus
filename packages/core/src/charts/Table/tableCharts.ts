/**
    A Table's chart cells: a nested chart per row of a chart column on the
    page, each drawn into an HTML overlay over its cell. The charts are kept
    between draws by cell, and torn down once their row leaves the page.

    @module
*/
import type {Scene} from "@d3plus/render";

import {
  destroyNestedChart,
  inheritedConfig,
  nestedChartClass,
  nestedChartConfig,
  withNestedColor,
} from "../nested/nestedChart.js";
import {nestedColorAccessor} from "../nested/nestedColor.js";
import type {NestedChartDraw, NestedChartSlot} from "../nested/nestedChart.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {TableLayout} from "./applyLayout.js";
import {tableRowColor} from "./rowColor.js";

/** The space between a chart cell's edges and its chart, in pixels. */
export const CHART_INSET = 4;

/** A chart cell's chart, ready to draw, and its box in the chart area. */
export interface TableChartCell {
  draw: NestedChartDraw;
  x: number;
  y: number;
}

/** The chart cells a Table keeps: their slots by cell key, and this draw's cells. */
export interface TableCharts {
  slots: Map<string, NestedChartSlot>;
  cells: Map<string, TableChartCell>;
}

/** What keeps a Table's chart cells. */
export interface ChartsHost {
  ctx: Record<string, unknown>;
}

/** The key of a chart cell: its row's key and column. */
export const chartCellKey = (row: string, column: number): string =>
  `table-chart-${row}-${column}`;

/** The chart's chart cells, kept on its `ctx` and made on first use. */
export function tableCharts(viz: ChartsHost): TableCharts {
  viz.ctx.tableCharts ??= {slots: new Map(), cells: new Map()};
  return viz.ctx.tableCharts as TableCharts;
}

/** The slot a chart cell's chart is kept in. */
export function tableChartSlot(viz: ChartsHost, key: string): NestedChartSlot {
  const {slots} = tableCharts(viz);
  let slot = slots.get(key);
  if (!slot) slots.set(key, (slot = {}));
  return slot;
}

/**
    Plans the page's chart cells: for each row and chart column, the chart's
    class, config (its object, or what its function returns for the row and
    the rows behind it in every period), size (its cell, less
    `CHART_INSET` on each side), and color (its row's, unless its config
    colors it). Tears down the charts of cells no longer on the page.
*/
export function planTableCharts(viz: VizInstance, layout: TableLayout): void {
  const charts = tableCharts(viz);
  charts.cells = new Map();
  const inherited = inheritedConfig(viz);
  for (const {column, x, width} of layout.columns) {
    const spec = column.chart;
    const Chart = spec && nestedChartClass(spec.type);
    if (!spec || !Chart) continue;
    for (const row of layout.rows) {
      const config = nestedChartConfig(spec, {
        d: row.data,
        i: row.i,
        rows: row.history,
        viz,
      });
      if (!config) continue;
      const color = tableRowColor(viz, row.data, row.i, column);
      const w = Math.max(0, width - CHART_INSET * 2);
      const h = Math.max(0, layout.rowHeight - CHART_INSET * 2);
      if (!w || !h) continue;
      charts.cells.set(chartCellKey(row.key, column.index), {
        x: x + CHART_INSET,
        y: row.y + CHART_INSET,
        draw: {
          Chart,
          config,
          data: row.history,
          width: w,
          height: h,
          inherited: withNestedColor(
            inherited,
            config,
            nestedColorAccessor({color}),
          ),
          key: [
            Chart,
            column.source,
            color,
            inherited.theme,
            inherited.renderer,
            inherited.locale,
            row.data,
            w,
            h,
            ...row.history,
          ],
        },
      });
    }
  }
  for (const [key, slot] of charts.slots)
    if (!charts.cells.has(key)) {
      destroyNestedChart(slot);
      charts.slots.delete(key);
    }
}

/** Tears down every chart cell's chart. */
export function destroyTableCharts(viz: ChartsHost): void {
  const charts = viz.ctx.tableCharts as TableCharts | undefined;
  if (!charts) return;
  charts.slots.forEach(destroyNestedChart);
  charts.slots.clear();
  charts.cells.clear();
}

/** Each drawn chart cell's scene and where it sits in the chart area. */
export function tableChartScenes(viz: ChartsHost): {
  scene: Scene;
  x: number;
  y: number;
}[] {
  const charts = viz.ctx.tableCharts as TableCharts | undefined;
  if (!charts) return [];
  const out: {scene: Scene; x: number; y: number}[] = [];
  for (const [key, cell] of charts.cells) {
    const chart = charts.slots.get(key)?.chart;
    if (chart && chart._sceneRenderer)
      out.push({scene: chart.toScene(), x: cell.x, y: cell.y});
  }
  return out;
}
