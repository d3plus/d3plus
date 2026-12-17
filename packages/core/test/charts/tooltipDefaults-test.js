import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import * as charts from "../../src/charts/index.ts";
import {
  BarChart,
  Donut,
  Funnel,
  Geomap,
  KPI,
  LinePlot,
  Matrix,
  Network,
  Pack,
  Pie,
  Tree,
  Treemap,
} from "../../index.ts";
import {
  chartMeasure,
  MEASURE_FIELDS,
  measureField,
} from "../../src/charts/nested/chartMeasure.ts";
import {
  markRows,
  mergeMarkRows,
  periodOf,
  chartPeriods,
} from "../../src/charts/nested/markRows.ts";
import {
  cachedTooltipDefault,
  DEFAULT_BAR_LIMIT,
  memberBars,
  rankedBars,
  rowFill,
  seriesBars,
  markHistory,
  timeOnAxis,
  tooltipDefault,
} from "../../src/charts/nested/tooltipDefaults.ts";
import {
  bucketRows,
  rememberBucketRows,
  rememberRolledRows,
  rolledRows,
} from "../../src/charts/nested/rolledRows.ts";
import {GROUP_DEPTH_KEY} from "../../src/charts/viz/groupRow.ts";

useJsdom();

/**
    The chart a tooltip shows when `tooltipConfig.chart` is unset: which
    measure each chart plots, when each default applies, and which wins
    when several do.
*/

const regions = {
  Brazil: "Americas",
  Canada: "Americas",
  China: "Asia",
  India: "Asia",
  Japan: "Asia",
};
const years = [2020, 2021, 2022];
const rows = Object.keys(regions).flatMap((country, c) =>
  years.map((year, t) => ({
    country,
    region: regions[country],
    year,
    value: 10 + c * 10 + t,
  })),
);

/** A chart with `rows`, its data prepared as a draw prepares it. */
function prepared(viz, data = rows) {
  viz.data(data).width(600).height(400);
  viz._preDraw();
  return viz;
}

const find = (viz, country) =>
  viz._filteredData.find(d => d.country === country);

it("measureField: every chart has an entry, its own or a base class's", () => {
  for (const [name, Chart] of Object.entries(charts)) {
    if (name === "Viz") continue;
    assert.notStrictEqual(
      measureField(new Chart()),
      undefined,
      `${name} maps to a measure (or to none)`,
    );
  }
  assert.strictEqual(measureField(new Treemap()), "sum");
  assert.strictEqual(measureField(new Pack()), "sum");
  assert.strictEqual(measureField(new Pie()), "value");
  assert.strictEqual(measureField(new Donut()), "value", "a Pie's");
  assert.strictEqual(measureField(new Geomap()), "colorScale");
  assert.strictEqual(measureField(new Matrix()), "colorScale");
  assert.strictEqual(measureField(new Network()), "size");
  assert.strictEqual(measureField(new BarChart()), "plot", "a Plot's");
  assert.strictEqual(measureField(new Tree()), false);
  assert.strictEqual(measureField(new KPI()), false);
  assert.strictEqual(measureField({}), undefined);
  assert.ok(Object.values(MEASURE_FIELDS).every(v => v !== undefined));
});

