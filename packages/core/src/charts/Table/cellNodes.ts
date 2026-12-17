/**
    The scene nodes of a Table's cells, one function per column type: text
    and numbers as a line of text cut to fit, a bar with its value, a
    sparkline, a distribution, and a chart cell's HTML overlay.

    @module
*/
import type {HtmlOverlayNode, SceneNode, TextNode} from "@d3plus/render";
import {textWidth} from "@d3plus/dom";

import {fitText} from "../Gauge/emitDial.js";
import {
  barMarks,
  distributionMarks,
  sparklineMarks,
} from "../nested/microCharts.js";
import {drawNestedChart, NESTED_CHART_CLASS} from "../nested/nestedChart.js";
import type {TableColumn, TableAlign} from "./columns.js";
import type {
  TableCell,
  TableColumnBox,
  TableLayout,
  TableRow,
} from "./applyLayout.js";
import {chartCellKey, tableChartSlot} from "./tableCharts.js";
import type {ChartsHost, TableCharts} from "./tableCharts.js";
import {CELL_PADDING} from "./tableLayout.js";

/** What every cell of a table is drawn with. */
export interface CellStyle {
  family: string;
  size: number;
  /** The text color. */
  ink: string;
  /** The background, which ringed dots stand out from. */
  background: string;
}

/** The gap between a bar and its value, in pixels. */
const BAR_GAP = 6;

/**
    A line of text in a cell, at its alignment and centered on `y`, cut
    short with an ellipsis to fit `width`.
*/
export function cellText(
  key: string,
  text: string,
  box: {x: number; width: number},
  y: number,
  align: TableAlign,
  style: CellStyle,
  weight = 400,
): TextNode | undefined {
  const inner = Math.max(0, box.width - CELL_PADDING * 2);
  if (!text || !inner) return undefined;
  const fit = fitText(
    text,
    style.family,
    style.size,
    inner,
    style.size,
    weight,
  );
  const x =
    align === "right"
      ? box.x + box.width - CELL_PADDING
      : align === "center"
        ? box.x + box.width / 2
        : box.x + CELL_PADDING;
  return {
    type: "text",
    key,
    interactive: false,
    x: 0,
    y: 0,
    transform: {x, y},
    lines: [{text: fit.text, x: 0, y: 0, width: fit.width}],
    font: {
      family: style.family,
      size: fit.size,
      weight,
      anchor:
        align === "right" ? "end" : align === "center" ? "middle" : "start",
      baseline: "middle",
    },
    paint: {fill: style.ink},
  };
}

/** The widest value text of a bar column, for the room its labels take. */
export function barLabelWidth(
  column: TableColumn,
  rows: TableRow[],
  style: CellStyle,
): number {
  let widest = 0;
  for (const row of rows) {
    const text = row.cells[column.index].text;
    if (text)
      widest = Math.max(
        widest,
        textWidth(text, {"font-family": style.family, "font-size": style.size}),
      );
  }
  return widest;
}

/** What a cell's mark nodes need: its row, place, and color. */
export interface CellContext {
  row: TableRow;
  cell: TableCell;
  box: TableColumnBox;
  layout: TableLayout;
  color: string;
  style: CellStyle;
  key: string;
}

/** A bar cell: the bar from zero, with its value after it. */
export function barCell(c: CellContext, labelWidth: number): SceneNode[] {
  const {row, cell, box, layout, style, key} = c;
  const mid = row.y + layout.rowHeight / 2;
  const height = Math.min(16, layout.rowHeight * 0.5);
  const room = labelWidth ? labelWidth + BAR_GAP : 0;
  const width = Math.max(0, box.width - CELL_PADDING * 2 - room);
  const domain = layout.domains[box.column.index] ?? [0, 1];
  const nodes: SceneNode[] = barMarks(
    Number(cell.value),
    domain,
    {x: box.x + CELL_PADDING, y: mid - height / 2, width, height},
    c.color,
    key,
    {datum: row.data, index: row.i},
  );
  const label = cellText(
    `${key}-label`,
    cell.text,
    {
      x: box.x + box.width - room - CELL_PADDING,
      width: room + CELL_PADDING * 2,
    },
    mid,
    "right",
    style,
  );
  if (label) nodes.push({...label, datum: row.data, index: row.i});
  return nodes;
}

/** A sparkline cell. */
export function sparklineCell(c: CellContext): SceneNode[] {
  const {row, cell, box, layout, style, key} = c;
  const pad = Math.min(6, layout.rowHeight * 0.2);
  return sparklineMarks(
    cell.points ?? [],
    {
      x: box.x + CELL_PADDING,
      y: row.y + pad,
      width: Math.max(0, box.width - CELL_PADDING * 2),
      height: Math.max(0, layout.rowHeight - pad * 2),
    },
    box.column.sparkline,
    c.color,
    key,
    {datum: row.data, index: row.i},
    style.background,
  );
}

/** A distribution cell, along its column's extent. */
export function distributionCell(c: CellContext): SceneNode[] {
  const {row, cell, box, layout, key} = c;
  const pad = Math.min(8, layout.rowHeight * 0.25);
  return distributionMarks(
    cell.values ?? [],
    layout.domains[box.column.index] ?? [0, 1],
    {
      x: box.x + CELL_PADDING,
      y: row.y + pad,
      width: Math.max(0, box.width - CELL_PADDING * 2),
      height: Math.max(0, layout.rowHeight - pad * 2),
    },
    box.column.distribution,
    c.color,
    key,
    {datum: row.data, index: row.i},
  );
}

/**
    A chart cell: an HTML overlay over the cell that draws its chart (kept
    in the cell's slot) on every paint, letting the pointer through to the
    row beneath.
*/
export function chartCell(
  viz: ChartsHost,
  row: TableRow,
  column: number,
): HtmlOverlayNode | undefined {
  const key = chartCellKey(row.key, column);
  const cell = (viz.ctx.tableCharts as TableCharts | undefined)?.cells.get(key);
  if (!cell) return undefined;
  const {draw} = cell;
  return {
    type: "htmlOverlay",
    key,
    x: cell.x,
    y: cell.y,
    width: draw.width,
    height: draw.height,
    html: "",
    className: `d3plus-table-chart ${NESTED_CHART_CLASS}-cell`,
    style: {pointerEvents: "none"},
    onUpdate: el => {
      drawNestedChart(tableChartSlot(viz, key), el, draw);
    },
  };
}
