import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Treemap} from "../../index.ts";
import {
  BAR_ROW_HEIGHT,
  barsDraw,
  defaultChartDraw,
  hoverDefaultChart,
  hoverLegendChart,
  shortLabel,
  SPARKLINE_HEIGHT,
  sparklineDraw,
} from "../../src/charts/nested/tooltipDefaultCharts.ts";

useJsdom();

/**
    The default tooltip charts as chart configs: a bare sparkline of a
    mark's history, and a bar per member or series, with a "+ N more" line.
*/

const format = v => `${v}k`;
const points = [2020, 2021, 2022].map((year, k) => ({
  period: new Date(year, 0, 1),
  value: [4, 9, 6][k],
  current: k === 2,
}));

it("shortLabel cuts a long name, with an ellipsis", () => {
  assert.strictEqual(shortLabel("China"), "China");
  assert.strictEqual(shortLabel("A".repeat(18)), "A".repeat(18));
  assert.strictEqual(shortLabel("A".repeat(30)), `${"A".repeat(17)}…`);
});

it("sparklineDraw: a line of each period over a light fill, the shown one dotted, its ends labelled", () => {
  const drawn = sparklineDraw(points, format);
  assert.strictEqual(drawn.type, "LinePlot");
  assert.strictEqual(drawn.height, SPARKLINE_HEIGHT);
  const line = drawn.data.filter(d => d.id === "history");
  const fill = drawn.data.filter(d => d.id === "fill-0");
  assert.deepStrictEqual(
    line.map(d => [d.value, d.current]),
    [
      [4, false],
      [9, false],
      [6, true],
    ],
  );
  assert.deepStrictEqual(
    fill.map(d => d.value),
    [4, 9, 6],
    "the fill follows the line",
  );
  const {config} = drawn;
  assert.strictEqual(config.shape(fill[0]), "Area");
  assert.strictEqual(config.shape(line[0]), "Line");
  assert.ok(config.shapeConfig.Area.fillOpacity < 0.5, "a light fill");
  assert.strictEqual(config.shapeConfig.Area.strokeWidth, 0);
  assert.strictEqual(config.x, "period");
  assert.strictEqual(config.y, "value");
  assert.strictEqual(config.lineMarkers, true);
  assert.strictEqual(config.lineMarkerConfig.r(line[2]), 3.5);
  assert.strictEqual(config.lineMarkerConfig.r(line[0]), 0);
  assert.deepStrictEqual(config.xConfig.ticks, [
    points[0].period,
    points[2].period,
  ]);
  assert.strictEqual(config.xConfig.title, false);
  assert.deepStrictEqual(config.yConfig.labels, [4, 9]);
  assert.strictEqual(config.yConfig.tickFormat, format);
  assert.ok(config.yConfig.domain[0] < 4 && config.yConfig.domain[1] > 9);
  assert.strictEqual(config.yCutoff, 0, "a short chart keeps its axes");
  // A flat history has one label.
  const flat = sparklineDraw(
    points.map(p => ({...p, value: 5})),
    format,
  );
  assert.deepStrictEqual(flat.config.yConfig.labels, [5]);
  assert.ok(flat.config.yConfig.domain[0] < 5);
  assert.strictEqual(flat.config.connectGaps, undefined);
});

it("sparklineDraw breaks its line and fill where a period has no value", () => {
  const gappy = [4, NaN, 6, 7, NaN, 3].map((value, k) => ({
    period: new Date(2018 + k, 0, 1),
    value,
    current: k === 5,
  }));
  const {config, data} = sparklineDraw(gappy, format);
  assert.strictEqual(config.connectGaps, false);
  assert.deepStrictEqual(
    data.filter(d => d.id === "history").map(d => d.value),
    [4, null, 6, 7, null, 3],
  );
  assert.deepStrictEqual(
    data.filter(d => d.id !== "history").map(d => [d.id, d.value]),
    [
      ["fill-0", 4],
      ["fill-1", 6],
      ["fill-1", 7],
      ["fill-2", 3],
    ],
    "one fill per run",
  );
  assert.strictEqual(config.shape(data[0]), "Area");
  assert.deepStrictEqual(config.yConfig.labels, [3, 7], "from the values");
});