it("chartMeasure reads each chart's measure, and formats it as the chart does", () => {
  const treemap = new Treemap().sum("value");
  const m = chartMeasure(treemap);
  assert.strictEqual(m.field, "sum");
  assert.strictEqual(m.value({value: 12}, 0), 12);
  assert.strictEqual(m.value({value: "7"}, 0), 7);
  assert.ok(Number.isNaN(m.value({value: null}, 0)));
  assert.strictEqual(m.format(1234567), "1.23M");

  assert.strictEqual(chartMeasure(new Pie().value("n")).value({n: 3}, 0), 3);
  assert.strictEqual(chartMeasure(new Tree()), undefined, "none");

  // A Geomap's colorScale, only once it is set, in the colorScale's format.
  assert.strictEqual(chartMeasure(new Geomap()), undefined);
  const geo = new Geomap().colorScale("rate");
  // The colorScale its draw configures.
  geo._colorScaleClass.config({axisConfig: {tickFormat: d => `${d}%`}});
  assert.strictEqual(chartMeasure(geo).value({rate: 4}, 0), 4);
  assert.strictEqual(chartMeasure(geo).format(4), "4%");

  // A Plot's continuous axis, in its axis format.
  const bars = new BarChart().x("country").y("value").discrete("x");
  const plot = chartMeasure(bars);
  assert.strictEqual(plot.axis, "y");
  assert.strictEqual(plot.value({value: 5, country: "a"}, 0), 5);
  bars._thresholdMemberFormat = v => `$${v}`;
  assert.strictEqual(chartMeasure(bars).format(5), "$5");
  const horizontal = new BarChart().x("value").y("country").discrete("y");
  assert.strictEqual(chartMeasure(horizontal).axis, "x");
  assert.strictEqual(chartMeasure(horizontal).value({value: 9}, 0), 9);

  // A Network's size, once set.
  assert.strictEqual(chartMeasure(new Network()), undefined);
  assert.strictEqual(chartMeasure(new Network().size("n")).field, "size");

  // A chart's own valueFormat.
  const funnel = new Funnel().valueFormat(v => `${v} people`);
  assert.strictEqual(chartMeasure(funnel).format(3), "3 people");
});

it("rememberBucketRows: a bucket's rows are its members' rolled rows, read on demand", () => {
  const a = {id: "a"},
    b = {id: "b"},
    raw = [
      {id: "a", year: 1},
      {id: "a", year: 2},
    ];
  rememberRolledRows(a, raw);
  const bucket = {id: "Other"};
  rememberBucketRows(bucket, [a, b]);
  assert.deepStrictEqual(bucketRows(bucket), [a, b]);
  assert.deepStrictEqual(rolledRows(bucket), [...raw, b]);
  assert.strictEqual(rolledRows(bucket), rolledRows(bucket), "kept");
  assert.strictEqual(bucketRows({}), undefined);
  assert.strictEqual(bucketRows(null), undefined);
});

it("chartPeriods: every period, and the one the timeline shows", () => {
  const viz = prepared(
    new Treemap().groupBy("country").sum("value").time("year"),
  );
  const periods = chartPeriods(viz);
  assert.strictEqual(periods.all.length, 3);
  assert.strictEqual(periods.shown.length, 1);
  assert.strictEqual(periods.shown[0], periods.all[2], "the latest");
  assert.strictEqual(chartPeriods(viz), periods, "kept for the draw");
  assert.strictEqual(periodOf(viz)({year: 2021}, 0), periods.all[1]);
  assert.ok(Number.isNaN(periodOf(viz)({}, 0)));
  const plain = prepared(new Treemap().groupBy("country").sum("value"));
  assert.strictEqual(chartPeriods(plain), undefined);
  assert.strictEqual(periodOf(plain), undefined);
});

it("markRows: a mark's rows in the shown period or every period, and a group row's group", () => {
  const viz = prepared(
    new Treemap().groupBy("country").sum("value").time("year"),
  );
  const china = find(viz, "China");
  assert.deepStrictEqual(
    markRows(viz, china, 0).map(d => d.year),
    [2022],
  );
  assert.deepStrictEqual(
    markRows(viz, china, 0, true).map(d => d.year),
    years,
  );
  assert.deepStrictEqual(markRows(viz, null, 0), []);

  const groups = prepared(
    new Treemap().groupBy(["region", "country"]).sum("value").time("year"),
  );
  const header = {region: "Asia", country: "China", [GROUP_DEPTH_KEY]: 0};
  assert.deepStrictEqual(
    [...new Set(markRows(groups, header, 0).map(d => d.country))],
    ["China", "India", "Japan"],
  );
  assert.strictEqual(markRows(groups, header, 0).length, 3, "the shown year");
  assert.strictEqual(markRows(groups, header, 0, true).length, 9);
});

it("mergeMarkRows merges as the chart does, and keeps a lone row", () => {
  const viz = new Treemap();
  const one = {value: 1};
  assert.strictEqual(mergeMarkRows(viz, [one]), one);
  assert.strictEqual(mergeMarkRows(viz, [{value: 1}, {value: 2}]).value, 3);
  viz._mergeRows = list => ({value: list.length});
  assert.strictEqual(mergeMarkRows(viz, [{}, {}]).value, 2);
});

