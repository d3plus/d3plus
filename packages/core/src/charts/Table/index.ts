/**
    Table — one row per drawn row (a group, at the drawn `groupBy` depth),
    with columns of text, numbers, bars, sparklines, distributions, or whole
    charts, drawn in the scene graph like any other chart's marks.

    Implementation files in this folder:
      - `columns.ts` — `columns` read: types, headers, values, formats.
      - `tableLayout.ts` — pure layout: column widths and pages.
      - `tableSort.ts` — the sort and page, and the rows in order.
      - `applyLayout.ts` — chart-specific `TransformStage`.
      - `cellNodes.ts` — each column type's cell nodes.
      - `emit.ts` — the header, rows, and rules.
      - `tableControls.ts` — the sort buttons and pager.
      - `tableCharts.ts` — chart cells' nested charts.
*/
import type {DataPoint} from "@d3plus/data";
import type {Scene} from "@d3plus/render";

import {withRootClasses} from "../../utils/className.js";
import {
  composeDashboardScene,
  sceneMarkup,
} from "../Dashboard/dashboardScene.js";
import {registerChart} from "../definition/chartRegistry.js";
import type {DataDrivenChartDefinition} from "../definition/ChartDefinition.js";
import {makeChart} from "../definition/makeChart.js";
import {withTargetLegend} from "../features/legendExport.js";
import {rowLegend} from "../features/sharedFields.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {applyTableLayout} from "./applyLayout.js";
import type {TableLayout} from "./applyLayout.js";
import {tableEmit} from "./emit.js";
import {destroyTableCharts, tableChartScenes} from "./tableCharts.js";
import {tableState} from "./tableSort.js";

/**
    The tooltip's rows: each text, number, and bar column's header and value,
    after the first column (the row's name, in the title).
*/
export function tableTooltipRows(
  viz: VizInstance,
  d: DataPoint,
): [string, string][] {
  const layout = viz.ctx.table as TableLayout | undefined;
  const row = layout?.rows.find(r => r.data === d);
  if (!layout || !row) return [];
  return layout.columns
    .filter(
      ({column}) =>
        column.index > 0 &&
        (column.type === "text" ||
          column.type === "number" ||
          column.type === "bar"),
    )
    .map(({column}) => [column.label, row.cells[column.index].text]);
}

export const tableDef: DataDrivenChartDefinition = {
  name: "Table",

  layoutStage: applyTableLayout,
  emit: tableEmit,

  ctx: {},

  fields: [
    /**
        The table's columns, in order. Each is an object with `value` (a
        data key or an accessor `(d, i)`), a `label` for its header, and a
        `type`: `"text"`, `"number"` (right-aligned and abbreviated), `"bar"`
        (a bar from zero with its value, along the column's extent or its
        `domain`), `"sparkline"` (the row's history: `value` read from each
        raw row behind it, one point per `x`, the chart's `time` by default,
        drawn as a `sparkline` of `"line"`, `"area"`, or `"bar"`),
        `"distribution"` (the row's raw values in the period, as a
        `distribution` of `"box"` or `"strip"`), or `"chart"` (any d3plus
        chart, `chart: {type, config}`, drawn from the rows behind the row
        in every period, in the row's color unless its config sets one;
        `config` may be a function `({d, i, rows, viz})`). A
        column also takes `format` (`(value, d, i) => text`), `align`,
        `width` in pixels, `color` for its marks (the row's color by
        default), and `sort` (`false`, or a comparator of two rows). A data
        key alone stands for a text or number column. Without columns, the
        table shows the rows' labels and each numeric field.
        @type {Array}
    */
    {key: "columns", default: []},
    /**
        The height of each row, in pixels. Defaults to `32`, or `60` with a
        chart column. Rows past the chart's height go on further pages.
        @type {number}
    */
    {key: "rowHeight"},
    /**
        The sort the table starts in: `{column, direction}`, where `column`
        is a column's index, header, or data key, and `direction` is
        `"asc"` (the default) or `"desc"`. Clicking a header sorts by its
        column, and clicking it again reverses the sort. Unset, rows keep
        the chart's order.
        @type {{column, direction}}
    */
    {
      key: "tableSort",
      onSet: (viz: VizInstance) => {
        const state = tableState(viz);
        state.sort = undefined;
        state.page = 0;
      },
    },
    {
      key: "tooltipConfig",
      merge: true,
      factory: (viz: VizInstance) => ({
        tbody: (d: DataPoint) => tableTooltipRows(viz, d),
      }),
    },
    {key: "legend", coerce: "const", factory: rowLegend},
    /** Zooming and panning don't help read a table, so they're off by default. */
    {key: "zoom", default: false},
  ],
};

const TableChart = makeChart(tableDef);

/**
    Draws a table of the chart's rows, one row per group at the drawn
    `groupBy` depth, with `columns` of text, numbers, bars, sparklines,
    distributions, or whole charts (a nested chart per cell). Clicking a
    column's header sorts the rows by it, and clicking it again reverses
    the sort; rows past the chart's height page, with the table view's
    pager. Rows hover, show tooltips, link, and fill the legend as marks in
    any other chart do.
*/
export default class Table extends TableChart {
  static readonly _displayName: string = "Table";

  /**
      Invoked when creating a new class instance, and sets any default parameters.
      @private
  */
  constructor() {
    super();
    this._constructed(new.target, Table);
  }

  /** @private Saved from `toSVGString()` while chart cells draw outside the table's own surface. */
  get _vectorSave(): boolean {
    return tableChartScenes(this as unknown as VizInstance).length > 0;
  }

  /**
      The table as one scene: its own with each chart cell's chart placed in
      its cell.
      @private
  */
  _compositeScene(): Scene {
    const shift = this._chartTransform ?? {x: 0, y: 0};
    return composeDashboardScene(
      this.toScene(),
      tableChartScenes(this as unknown as VizInstance).map(part => ({
        scene: part.scene,
        x: part.x + (shift.x ?? 0),
        y: part.y + (shift.y ?? 0),
      })),
    );
  }

  /**
      Serializes the table to an SVG string, as its download button saves
      it, with each chart cell's chart drawn in its cell. Returns `""`
      before the table has rendered.
  */
  toSVGString(): string {
    if (!this._sceneRenderer) return "";
    if (!tableChartScenes(this as unknown as VizInstance).length)
      return super.toSVGString();
    return withRootClasses(
      sceneMarkup(
        withTargetLegend(
          this as unknown as VizInstance,
          this._compositeScene(),
        ),
      ),
      this.schema.className,
    );
  }

  /**
      Tears the table down, and every chart cell's chart.
  */
  destroy(): this {
    destroyTableCharts(this as unknown as VizInstance);
    return super.destroy();
  }
}

registerChart("Table", Table);
