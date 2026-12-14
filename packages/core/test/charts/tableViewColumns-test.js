import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Treemap} from "../../index.ts";
import {
  VIEW_CHART_CLASS,
  VIEW_CHART_ROW_HEIGHT,
  VIEW_ROW_HEIGHT,
  destroyViewCharts,
  drawViewCharts,
  readViewColumns,
  sortViewRows,
  viewCellHtml,
  viewColumnId,
  viewColumnsConfig,
  viewCsvTable,
  viewRowHeight,
} from "../../src/charts/drawSteps/tableViewColumns.ts";
import {csvLines, toCsv} from "../../src/charts/drawSteps/tableViewCsv.ts";
import {
  setTableViewDataSource,
  setTableViewSort,
  sortedTableViewRows,
  tableViewOverlayHtml,
} from "../../src/charts/drawSteps/tableViewMarkup.ts";

useJsdom();

const rows = [];
["A", "B", "C"].forEach((id, k) => {
  for (let year = 2020; year <= 2022; year++)
    for (let city = 0; city < 2; city++)
      rows.push({
        id,
        year,
        city,
        value: (k + 1) * 10 + (year - 2020) * (3 - k) + city,
      });
});

/** A chart that records what it was asked to draw. */
class FakeChart {
  constructor() {
    FakeChart.made.push(this);
    this.destroyed = false;
  }
  select(node) {
    this.node = node;
    return this;
  }
  config(config) {
    this.configured = config;
    return this;
  }
  data(data) {
    this.rows = data;
    return this;
  }
  render() {
    this.renders = (this.renders || 0) + 1;
    return this;
  }
  destroy() {
    this.destroyed = true;
    return this;
  }
}
FakeChart.made = [];

const columns = [
  {label: "Id", value: "id"},
  {label: "Value", value: "value", type: "bar"},
  {label: "Trend", value: "value", type: "sparkline"},
  {label: "Cities", value: "value", type: "distribution"},
  {label: "Chart", chart: {type: FakeChart}},
];

/** A Treemap with `tableViewColumns`, prepared for its table view. */
function prepared(config = {}) {
  const viz = new Treemap()
    .data(rows.map(d => ({...d})))
    .config({
      groupBy: "id",
      sum: "value",
      time: "year",
      timeline: false,
      tableViewColumns: columns,
      ...config,
    })
    .width(600)
    .height(400);
  viz._preDraw();
  return viz;
}

it("viewColumnId names a column for its header and sort", () => {
  assert.strictEqual(viewColumnId(3), "column-3");
});

it("viewColumnsConfig reads a non-empty list", () => {
  assert.strictEqual(
    viewColumnsConfig(prepared({tableViewColumns: []})),
    undefined,
  );
  assert.strictEqual(viewColumnsConfig(prepared()).length, 5);
});

it("viewRowHeight is taller with a chart column", () => {
  assert.strictEqual(viewRowHeight(undefined), VIEW_ROW_HEIGHT);
  assert.strictEqual(viewRowHeight(["id"]), VIEW_ROW_HEIGHT);
  assert.strictEqual(
    viewRowHeight([{chart: {type: "Pie"}}]),
    VIEW_CHART_ROW_HEIGHT,
  );
  assert.strictEqual(viewRowHeight([{type: "chart"}]), VIEW_CHART_ROW_HEIGHT);
});

it("readViewColumns reads each row's cells and the column extents", () => {
  const viz = prepared();
  const view = readViewColumns(viz, columns, viz._filteredData);
  assert.strictEqual(view.columns.length, 5);
  const a = view.rows.get(viz._filteredData.find(d => d.id === "A"));
  assert.strictEqual(a.cells[0].text, "A");
  assert.deepStrictEqual(
    a.cells[2].points.map(p => p.value),
    [21, 27, 33],
  );
  assert.deepStrictEqual(a.cells[3].values, [16, 17]);
  assert.ok(view.domains[1]);
  assert.strictEqual(view.rowHeight, VIEW_CHART_ROW_HEIGHT);
});