it("timeOnAxis: a Plot whose axis plots time, and nothing else", () => {
  const line = prepared(
    new LinePlot().groupBy("country").x("year").y("value").time("year"),
  );
  assert.strictEqual(timeOnAxis(line), true);
  const bars = prepared(
    new BarChart()
      .groupBy("country")
      .x("country")
      .y("value")
      .discrete("x")
      .time("year"),
  );
  assert.strictEqual(timeOnAxis(bars), false);
  assert.strictEqual(
    timeOnAxis(prepared(new Treemap().groupBy("country").time("year"))),
    false,
  );
  assert.strictEqual(timeOnAxis({schema: {}, _timeOnDiscrete: true}), true);
});

it("markHistory: a mark's measure in every period, beside a one-period timeline", () => {
  const viz = prepared(
    new Treemap().groupBy("country").sum("value").time("year"),
  );
  const measure = chartMeasure(viz);
  const spark = markHistory(viz, find(viz, "China"), 0, measure);
  assert.deepStrictEqual(
    spark.points.map(p => [p.period.getFullYear(), p.value, p.current]),
    [
      [2020, 30, false],
      [2021, 31, false],
      [2022, 32, true],
    ],
  );
  assert.strictEqual(spark.rows.length, 3);

  // Not without time, a single-period mark, a timeline showing two
  // periods, or time on an axis.
  const plain = prepared(new Treemap().groupBy("country").sum("value"));
  assert.strictEqual(
    markHistory(plain, find(plain, "China"), 0, measure),
    undefined,
  );
  const lone = prepared(
    new Treemap().groupBy("country").sum("value").time("year"),
    [...rows, {country: "Peru", region: "Americas", year: 2022, value: 3}],
  );
  assert.strictEqual(
    markHistory(lone, find(lone, "Peru"), 0, measure),
    undefined,
  );
  const range = prepared(
    new Treemap()
      .groupBy("country")
      .sum("value")
      .time("year")
      .timeFilter(d => d.year >= 2021),
  );
  assert.strictEqual(
    markHistory(range, find(range, "China"), 0, measure),
    undefined,
  );
  const line = prepared(
    new LinePlot().groupBy("country").x("year").y("value").time("year"),
  );
  assert.strictEqual(
    markHistory(line, line._filteredData[0], 0, chartMeasure(line)),
    undefined,
  );
});

it("rowFill reads the chart's shape fill", () => {
  assert.strictEqual(
    rowFill({schema: {shapeConfig: {fill: d => d.c}}}, {c: "red"}),
    "red",
  );
  assert.strictEqual(
    rowFill({schema: {shapeConfig: {fill: "blue"}}}, {}),
    "blue",
  );
  assert.strictEqual(rowFill({schema: {shapeConfig: {}}}, {}), undefined);
});

it("rankedBars groups, merges, and ranks rows, keeping the first few", () => {
  const viz = new Treemap().sum("value");
  const measure = chartMeasure(viz);
  viz.schema.shapeConfig = {fill: d => `fill-${d.country}`};
  const out = rankedBars(
    viz,
    rows,
    d => d.country,
    d => `name ${d.country}`,
    measure,
    {limit: 2},
  );
  assert.strictEqual(out.groups, 5);
  assert.strictEqual(out.more, 3);
  assert.deepStrictEqual(out.bars, [
    {label: "name Japan", value: 153, color: "fill-Japan"},
    {label: "name India", value: 123, color: "fill-India"},
  ]);
  assert.strictEqual(
    rankedBars(viz, rows, d => d.country, String, measure).bars.length,
    DEFAULT_BAR_LIMIT,
  );
  // Uncolored, every group, the current one marked.
  const all = rankedBars(
    viz,
    rows,
    d => d.country,
    d => d.country,
    measure,
    {
      limit: Infinity,
      colored: false,
      current: d => d.country === "India",
    },
  );
  assert.strictEqual(all.more, 0);
  assert.deepStrictEqual(all.bars[1], {
    label: "India",
    value: 123,
    current: true,
  });
  assert.ok(all.bars.every(b => !("color" in b)));
  assert.strictEqual(all.bars.filter(b => b.current).length, 1);
});

