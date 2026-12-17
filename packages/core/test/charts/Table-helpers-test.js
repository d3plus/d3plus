import {describe, it} from "vitest";
import assert from "assert";
import {
  accessorKeys,
  cellNumber,
  defaultColumns,
  readsRawRows,
  tableColumn,
  tableColumns,
  valueText,
} from "../../src/charts/Table/columns.ts";
import {
  CELL_PADDING,
  MAX_TEXT_WIDTH,
  MIN_FLEX_WIDTH,
  columnOffsets,
  columnWidths,
  tablePaging,
} from "../../src/charts/Table/tableLayout.ts";
import {
  clampPage,
  nextSort,
  resolveTableSort,
  sortTableRows,
  tableState,
} from "../../src/charts/Table/tableSort.ts";
import {
  columnDomain,
  sortValue,
  sparkValues,
} from "../../src/charts/Table/applyLayout.ts";
import {
  chartCellKey,
  destroyTableCharts,
  tableChartScenes,
  tableChartSlot,
  tableCharts,
} from "../../src/charts/Table/tableCharts.ts";
import {fieldAccessor} from "../../src/utils/fieldAccessor.ts";

const host = {
  locale: "en-US",
  label: d => d.name,
  labelHeader: "name",
  time: fieldAccessor("year"),
};

describe("Table columns", () => {
  it("valueText reads values as text", () => {
    assert.strictEqual(valueText(undefined), "");
    assert.strictEqual(valueText(null), "");
    assert.strictEqual(valueText(["a", 1]), "a, 1");
    assert.strictEqual(valueText(3), "3");
  });

  it("cellNumber reads numbers, NaN for nothing", () => {
    assert.strictEqual(cellNumber("4"), 4);
    assert.ok(Number.isNaN(cellNumber("")));
    assert.ok(Number.isNaN(cellNumber(undefined)));
  });

  it("readsRawRows is true for sparklines and distributions", () => {
    assert.ok(readsRawRows("sparkline"));
    assert.ok(readsRawRows("distribution"));
    assert.ok(!readsRawRows("bar"));
  });

  it("tableColumn types a key column by its first value", () => {
    const sample = {name: "a", value: 1200};
    const number = tableColumn("value", 1, host, sample);
    assert.strictEqual(number.type, "number");
    assert.strictEqual(number.label, "value");
    assert.strictEqual(number.align, "right");
    assert.strictEqual(number.format(1200, sample, 0), "1.2k");
    const text = tableColumn("name", 0, host, sample);
    assert.strictEqual(text.type, "text");
    assert.strictEqual(text.align, "left");
  });

  it("tableColumn reads every setting", () => {
    const compare = (a, b) => a.v - b.v;
    const column = tableColumn(
      {
        value: d => d.v,
        label: "V",
        type: "sparkline",
        sparkline: "area",
        format: v => `${v}!`,
        align: "center",
        width: 90,
        sort: compare,
        x: "t",
        color: "red",
        domain: [0, 10],
      },
      2,
      host,
    );
    assert.strictEqual(column.index, 2);
    assert.strictEqual(column.type, "sparkline");
    assert.strictEqual(column.sparkline, "area");
    assert.strictEqual(column.format(3, {}, 0), "3!");
    assert.strictEqual(column.align, "center");
    assert.strictEqual(column.width, 90);
    assert.strictEqual(column.compare, compare);
    assert.strictEqual(column.x({t: 5}, 0), 5);
    assert.strictEqual(column.color({}, 0), "red");
    assert.deepStrictEqual(column.domain, [0, 10]);
  });

  it("tableColumn makes a chart column, which doesn't sort", () => {
    const column = tableColumn({chart: {type: "BarChart"}}, 0, host);
    assert.strictEqual(column.type, "chart");
    assert.strictEqual(column.sortable, false);
    assert.strictEqual(column.chart.type, "BarChart");
    assert.strictEqual(column.x, host.time);
  });

  it("tableColumn keeps a bar's header left and its value formatted", () => {
    const column = tableColumn({value: "v", type: "bar"}, 0, host);
    assert.strictEqual(column.align, "left");
    assert.strictEqual(column.format(2500, {}, 0), "2.5k");
    assert.strictEqual(column.format("x", {}, 0), "");
  });

  it("defaultColumns lists labels then numeric fields", () => {
    const columns = defaultColumns(
      host,
      {name: "a", year: 2020, gdp: 1, pop: 2, region: "x", __d3plus__: 1},
      ["year"],
    );
    assert.deepStrictEqual(
      columns.map(c => [c.label, c.type]),
      [
        ["name", "text"],
        ["gdp", "number"],
        ["pop", "number"],
      ],
    );
    assert.strictEqual(columns[0].value({name: "b"}, 0), "b");
    assert.strictEqual(defaultColumns(host, undefined, []).length, 1);
  });

  it("accessorKeys reads the keys of keys and key accessors", () => {
    assert.deepStrictEqual(
      accessorKeys(["a", fieldAccessor("b"), d => d.c, undefined]),
      ["a", "b"],
    );
  });

  it("tableColumns reads columns, or the defaults without any", () => {
    assert.strictEqual(tableColumns(["name"], host, {name: "a"}, []).length, 1);
    assert.strictEqual(tableColumns([], host, {name: "a", v: 1}, []).length, 2);
  });
});

