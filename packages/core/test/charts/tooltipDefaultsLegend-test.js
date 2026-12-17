import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Hexbin, LinePlot, Pie, Treemap} from "../../index.ts";
import {chartMeasure} from "../../src/charts/nested/chartMeasure.ts";
import {mergeMarkRows} from "../../src/charts/nested/markRows.ts";
import {
  cachedTooltipDefault,
  chartsBucketMembers,
  legendDefault,
  legendHistory,
  measureRows,
} from "../../src/charts/nested/tooltipDefaults.ts";
import {hexbinRow} from "../../src/charts/Hexbin/settings.ts";

useJsdom();

/**
    The default tooltip charts beyond a hovered mark: a legend entry's
    history, a bucket whose chart replaces its list of members, and a
    measure read from a group of rows (a Hexbin bin's count).
*/

const regions = {Brazil: "Americas", Canada: "Americas", China: "Asia"};
const rows = Object.keys(regions).flatMap((country, c) =>
  [2020, 2021, 2022].map((year, t) => ({
    country,
    region: regions[country],
    year,
    value: 10 + c * 10 + t,
  })),
);

/** A chart with `data`, prepared as a draw prepares it. */
function prepared(viz, data = rows) {
  viz.data(data).width(600).height(400);
  viz._preDraw();
  return viz;
}

it("measureRows: a group's merged row's measure, or the measure's own", () => {
  const viz = new Treemap().sum("value");
  const measure = chartMeasure(viz);
  assert.strictEqual(measureRows(viz, measure, rows.slice(0, 3)), 33);
  const count = {...measure, rows: list => list.length};
  assert.strictEqual(measureRows(viz, count, rows), 9);
});

it("chartMeasure: a Hexbin measures what its bins' colors show", () => {
  const measure = chartMeasure(new Hexbin());
  assert.strictEqual(measure.field, "bin");
  const bin = hexbinRow("bin-1", {kind: "bin", count: 7, value: 40});
  assert.strictEqual(measure.value(bin, 0), 40, "the bin's value");
  const contour = hexbinRow("c-1", {kind: "contour", level: 3});
  assert.ok(Number.isNaN(measure.value(contour, 0)));
  assert.strictEqual(measure.rows([{}, {}, {}]), 3, "a count by default");
  assert.strictEqual(measure.rows([]), 0);
  assert.strictEqual(measure.format(1200), "1.2k");

  // A sum or mean of binValue's value; a mean of no rows has none.
  const mean = chartMeasure(new Hexbin().binValue({value: "w", agg: "mean"}));
  assert.strictEqual(mean.rows([{w: 2}, {w: 4}]), 3);
  assert.ok(Number.isNaN(mean.rows([])));
  const sum = chartMeasure(new Hexbin().binValue({value: "w"}));
  assert.strictEqual(sum.rows([{w: 2}, {w: 4}]), 6);
  assert.strictEqual(sum.rows([]), 0);

  // In the colorScale's format.
  const pct = new Hexbin();
  pct._colorScaleClass.config({axisConfig: {tickFormat: d => `${d}%`}});
  assert.strictEqual(chartMeasure(pct).format(4), "4%");
});

it("legendHistory: an entry's rows summed per period, beside a one-period timeline", () => {
  const viz = prepared(
    new Treemap().groupBy(["region", "country"]).sum("value").time("year"),
  );
  const measure = chartMeasure(viz);
  // The legend's entry for a region merges its countries' rows.
  const americas = mergeMarkRows(
    viz,
    viz._filteredData.filter(d => d.region === "Americas"),
  );
  assert.deepStrictEqual(americas.country, ["Brazil", "Canada"]);
  const spark = legendHistory(viz, americas, 0, measure);
  assert.deepStrictEqual(
    spark.points.map(p => [p.period.getFullYear(), p.value, p.current]),
    [
      [2020, 30, false],
      [2021, 32, false],
      [2022, 34, true],
    ],
  );
  assert.strictEqual(spark.rows.length, 6, "both countries, every year");
  assert.strictEqual(legendDefault(viz, americas, 0).kind, "sparkline");

  // None without a one-period timeline, or with time on an axis.
  const still = prepared(new Treemap().groupBy("region").sum("value"));
  assert.strictEqual(legendDefault(still, still._legendData[0], 0), undefined);
  const line = prepared(
    new LinePlot().groupBy("country").x("year").y("value").time("year"),
  );
  assert.strictEqual(legendDefault(line, line._legendData[0], 0), undefined);
});

it("cachedTooltipDefault keeps a legend entry's default apart from its mark's", () => {
  const viz = prepared(
    new Treemap().groupBy("country").sum("value").time("year"),
  );
  const china = viz._filteredData.find(d => d.country === "China");
  const legend = cachedTooltipDefault(viz, china, 0, legendDefault);
  const mark = cachedTooltipDefault(viz, china, 0);
  assert.notStrictEqual(legend, mark);
  assert.strictEqual(
    cachedTooltipDefault(viz, china, 0, legendDefault),
    legend,
  );
  assert.strictEqual(legend.rows.length, 3);
});

it("chartsBucketMembers: a bucket's chart replaces its list, unless chart is set", () => {
  const viz = prepared(
    new Pie().groupBy("country").value("value").threshold(0.4),
    rows.filter(d => d.year === 2022),
  );
  const bucket = viz._filteredData.find(d => d._isAggregation);
  assert.ok(bucket);
  assert.strictEqual(chartsBucketMembers(viz, undefined, bucket, 0), true);
  assert.strictEqual(chartsBucketMembers(viz, false, bucket, 0), false);
  assert.strictEqual(
    chartsBucketMembers(viz, {type: "BarChart"}, bucket, 0),
    false,
  );
  const china = viz._filteredData.find(d => d.country === "China");
  assert.strictEqual(chartsBucketMembers(viz, undefined, china, 0), false);
});