it("memberBars: a threshold bucket's members, and a group's next level", () => {
  const year = rows.filter(d => d.year === 2022);
  const viz = prepared(
    new Treemap().groupBy("country").sum("value").threshold(0.25),
    year,
  );
  const bucket = viz._filteredData.find(d => d._isAggregation);
  assert.ok(bucket, "small countries fold into a bucket");
  const measure = chartMeasure(viz);
  const out = memberBars(viz, bucket, 0, measure);
  assert.deepStrictEqual(
    out.bars.map(b => [b.label, b.value]),
    [
      ["China", 32],
      ["Canada", 22],
      ["Brazil", 12],
    ],
  );
  assert.ok(
    out.bars.every(b => b.color === undefined),
    "a bucket's members take the bucket's color",
  );
  assert.strictEqual(out.more, 0);
  assert.strictEqual(
    memberBars(viz, find(viz, "Japan"), 0, measure),
    undefined,
  );

  // A mark drawn above the deepest level lists the next level's groups.
  const groups = prepared(
    new Treemap().groupBy(["region", "country"]).sum("value").depth(0),
    year,
  );
  const asia = groups._filteredData.find(d => d.region === "Asia");
  const asiaBars = memberBars(groups, asia, 0, measure).bars;
  assert.deepStrictEqual(
    asiaBars.map(b => b.label),
    ["Japan", "India", "China"],
  );
  assert.ok(
    asiaBars.every(b => typeof b.color === "string"),
    "drawn members keep their own colors",
  );
  assert.strictEqual(
    memberBars(groups, asia, 0, measure, true),
    undefined,
    "not a bucket",
  );
  // A header row stands for its group too.
  const header = {region: "Asia", country: "China", [GROUP_DEPTH_KEY]: 0};
  const deep = prepared(
    new Treemap().groupBy(["region", "country"]).sum("value"),
    year,
  );
  assert.strictEqual(memberBars(deep, header, 0, measure).bars.length, 3);
  // A group holding one item lists nothing.
  const solo = prepared(
    new Treemap().groupBy(["region", "country"]).sum("value").depth(0),
    year.filter(d => d.country !== "India" && d.country !== "Japan"),
  );
  const china = solo._filteredData.find(d => d.region === "Asia");
  assert.strictEqual(memberBars(solo, china, 0, measure), undefined);
});

const sales = ["Q1", "Q2"].flatMap((quarter, q) =>
  ["Hardware", "Software", "Services"].map((product, p) => ({
    quarter,
    product,
    sales: 10 + p * 5 + q,
  })),
);

it("seriesBars: every series at a non-shared Plot's tick, the hovered one current", () => {
  const bars = () =>
    new BarChart()
      .groupBy("product")
      .x("quarter")
      .y("sales")
      .discrete("x")
      .tooltipShared(false);
  const viz = prepared(bars(), sales);
  const measure = chartMeasure(viz);
  const d = viz._filteredData.find(r => r.quarter === "Q2");
  const out = seriesBars(viz, d, measure);
  assert.deepStrictEqual(
    out.bars.map(b => [b.label, b.value, Boolean(b.current)]),
    [
      ["Services", 21, false],
      ["Software", 16, false],
      ["Hardware", 11, true],
    ],
  );
  assert.strictEqual(out.rows.length, 3);
  assert.strictEqual(out.more, 0);
  // Every series, however many.
  const many = Array.from({length: 8}, (_, p) => ({
    quarter: "Q1",
    product: `P${p}`,
    sales: 10 + p,
  }));
  const wide = prepared(bars(), many);
  const all = seriesBars(wide, wide._filteredData[0], measure);
  assert.strictEqual(all.bars.length, 8);
  assert.strictEqual(all.more, 0);

  const shared = prepared(bars().tooltipShared(true), sales);
  assert.strictEqual(seriesBars(shared, d, measure), undefined, "shared");
  const one = prepared(
    bars(),
    sales.filter(r => r.product === "Software"),
  );
  assert.strictEqual(
    seriesBars(one, one._filteredData[0], measure),
    undefined,
    "one series",
  );
  const overTime = prepared(
    new LinePlot()
      .groupBy("country")
      .x("year")
      .y("value")
      .time("year")
      .tooltipShared(false),
  );
  assert.strictEqual(
    seriesBars(overTime, overTime._filteredData[0], chartMeasure(overTime)),
    undefined,
    "time on the discrete axis",
  );
  assert.strictEqual(
    seriesBars(prepared(new Treemap().groupBy("country")), rows[0], measure),
    undefined,
    "not a Plot measure",
  );
});

