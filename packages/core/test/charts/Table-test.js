import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {BarChart, Table} from "../../index.ts";
import {runStages} from "../../src/charts/pipeline/stages.ts";
import {
  CHART_ROW_HEIGHT,
  HEADER_HEIGHT,
  ROW_HEIGHT,
  applyTableLayout,
  columnHost,
  readTableRows,
} from "../../src/charts/Table/applyLayout.ts";
import {
  barCell,
  barLabelWidth,
  cellText,
  chartCell,
  distributionCell,
  sparklineCell,
} from "../../src/charts/Table/cellNodes.ts";
import {tableColumns} from "../../src/charts/Table/columns.ts";
import {tableEmit} from "../../src/charts/Table/emit.ts";
import {tableDef, tableTooltipRows} from "../../src/charts/Table/index.ts";
import {
  CHART_INSET,
  chartCellKey,
  planTableCharts,
  tableCharts,
} from "../../src/charts/Table/tableCharts.ts";
import {
  headerOverlay,
  pageTable,
  pagerOverlay,
  sortTable,
} from "../../src/charts/Table/tableControls.ts";
import {tableState} from "../../src/charts/Table/tableSort.ts";
import {tableRowColor} from "../../src/charts/Table/rowColor.ts";
import {
  rowsBehind,
  rowsBehindLookup,
} from "../../src/charts/nested/rowsBehind.ts";

useJsdom();

const rows = [];
["A", "B", "C"].forEach((id, k) => {
  for (let year = 2020; year <= 2022; year++)
    for (let city = 0; city < 3; city++)
      rows.push({id, year, city, value: (k + 1) * 10 + year - 2020 + city});
});

/** A Table laid out with no margins, ready to read. */
function draw(config = {}, data = rows, size = [600, 400]) {
  const viz = new Table()
    .data(data.map(d => ({...d})))
    .config({groupBy: "id", ...config})
    .width(size[0])
    .height(size[1]);
  viz._preDraw();
  viz._margin = {top: 0, right: 0, bottom: 0, left: 0};
  viz._padding = {top: 0, right: 0, bottom: 0, left: 0};
  const {shapeData} = runStages({viz}, [applyTableLayout]);
  return {viz, rows: shapeData, layout: viz.ctx.table};
}

const typed = [
  {label: "Name", value: "id"},
  {label: "Value", value: "value", type: "bar"},
  {label: "Trend", value: "value", type: "sparkline"},
  {label: "Cities", value: "value", type: "distribution"},
];

it("Table: a chart with a name, default columns, and no zoom", () => {
  assert.strictEqual(tableDef.name, "Table");
  const viz = new Table();
  assert.strictEqual(viz.zoom(), false);
  assert.deepStrictEqual(viz.columns(), []);
});

it("Table: default columns are the labels and numeric fields", () => {
  const {layout} = draw({time: "year", timeline: false});
  assert.deepStrictEqual(
    layout.columns.map(c => c.column.label),
    ["id", "city", "value"],
  );
  assert.strictEqual(layout.rows.length, 3);
  assert.strictEqual(layout.rowHeight, ROW_HEIGHT);
  assert.strictEqual(layout.rows[0].y, HEADER_HEIGHT);
});

it("Table: cells read the row, its history, and its period", () => {
  const {layout} = draw({columns: typed, time: "year", timeline: false});
  const [a] = layout.rows;
  assert.strictEqual(a.cells[0].text, "A");
  assert.strictEqual(a.cells[1].value, 3 * (10 + 2) + 3);
  assert.deepStrictEqual(
    a.cells[2].points.map(p => p.value),
    [33, 36, 39],
  );
  assert.deepStrictEqual(a.cells[3].values, [12, 13, 14]);
  assert.strictEqual(a.history.length, 9);
  assert.deepStrictEqual(layout.domains[1], [39, 99]);
});

it("Table: tableSort orders the rows, and a sort click wins over it", () => {
  const {viz, layout} = draw({
    columns: typed,
    tableSort: {column: "Value", direction: "desc"},
  });
  assert.deepStrictEqual(
    layout.rows.map(r => r.cells[0].text),
    ["C", "B", "A"],
  );
  tableState(viz).sort = {column: 0, direction: "asc"};
  viz._preDraw();
  runStages({viz}, [applyTableLayout]);
  assert.deepStrictEqual(
    viz.ctx.table.rows.map(r => r.cells[0].text),
    ["A", "B", "C"],
  );
  viz.tableSort({column: 1});
  assert.strictEqual(tableState(viz).sort, undefined);
});