describe("Table layout math", () => {
  it("columnWidths fits text and shares the rest among marks", () => {
    const widths = columnWidths(
      [
        {natural: 40, flex: false},
        {natural: 0, flex: true},
        {natural: 0, flex: true, width: 50},
      ],
      400,
    );
    assert.strictEqual(widths[0], 40 + CELL_PADDING * 2);
    assert.strictEqual(widths[2], 50);
    assert.strictEqual(widths[1], 400 - widths[0] - 50);
  });

  it("columnWidths caps text and grows it without marks", () => {
    const [wide] = columnWidths([{natural: 1000, flex: false}], 2000);
    assert.strictEqual(wide, 2000);
    const widths = columnWidths(
      [
        {natural: 1000, flex: false},
        {natural: 20, flex: false},
      ],
      MAX_TEXT_WIDTH + 36,
    );
    assert.strictEqual(widths[0], MAX_TEXT_WIDTH);
  });

  it("columnWidths shrinks columns that overflow", () => {
    const widths = columnWidths(
      [
        {natural: 0, flex: true},
        {natural: 0, flex: true},
      ],
      100,
    );
    assert.ok(MIN_FLEX_WIDTH * 2 > 100);
    assert.deepStrictEqual(widths, [50, 50]);
  });

  it("columnOffsets lays widths side by side", () => {
    assert.deepStrictEqual(columnOffsets([10, 20, 5]), [0, 10, 30]);
  });

  it("tablePaging keeps one page when the rows fit", () => {
    assert.deepStrictEqual(tablePaging(5, 200, 30, 32, 34), {
      pageSize: 5,
      pages: 1,
      pager: false,
    });
  });

  it("tablePaging pages rows past the height, above a pager", () => {
    assert.deepStrictEqual(tablePaging(20, 200, 30, 32, 34), {
      pageSize: 4,
      pages: 5,
      pager: true,
    });
    assert.strictEqual(tablePaging(3, 40, 30, 32, 34).pageSize, 1);
  });
});

describe("Table sort", () => {
  const columns = [
    tableColumn({value: "name", label: "Name"}, 0, host),
    tableColumn({value: "v", label: "V", type: "number"}, 1, host),
    tableColumn({chart: {type: "Pie"}}, 2, host),
  ];

  it("tableState keeps the state on the chart's ctx", () => {
    const viz = {ctx: {}};
    const state = tableState(viz);
    assert.deepStrictEqual(state, {page: 0});
    assert.strictEqual(tableState(viz), state);
    assert.strictEqual(viz.ctx.tableState, state);
  });

  it("resolveTableSort reads a column by index, header, or key", () => {
    assert.deepStrictEqual(resolveTableSort({column: 1}, columns), {
      column: 1,
      direction: "asc",
    });
    assert.deepStrictEqual(
      resolveTableSort({column: "Name", direction: "desc"}, columns),
      {column: 0, direction: "desc"},
    );
    assert.deepStrictEqual(
      resolveTableSort({column: "v"}, columns, ["name", "v"]),
      {column: 1, direction: "asc"},
    );
    assert.strictEqual(resolveTableSort({column: 2}, columns), undefined);
    assert.strictEqual(resolveTableSort({column: 9}, columns), undefined);
    assert.strictEqual(resolveTableSort(undefined, columns), undefined);
  });

  it("nextSort reverses the same column, else starts ascending", () => {
    assert.deepStrictEqual(nextSort(undefined, 1), {
      column: 1,
      direction: "asc",
    });
    assert.deepStrictEqual(nextSort({column: 1, direction: "asc"}, 1), {
      column: 1,
      direction: "desc",
    });
    assert.deepStrictEqual(nextSort({column: 1, direction: "desc"}, 1), {
      column: 1,
      direction: "asc",
    });
    assert.deepStrictEqual(nextSort({column: 1, direction: "desc"}, 0), {
      column: 0,
      direction: "asc",
    });
  });

  it("sortTableRows sorts by value, missing values last both ways", () => {
    const rows = [
      {data: {v: 2}, i: 0},
      {data: {v: undefined}, i: 1},
      {data: {v: 1}, i: 2},
      {data: {v: 2}, i: 3},
    ];
    const value = (c, r) => r.data.v;
    const asc = sortTableRows(
      rows,
      {column: 1, direction: "asc"},
      columns,
      value,
      "en",
    );
    assert.deepStrictEqual(
      asc.map(r => r.i),
      [2, 0, 3, 1],
    );
    const desc = sortTableRows(
      rows,
      {column: 1, direction: "desc"},
      columns,
      value,
      "en",
    );
    assert.deepStrictEqual(
      desc.map(r => r.i),
      [0, 3, 2, 1],
    );
    assert.strictEqual(
      sortTableRows(rows, undefined, columns, value, "en"),
      rows,
    );
  });

  it("sortTableRows uses a column's own comparator", () => {
    const own = [tableColumn({value: "v", sort: (a, b) => b.v - a.v}, 0, host)];
    const rows = [
      {data: {v: 1}, i: 0},
      {data: {v: 3}, i: 1},
    ];
    const sorted = sortTableRows(
      rows,
      {column: 0, direction: "asc"},
      own,
      () => 0,
      "en",
    );
    assert.deepStrictEqual(
      sorted.map(r => r.i),
      [1, 0],
    );
  });

  it("clampPage keeps the page within the pages", () => {
    assert.strictEqual(clampPage(5, 3), 2);
    assert.strictEqual(clampPage(-1, 3), 0);
    assert.strictEqual(clampPage(NaN, 3), 0);
    assert.strictEqual(clampPage(1, 0), 0);
  });
});