it("sortViewRows sorts by a column's id", () => {
  const viz = prepared();
  const data = viz._filteredData;
  const view = readViewColumns(viz, columns, data);
  const ids = sort => sortViewRows(view, data, sort, "en").map(d => d.id);
  assert.deepStrictEqual(ids({column: "column-2", direction: "desc"}), [
    "C",
    "B",
    "A",
  ]);
  assert.deepStrictEqual(ids({column: "column-0", direction: "desc"}), [
    "C",
    "B",
    "A",
  ]);
  assert.strictEqual(
    sortViewRows(view, data, {column: "x", direction: "asc"}, "en"),
    data,
  );
});

it("viewCellHtml writes text, inline SVG marks, and chart boxes", () => {
  const viz = prepared();
  const data = viz._filteredData;
  const view = readViewColumns(viz, columns, data);
  const [d] = data;
  const html = k => viewCellHtml(viz, view, view.columns[k], d);
  assert.strictEqual(html(0), d.id);
  assert.ok(html(1).includes("<svg") && html(1).includes("<span>"));
  assert.ok(html(2).includes("<polyline"));
  assert.ok(html(3).includes("<rect"));
  assert.ok(html(4).includes(`class="${VIEW_CHART_CLASS}"`));
  assert.strictEqual(viewCellHtml(viz, view, view.columns[0], {}), "");
});

it("viewCsvTable saves each column but a chart's", () => {
  const viz = prepared();
  const data = viz._filteredData;
  const view = readViewColumns(viz, columns, data);
  const table = viewCsvTable(view, data);
  assert.deepStrictEqual(table.header, ["Id", "Value", "Trend", "Cities"]);
  assert.strictEqual(table.rows.length, 3);
  assert.strictEqual(table.rows[0].length, 4);
});

it("csvLines and toCsv quote fields as needed", () => {
  assert.strictEqual(csvLines(["a", "b"], [[1, "x,y"]]), 'a,b\r\n1,"x,y"');
  assert.strictEqual(toCsv(["a"], [{a: 'say "hi"'}]), 'a\r\n"say ""hi"""');
});

it("sortedTableViewRows uses the view's columns, but not for raw rows", () => {
  const viz = prepared();
  setTableViewSort(viz, {column: "column-1", direction: "desc"});
  const {rows: sorted, columns: ids, view} = sortedTableViewRows(viz);
  assert.ok(view);
  assert.deepStrictEqual(ids, [
    "column-0",
    "column-1",
    "column-2",
    "column-3",
    "column-4",
  ]);
  assert.strictEqual(sorted[0].id, "C");
  setTableViewDataSource(viz, "raw");
  assert.strictEqual(sortedTableViewRows(viz).view, undefined);
});

it("tableViewOverlayHtml draws the view's headers and cells", () => {
  const viz = prepared({
    tableViewColumns: [
      ...columns.slice(0, 4),
      {label: "Fixed", value: "id", sort: false},
    ],
  });
  const html = tableViewOverlayHtml(viz);
  assert.ok(html.includes('data-column="column-1"'));
  assert.ok(html.includes(">Value<"));
  assert.ok(!html.includes('data-column="column-4"'));
  assert.ok(html.includes("<polyline"));
  assert.ok(html.includes(`height:${VIEW_ROW_HEIGHT}px`));
});

it("drawViewCharts draws each chart cell, keeps it, and tears down the rest", () => {
  FakeChart.made = [];
  const viz = prepared();
  const host = document.createElement("div");
  host.innerHTML = tableViewOverlayHtml(viz);
  drawViewCharts(host, viz);
  assert.strictEqual(FakeChart.made.length, 3);
  const [first] = FakeChart.made;
  assert.strictEqual(first.rows.length, 6);
  assert.strictEqual(first.configured.tooltip, false);
  assert.strictEqual(
    typeof first.configured.color,
    "function",
    "the row's color",
  );
  assert.match(first.configured.color({}), /^#|^rgb/);
  drawViewCharts(host, viz);
  assert.strictEqual(FakeChart.made.length, 3);
  assert.strictEqual(first.renders, 1);
  host.querySelectorAll(`.${VIEW_CHART_CLASS}`)[0].remove();
  drawViewCharts(host, viz);
  assert.strictEqual(FakeChart.made.filter(c => c.destroyed).length, 1);
  destroyViewCharts(viz);
  assert.ok(FakeChart.made.every(c => c.destroyed));
  drawViewCharts(host, viz);
  destroyViewCharts(viz);
});