it("Table: rows past the height page, with a pager", () => {
  const data = Array.from({length: 30}, (_, i) => ({id: `r${i}`, value: i}));
  const {viz, layout} = draw({}, data, [400, 200]);
  assert.strictEqual(layout.pages > 1, true);
  assert.strictEqual(layout.rows.length, layout.end - layout.start);
  assert.strictEqual(layout.pagerY, 200 - 34);
  tableState(viz).page = 99;
  viz._preDraw();
  runStages({viz}, [applyTableLayout]);
  assert.strictEqual(viz.ctx.table.page, viz.ctx.table.pages - 1);
  assert.strictEqual(tableState(viz).page, viz.ctx.table.page);
});

it("Table: rowHeight sets the rows, taller with a chart column", () => {
  assert.strictEqual(draw({rowHeight: 50}).layout.rowHeight, 50);
  const chart = [{label: "C", chart: {type: "BarChart"}}];
  assert.strictEqual(draw({columns: chart}).layout.rowHeight, CHART_ROW_HEIGHT);
});

it("Table: emit draws the header, each row's hit rect, cells, and rule", () => {
  const {viz, rows: shapeData} = draw({
    columns: typed,
    tableSort: {column: 1},
  });
  const nodes = tableEmit({viz, shapeData});
  const hits = nodes.filter(n => n.shapeType === "Rect");
  assert.strictEqual(hits.length, 3);
  assert.strictEqual(hits[0].aria.label.startsWith("Name: A"), true);
  assert.ok(nodes.some(n => n.key === "table-header"));
  assert.ok(nodes.some(n => n.key === "table-sort-chevron"));
  assert.ok(nodes.some(n => n.key === "table-header-controls"));
  assert.ok(!nodes.some(n => n.key === "table-pager"));
  assert.ok(nodes.some(n => n.key.endsWith("-1-bar")));
  assert.ok(nodes.some(n => n.key.endsWith("-2-line")));
  assert.ok(nodes.some(n => n.key.endsWith("-3-box")));
  assert.strictEqual(nodes.filter(n => n.key.endsWith("-rule")).length, 4);
  assert.deepStrictEqual(tableEmit({viz: {ctx: {}}, shapeData: []}), []);
});

it("Table: the tooltip lists the text, number, and bar columns", () => {
  const {viz, layout} = draw({columns: typed});
  assert.deepStrictEqual(tableTooltipRows(viz, layout.rows[0].data), [
    ["Value", layout.rows[0].cells[1].text],
  ]);
  assert.deepStrictEqual(tableTooltipRows(viz, {}), []);
});

it("Table: columnHost reads the label, its header, and time", () => {
  const {viz} = draw({groupBy: ["id"], time: "year", timeline: false});
  const host = columnHost(viz);
  assert.strictEqual(host.labelHeader, "id");
  assert.strictEqual(host.label({id: "Q"}, 0), "Q");
  assert.strictEqual(host.time({year: 1}, 0), 1);
});

it("Table: readTableRows reads given rows", () => {
  const {viz} = draw();
  const columns = tableColumns(["id"], columnHost(viz), rows[0], []);
  const read = readTableRows(viz, columns, [{id: "A"}, {id: "A"}]);
  assert.deepStrictEqual(
    read.map(r => r.key),
    ["A", "A-1"],
  );
});

it("Table: cell nodes for text, bars, sparklines, and distributions", () => {
  const {viz, layout} = draw({columns: typed});
  const style = {
    family: "sans-serif",
    size: 12,
    ink: "#000",
    background: "#fff",
  };
  const text = cellText("t", "Hello", {x: 0, width: 200}, 10, "right", style);
  assert.strictEqual(text.transform.x, 200 - 8);
  assert.strictEqual(text.font.anchor, "end");
  assert.strictEqual(
    cellText("t", "", {x: 0, width: 20}, 0, "left", style),
    undefined,
  );
  const row = layout.rows[0];
  const context = box => ({
    row,
    cell: row.cells[box.column.index],
    box,
    layout,
    color: "red",
    style,
    key: "k",
  });
  const width = barLabelWidth(layout.columns[1].column, layout.rows, style);
  assert.ok(width > 0);
  const bar = barCell(context(layout.columns[1]), width);
  assert.deepStrictEqual(
    bar.map(n => n.type),
    ["rect", "text"],
  );
  assert.strictEqual(bar[0].datum, row.data);
  assert.ok(
    sparklineCell(context(layout.columns[2])).some(n => n.type === "line"),
  );
  assert.ok(
    distributionCell(context(layout.columns[3])).some(n => n.type === "rect"),
  );
  assert.strictEqual(chartCell(viz, row, 0), undefined);
});