it("barsDraw: a bar per member, largest on top, each named with its value", () => {
  const bars = [
    {label: "China", value: 9, color: "red"},
    {label: "A very long country name", value: 4},
  ];
  const drawn = barsDraw(bars, format);
  assert.strictEqual(drawn.type, "BarChart");
  assert.strictEqual(drawn.height, 3 * BAR_ROW_HEIGHT, "room for three rows");
  assert.strictEqual(
    barsDraw([...bars, ...bars, ...bars], format).height,
    6 * BAR_ROW_HEIGHT,
  );
  const {config, data} = drawn;
  assert.strictEqual(config.discrete, "y");
  assert.deepStrictEqual(
    data.map(d => d.id),
    ["bar0", "bar1"],
  );
  assert.ok(config.ySort(data[0], data[1]) > 0, "the first bar on top");
  assert.strictEqual(config.color(data[0]), "red");
  assert.strictEqual(config.yConfig.tickFormat("bar0"), "China 9k");
  assert.strictEqual(
    config.yConfig.tickFormat("bar1"),
    `${shortLabel("A very long country name")} 4k`,
  );
  assert.deepStrictEqual(config.xConfig.labels, []);
  assert.deepStrictEqual(config.shapeConfig, {label: false});
  // Bars without colors take the hovered mark's.
  assert.strictEqual(
    barsDraw([{label: "a", value: 1}], format).config.color,
    undefined,
  );
});

it("barsDraw emphasizes the current bar: the others lighter, its name bold", () => {
  const drawn = barsDraw(
    [
      {label: "Services", value: 9, color: "red"},
      {label: "Software", value: 7, color: "blue", current: true},
      {label: "Hardware", value: 4, color: "green"},
    ],
    format,
  );
  const {config, data} = drawn;
  assert.strictEqual(config.shapeConfig.opacity(data[1]), 1);
  assert.ok(config.shapeConfig.opacity(data[0]) < 1);
  const weight = config.yConfig.shapeConfig.labelConfig.fontWeight;
  assert.strictEqual(weight({id: "bar1"}), 700);
  assert.strictEqual(weight({id: "bar0"}), 400);
  assert.strictEqual(config.shapeConfig.label, false);
});

it("defaultChartDraw adds the '+ N more' line and the key", () => {
  const d = {id: "x"};
  const rows = [{id: 1}, {id: 2}];
  const measure = {field: "sum", value: () => 0, format};
  const translate = (text, _locale, n) => text.replace("{0}", n);
  const members = defaultChartDraw(
    {kind: "members", measure, bars: [{label: "a", value: 1}], more: 3, rows},
    d,
    translate,
  );
  assert.strictEqual(members.note, "+ 3 more");
  assert.deepStrictEqual(members.key, ["members", d, ...rows]);
  const none = defaultChartDraw(
    {kind: "series", measure, bars: [{label: "a", value: 1}], more: 0, rows},
    d,
    translate,
  );
  assert.strictEqual(none.note, undefined);
  const spark = defaultChartDraw(
    {kind: "sparkline", measure, points, rows},
    d,
    translate,
  );
  assert.strictEqual(spark.type, "LinePlot");
  assert.strictEqual(spark.note, undefined);
  assert.deepStrictEqual(spark.key, ["sparkline", d, ...rows]);
});

it("hoverDefaultChart works the default out when asked, through its wrappers", () => {
  const data = [2020, 2021].flatMap(year =>
    ["a", "b"].map((id, k) => ({id, year, value: k + year - 2019})),
  );
  const viz = new Treemap()
    .data(data)
    .groupBy("id")
    .sum("value")
    .time("year")
    .width(400)
    .height(300);
  viz._preDraw();
  const row = viz._filteredData[0];
  const drawn = hoverDefaultChart(viz, {__d3plus__: true, data: row}, 0)();
  assert.strictEqual(drawn.type, "LinePlot");
  assert.strictEqual(drawn.key[1], row, "keyed by the source row");
  const plain = new Treemap().data(data.slice(0, 2)).groupBy("id").sum("value");
  plain._preDraw();
  assert.strictEqual(
    hoverDefaultChart(plain, plain._filteredData[0], 0)(),
    undefined,
  );
  // A legend entry's history.
  const legend = hoverLegendChart(viz, row, 0)();
  assert.strictEqual(legend.type, "LinePlot");
  assert.deepStrictEqual(
    legend.data.filter(d => d.id === "history").map(d => d.value),
    [1, 2],
  );
  assert.strictEqual(
    hoverLegendChart(plain, plain._filteredData[0], 0)(),
    undefined,
  );
});
