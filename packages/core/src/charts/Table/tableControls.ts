/**
    A Table's controls, drawn as HTML over its scene: a button over each
    sortable header (a click, Enter, or Space sorts by its column, and again
    the other way) and, when the rows run past the chart's height, the
    table view's pager.

    @module
*/
import type {HtmlOverlayNode} from "@d3plus/render";

import {escapeHtml} from "../drawSteps/controlButtonStyle.js";
import {pagerHtml} from "../drawSteps/tableViewMarkup.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {TableLayout} from "./applyLayout.js";
import {nextSort, resolveTableSort, tableState} from "./tableSort.js";

/** Sorts the table by column `column` (the other way when it already does), back on the first page. */
export function sortTable(viz: VizInstance, column: number): void {
  const layout = viz.ctx.table as TableLayout | undefined;
  const state = tableState(viz);
  const current =
    state.sort ??
    (layout ? layout.sort : undefined) ??
    resolveTableSort(viz.schema.tableSort, []);
  state.sort = nextSort(current, column);
  state.page = 0;
  viz.render?.();
}

/** Moves the table `step` pages on (or back). */
export function pageTable(viz: VizInstance, step: number): void {
  const state = tableState(viz);
  state.page = Math.max(0, state.page + step);
  viz.render?.();
}

/** The column a sort button event came from, if any. */
function eventColumn(e: Event): number | undefined {
  const button = (e.target as Element | null)?.closest?.(
    ".d3plus-table-sort",
  ) as HTMLElement | null;
  const column = Number(button?.dataset.column);
  return Number.isFinite(column) ? column : undefined;
}

/**
    The overlay over the header row: a transparent button over each sortable
    column's header, named "Sort by" the header, pressed while it sorts.
*/
export function headerOverlay(
  viz: VizInstance,
  layout: TableLayout,
): HtmlOverlayNode | undefined {
  const buttons = layout.columns
    .filter(({column}) => column.sortable)
    .map(({column, x, width}) => {
      const sorting = layout.sort?.column === column.index;
      const label = viz.schema.translate(
        "Sort by {0}",
        undefined,
        column.label || `${column.index + 1}`,
      );
      return `<button type="button" class="d3plus-table-sort" data-column="${column.index}" aria-label="${escapeHtml(label)}" aria-pressed="${sorting}" title="${escapeHtml(label)}" style="position:absolute;left:${x}px;top:0;width:${width}px;height:${layout.headerHeight}px;margin:0;padding:0;border:0;background:transparent;cursor:pointer;pointer-events:auto;"></button>`;
    });
  if (!buttons.length) return undefined;
  return {
    type: "htmlOverlay",
    key: "table-header-controls",
    x: 0,
    y: 0,
    width: layout.width,
    height: layout.headerHeight,
    className: "d3plus-table-header",
    style: {pointerEvents: "none"},
    html: buttons.join(""),
    events: {
      ".d3plus-table-sort": {
        click: (e: Event): void => {
          const column = eventColumn(e);
          if (column !== undefined) sortTable(viz, column);
        },
      },
    },
  };
}

/** The pager under the rows, when they run to more than one page. */
export function pagerOverlay(
  viz: VizInstance,
  layout: TableLayout,
): HtmlOverlayNode | undefined {
  if (layout.pagerY === undefined) return undefined;
  return {
    type: "htmlOverlay",
    key: "table-pager",
    x: 0,
    y: layout.pagerY,
    width: layout.width,
    height: layout.height - layout.pagerY,
    className: "d3plus-table-pager",
    html: pagerHtml(viz as unknown as Viz, {
      page: layout.page,
      totalPages: layout.pages,
      start: layout.start,
      end: layout.end,
      total: layout.total,
    }),
    events: {
      ".tableview-page-prev": {click: (): void => pageTable(viz, -1)},
      ".tableview-page-next": {click: (): void => pageTable(viz, 1)},
    },
  };
}
