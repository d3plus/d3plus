/**
    `tableEmit` — a Table's scene: the header row (each column's header,
    with a chevron on the one it sorts by), then each row of the page: a
    rect that takes the row's hover, tooltip, click, and focus, its cells,
    and a rule under it. The sort buttons and pager are HTML overlays (see
    `tableControls.ts`).

    @module
*/
import type {SceneNode} from "@d3plus/render";

import type {ChartEmit} from "../definition/ChartDefinition.js";
import {paintFromShapeConfig, shapeConfigFor} from "../features/emitHelpers.js";
import {backgroundInk, chartBackground} from "../viz/backgroundInk.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {themeLight} from "../../utils/theme.js";
import type {TableLayout, TableRow} from "./applyLayout.js";
import {SORT_ICON} from "./applyLayout.js";
import {
  barCell,
  barLabelWidth,
  cellText,
  chartCell,
  distributionCell,
  sparklineCell,
} from "./cellNodes.js";
import type {CellStyle} from "./cellNodes.js";
import {headerOverlay, pagerOverlay} from "./tableControls.js";
import {CELL_PADDING} from "./tableLayout.js";

/** The chevron of the sorted column's header, pointing up (ascending) or down. */
function sortChevron(
  x: number,
  y: number,
  direction: "asc" | "desc",
  color: string,
): SceneNode {
  const d = direction === "asc" ? "M-3.5,2L0,-2L3.5,2" : "M-3.5,-2L0,2L3.5,-2";
  return {
    type: "path",
    key: "table-sort-chevron",
    d,
    transform: {x, y},
    interactive: false,
    paint: {fill: "none", stroke: color, strokeWidth: 1.5},
  };
}

/** The header row's fill, rule, labels, and sort chevron. */
function headerNodes(
  layout: TableLayout,
  style: CellStyle,
  colors: {header: string; border: string},
): SceneNode[] {
  const nodes: SceneNode[] = [
    {
      type: "rect",
      key: "table-header",
      x: 0,
      y: 0,
      width: layout.width,
      height: layout.headerHeight,
      interactive: false,
      paint: {fill: colors.header},
    },
    {
      type: "line",
      key: "table-header-rule",
      points: [
        [0, layout.headerHeight],
        [layout.width, layout.headerHeight],
      ],
      interactive: false,
      paint: {stroke: colors.border, strokeWidth: 2},
    },
  ];
  const mid = layout.headerHeight / 2;
  for (const box of layout.columns) {
    const {column} = box;
    const sorted = layout.sort?.column === column.index;
    const room = column.sortable ? SORT_ICON : 0;
    const right = column.align === "right";
    const label = cellText(
      `table-head-${column.index}`,
      column.label,
      {x: right ? box.x + room : box.x, width: box.width - room},
      mid,
      column.align,
      style,
      600,
    );
    if (label) nodes.push(label);
    if (sorted && layout.sort) {
      const width = label?.lines[0].width ?? 0;
      const x = right
        ? box.x + box.width - CELL_PADDING - width - SORT_ICON / 2
        : column.align === "center"
          ? box.x + box.width / 2 + width / 2 + SORT_ICON / 2
          : box.x + CELL_PADDING + width + SORT_ICON / 2;
      nodes.push(sortChevron(x, mid, layout.sort.direction, style.ink));
    }
  }
  return nodes;
}

/** A row's accessible name: each column's header and text. */
function rowLabel(layout: TableLayout, row: TableRow): string {
  return layout.columns
    .map(({column}) => {
      const text = row.cells[column.index].text;
      if (!text) return "";
      return column.label ? `${column.label}: ${text}` : text;
    })
    .filter(Boolean)
    .join(", ");
}

/** A row's nodes: its hit rect, cells, and the rule under it. */
function rowNodes(
  viz: VizInstance,
  layout: TableLayout,
  row: TableRow,
  style: CellStyle,
  rule: string,
  barLabels: number[],
): SceneNode[] {
  const {data: d, i} = row;
  const key = `table-row-${row.key}`;
  const paint = paintFromShapeConfig(shapeConfigFor(viz, "Rect"), d, i);
  const rowColor =
    paint.fill && !paint.fill.startsWith("pattern:") ? paint.fill : style.ink;
  const nodes: SceneNode[] = [
    {
      type: "rect",
      key,
      x: 0,
      y: row.y,
      width: layout.width,
      height: layout.rowHeight,
      shapeType: "Rect",
      datum: d,
      index: i,
      aria: {label: rowLabel(layout, row)},
      paint: {fill: "transparent"},
    },
  ];
  const mid = row.y + layout.rowHeight / 2;
  for (const box of layout.columns) {
    const {column} = box;
    const cell = row.cells[column.index];
    const cellKey = `${key}-${column.index}`;
    const color = (column.color?.(d, i) as string | undefined) ?? rowColor;
    const context = {row, cell, box, layout, color, style, key: cellKey};
    if (column.type === "bar")
      nodes.push(...barCell(context, barLabels[column.index]));
    else if (column.type === "sparkline") nodes.push(...sparklineCell(context));
    else if (column.type === "distribution")
      nodes.push(...distributionCell(context));
    else if (column.type === "chart") {
      const overlay = chartCell(viz, row, column.index);
      if (overlay) nodes.push(overlay);
    } else {
      const text = cellText(cellKey, cell.text, box, mid, column.align, style);
      if (text) nodes.push({...text, datum: d, index: i});
    }
  }
  nodes.push({
    type: "line",
    key: `${key}-rule`,
    points: [
      [0, row.y + layout.rowHeight],
      [layout.width, row.y + layout.rowHeight],
    ],
    interactive: false,
    paint: {stroke: rule, strokeWidth: 1},
  });
  return nodes;
}

export const tableEmit: ChartEmit = ({viz}) => {
  const layout = viz.ctx.table as TableLayout | undefined;
  if (!layout || !layout.columns.length) return [];
  const tokens = (viz._theme ?? themeLight).table;
  const style: CellStyle = {
    family: layout.family,
    size: layout.fontSize,
    ink: backgroundInk(viz),
    background: chartBackground(viz),
  };
  const barLabels = layout.columns.map(({column}) =>
    column.type === "bar" ? barLabelWidth(column, layout.rows, style) : 0,
  );
  const header = headerOverlay(viz, layout);
  const pager = pagerOverlay(viz, layout);
  return [
    ...headerNodes(layout, style, tokens),
    ...layout.rows.flatMap(row =>
      rowNodes(viz, layout, row, style, tokens.rule, barLabels),
    ),
    ...(header ? [header] : []),
    ...(pager ? [pager] : []),
  ];
};