it("tableRowColor reads a column's color, else the row's fill", () => {
  const {viz, layout} = draw();
  const [row] = layout.rows;
  const fill = tableRowColor(viz, row.data, row.i);
  assert.match(fill, /^#|^rgb/);
  assert.strictEqual(
    tableRowColor(viz, row.data, row.i, {color: () => "red"}),
    "red",
  );
  assert.strictEqual(
    tableRowColor(viz, row.data, row.i, {color: () => undefined}),
    fill,
  );
});

it("Table: chart cells plan a chart per row on the page", () => {
  const columns = [
    {label: "Name", value: "id"},
    {
      label: "Chart",
      chart: {
        type: BarChart,
        config: ({d, rows, viz}) =>
          d.id === "B"
            ? false
            : {x: "year", y: "value", count: rows.length, host: viz},
      },
    },
    {label: "Own", chart: {type: BarChart, config: {color: "kind"}}},
    {label: "Fixed", color: "#123456", chart: {type: BarChart}},
  ];
  const {viz, layout} = draw({columns});
  const charts = tableCharts(viz);
  assert.strictEqual(charts.cells.size, 2 + 3 + 3);
  const key = chartCellKey(layout.rows[0].key, 1);
  const cell = charts.cells.get(key);
  assert.strictEqual(cell.draw.Chart, BarChart);
  assert.strictEqual(cell.draw.config.count, 9);
  assert.strictEqual(cell.draw.config.host, viz);
  // Each chart draws in its row's color, unless its config or column sets one.
  const rowColor = tableRowColor(viz, layout.rows[0].data, layout.rows[0].i);
  assert.ok(rowColor);
  assert.strictEqual(cell.draw.inherited.color({}), rowColor);
  const own = charts.cells.get(chartCellKey(layout.rows[0].key, 2));
  assert.strictEqual(own.draw.inherited.color, undefined);
  const fixed = charts.cells.get(chartCellKey(layout.rows[0].key, 3));
  assert.strictEqual(fixed.draw.inherited.color({}), "#123456");
  assert.strictEqual(cell.x, layout.columns[1].x + CHART_INSET);
  assert.strictEqual(cell.draw.height, layout.rowHeight - CHART_INSET * 2);
  const overlay = chartCell(viz, layout.rows[0], 1);
  assert.strictEqual(overlay.type, "htmlOverlay");
  assert.strictEqual(overlay.style.pointerEvents, "none");
  let destroyed = 0;
  charts.slots.set("gone", {chart: {destroy: () => destroyed++}});
  planTableCharts(viz, layout);
  assert.strictEqual(destroyed, 1);
  assert.ok(!charts.slots.has("gone"));
});

it("Table: header buttons and the pager", () => {
  const data = Array.from({length: 30}, (_, i) => ({id: `r${i}`, value: i}));
  const {viz, layout} = draw(
    {
      columns: [
        {value: "id", label: "Id"},
        {value: "value", sort: false},
      ],
    },
    data,
    [400, 200],
  );
  const header = headerOverlay(viz, layout);
  assert.strictEqual((header.html.match(/<button/g) || []).length, 1);
  assert.ok(header.html.includes('aria-label="Sort by Id"'));
  const pager = pagerOverlay(viz, layout);
  assert.ok(pager.html.includes("tableview-page-next"));
  assert.ok(pager.html.includes("1–"));
  const fitting = draw({columns: [{value: "id", sort: false}]});
  assert.strictEqual(headerOverlay(fitting.viz, fitting.layout), undefined);
  assert.strictEqual(pagerOverlay(fitting.viz, fitting.layout), undefined);
});

it("Table: sortTable and pageTable change the state and redraw", () => {
  const {viz} = draw({columns: typed});
  let renders = 0;
  viz.render = () => renders++;
  sortTable(viz, 1);
  assert.deepStrictEqual(tableState(viz).sort, {column: 1, direction: "asc"});
  sortTable(viz, 1);
  assert.deepStrictEqual(tableState(viz).sort, {column: 1, direction: "desc"});
  pageTable(viz, 2);
  assert.strictEqual(tableState(viz).page, 2);
  pageTable(viz, -5);
  assert.strictEqual(tableState(viz).page, 0);
  assert.strictEqual(renders, 4);
});

it("Table: rowsBehindLookup groups rows by id, in the period or all time", () => {
  const {viz, layout} = draw({time: "year", timeline: false});
  const [a] = layout.rows;
  const period = rowsBehindLookup(viz);
  assert.strictEqual(period(a.data, a.i).length, 3);
  const all = rowsBehindLookup(viz, true);
  assert.strictEqual(all(a.data, a.i).length, 9);
  assert.strictEqual(all({id: "Z"}, 0).length, 1);
  assert.deepStrictEqual(all(null, 0), []);
  assert.strictEqual(rowsBehind(viz, a.data, a.i, true).length, 9);
});