describe("Table cells", () => {
  it("sparkValues reads one point per period, merged", () => {
    const column = tableColumn({value: "v", type: "sparkline"}, 0, host);
    const values = sparkValues(
      column,
      [
        {year: 2021, v: 2},
        {year: 2020, v: 1},
        {year: 2021, v: 3},
      ],
      {},
    );
    assert.deepStrictEqual(
      values.map(p => p.value),
      [1, 5],
    );
  });

  it("sparkValues keeps row order without an x", () => {
    const column = tableColumn({value: "v", type: "sparkline"}, 0, {
      ...host,
      time: undefined,
    });
    assert.deepStrictEqual(
      sparkValues(column, [{v: 3}, {v: 1}], {}).map(p => p.value),
      [3, 1],
    );
  });

  it("sortValue reads a sparkline's last point and a distribution's median", () => {
    const spark = tableColumn({value: "v", type: "sparkline"}, 0, host);
    assert.strictEqual(
      sortValue(spark, {points: [{value: 1}, {value: 4}, {value: NaN}]}),
      4,
    );
    const dist = tableColumn({value: "v", type: "distribution"}, 0, host);
    assert.strictEqual(sortValue(dist, {values: [1, 9, 2]}), 2);
    const bar = tableColumn({value: "v", type: "bar"}, 0, host);
    assert.strictEqual(sortValue(bar, {value: "7"}), 7);
    const text = tableColumn({value: "v"}, 0, host);
    assert.strictEqual(sortValue(text, {value: "b"}), "b");
  });

  it("columnDomain spans a column's bars or distributions", () => {
    const bar = tableColumn({value: "v", type: "bar"}, 0, host);
    const rows = [{cells: [{value: 3}]}, {cells: [{value: -1}]}];
    assert.deepStrictEqual(columnDomain(bar, rows), [-1, 3]);
    const dist = tableColumn({value: "v", type: "distribution"}, 0, host);
    assert.deepStrictEqual(
      columnDomain(dist, [
        {cells: [{values: [2, 8]}]},
        {cells: [{values: [5]}]},
      ]),
      [2, 8],
    );
    const fixed = tableColumn(
      {value: "v", type: "bar", domain: [0, 100]},
      0,
      host,
    );
    assert.deepStrictEqual(columnDomain(fixed, rows), [0, 100]);
    assert.strictEqual(
      columnDomain(tableColumn("v", 0, host), rows),
      undefined,
    );
  });
});

describe("Table chart cells", () => {
  it("chartCellKey names a cell by row and column", () => {
    assert.strictEqual(chartCellKey("a", 2), "table-chart-a-2");
  });

  it("tableCharts and tableChartSlot keep slots on ctx", () => {
    const viz = {ctx: {}};
    const charts = tableCharts(viz);
    assert.strictEqual(tableCharts(viz), charts);
    const slot = tableChartSlot(viz, "k");
    assert.strictEqual(tableChartSlot(viz, "k"), slot);
    assert.strictEqual(charts.slots.get("k"), slot);
  });

  it("destroyTableCharts tears down every slot", () => {
    let destroyed = 0;
    const viz = {ctx: {}};
    tableChartSlot(viz, "k").chart = {destroy: () => destroyed++};
    tableCharts(viz).cells.set("k", {});
    destroyTableCharts(viz);
    assert.strictEqual(destroyed, 1);
    assert.strictEqual(tableCharts(viz).slots.size, 0);
    assert.strictEqual(tableCharts(viz).cells.size, 0);
    destroyTableCharts({ctx: {}});
  });

  it("tableChartScenes lists drawn charts' scenes in their cells", () => {
    const viz = {ctx: {}};
    assert.deepStrictEqual(tableChartScenes(viz), []);
    const scene = {
      width: 1,
      height: 1,
      root: {type: "group", key: "r", children: []},
    };
    tableChartSlot(viz, "k").chart = {_sceneRenderer: {}, toScene: () => scene};
    tableChartSlot(viz, "u").chart = {toScene: () => scene};
    tableCharts(viz).cells.set("k", {x: 4, y: 5});
    tableCharts(viz).cells.set("u", {x: 0, y: 0});
    assert.deepStrictEqual(tableChartScenes(viz), [{scene, x: 4, y: 5}]);
  });
});