it("tooltipDefault: a bucket's members, then history, then a group's members, then series", () => {
  // A bucket lists its members even beside a one-period timeline.
  const bucketed = prepared(
    new Treemap().groupBy("country").sum("value").time("year").threshold(0.25),
  );
  const bucket = bucketed._filteredData.find(d => d._isAggregation);
  assert.strictEqual(tooltipDefault(bucketed, bucket, 0).kind, "members");
  // A tile with history draws it.
  assert.strictEqual(
    tooltipDefault(bucketed, find(bucketed, "Japan"), 0).kind,
    "sparkline",
  );
  // History wins over a group's members.
  const grouped = prepared(
    new Treemap()
      .groupBy(["region", "country"])
      .sum("value")
      .depth(0)
      .time("year"),
  );
  const asia = grouped._filteredData.find(d => d.region === "Asia");
  assert.strictEqual(tooltipDefault(grouped, asia, 0).kind, "sparkline");
  const still = prepared(
    new Treemap().groupBy(["region", "country"]).sum("value").depth(0),
    rows.filter(d => d.year === 2022),
  );
  const stillAsia = still._filteredData.find(d => d.region === "Asia");
  assert.strictEqual(tooltipDefault(still, stillAsia, 0).kind, "members");
  // A Plot's series at its tick.
  const bars = prepared(
    new BarChart()
      .groupBy("product")
      .x("quarter")
      .y("sales")
      .discrete("x")
      .tooltipShared(false),
    sales,
  );
  assert.strictEqual(
    tooltipDefault(bars, bars._filteredData[0], 0).kind,
    "series",
  );
  // Nothing for a chart without a measure, or a plain tile.
  assert.strictEqual(
    tooltipDefault(prepared(new Tree().groupBy("country")), rows[0], 0),
    undefined,
  );
  assert.strictEqual(
    tooltipDefault(still, still._filteredData[0], 0) &&
      tooltipDefault(
        prepared(new Treemap().groupBy("country").sum("value")),
        rows[0],
        0,
      ),
    undefined,
  );
});

it("cachedTooltipDefault works a row out once per draw", () => {
  const viz = prepared(
    new Treemap().groupBy("country").sum("value").time("year"),
  );
  const china = find(viz, "China");
  const first = cachedTooltipDefault(viz, china, 0);
  assert.strictEqual(first.kind, "sparkline");
  assert.strictEqual(
    cachedTooltipDefault(viz, {__d3plus__: true, data: china}, 0),
    first,
  );
  assert.strictEqual(cachedTooltipDefault(viz, null, 0), undefined);
  // A new draw works it out again.
  viz._preDraw();
  const again = cachedTooltipDefault(viz, find(viz, "China"), 0);
  assert.notStrictEqual(again, first);
  assert.deepStrictEqual(
    again.points.map(p => p.value),
    first.points.map(p => p.value),
  );
});

it("Pie folds slices under its threshold into a bucket, drawn last", () => {
  const viz = prepared(
    new Pie().groupBy("country").value("value").threshold(0.25),
    rows.filter(d => d.year === 2022),
  );
  const bucket = viz._filteredData.find(d => d._isAggregation);
  assert.ok(bucket);
  assert.strictEqual(bucket.value, 12 + 22 + 32);
  assert.strictEqual(bucketRows(bucket).length, 3);
  const sorted = [...viz._filteredData].sort(viz.schema.sort);
  assert.strictEqual(sorted[sorted.length - 1], bucket);
  assert.strictEqual(sorted[0].country, "Japan");
});
