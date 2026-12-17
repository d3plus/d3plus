import {it} from "vitest";
import assert from "assert";

import {useJsdom} from "~test/jsdom.js";
import {BarChart, Geomap, Radar, Treemap} from "../../../index.ts";
import {
  describeFacts,
  lowHigh,
  mapFacts,
  measured,
  partsFacts,
  plotFacts,
  trendDirection,
} from "../../../src/charts/describe/describeFacts.ts";
import {fieldAccessor} from "../../../src/utils/fieldAccessor.ts";

useJsdom();

const sales = [];
for (const region of ["North", "South"])
  for (const year of [2020, 2021, 2022])
    sales.push({
      region,
      year,
      sales: region === "North" ? 10 + year - 2020 : 30 - (year - 2020) * 5,
    });

/** A drawn plot, as far as the facts read it. */
const plot = (rows, extra = {}) => ({
  constructor: BarChart,
  schema: {locale: "en-US", discrete: "x"},
  _filteredData: rows,
  _x: d => d.year,
  _y: d => d.sales,
  _xKey: "year",
  _yKey: "sales",
  _xTime: true,
  _id: d => d.region,
  _drawLabel: d => d.region,
  ...extra,
});

it("measured keeps the rows with a finite value", () => {
  const rows = [
    {v: 1},
    {v: "2"},
    {v: null},
    {v: "x"},
    {v: new Date(5)},
    {v: ""},
  ];
  assert.deepStrictEqual(
    measured(rows, d => d.v).map(p => p.v),
    [1, 2, 5],
  );
});

it("lowHigh finds the extremes, or none for one row or a flat set", () => {
  const points = measured([{v: 3}, {v: 1}, {v: 9}], d => d.v);
  const ends = lowHigh(points);
  assert.strictEqual(ends.low.v, 1);
  assert.strictEqual(ends.high.v, 9);
  assert.strictEqual(lowHigh(points.slice(0, 1)), undefined);
  assert.strictEqual(lowHigh(measured([{v: 2}, {v: 2}], d => d.v)), undefined);
});

it("trendDirection rises, falls, or holds within 1%", () => {
  assert.strictEqual(trendDirection(10, 20), "rose");
  assert.strictEqual(trendDirection(20, 10), "fell");
  assert.strictEqual(trendDirection(100, 100.5), "steady");
  assert.strictEqual(trendDirection(0, 0), "steady");
});

it("plotFacts reads the measured axis by the discrete one, with its range and trend", () => {
  const facts = plotFacts(plot(sales), "Bar chart");
  assert.strictEqual(facts.type, "Bar chart");
  assert.strictEqual(facts.measure, "sales");
  assert.strictEqual(facts.by, "year");
  assert.strictEqual(facts.count, 2);
  assert.strictEqual(facts.unit, "series");
  assert.deepStrictEqual(facts.range.low, {label: "North, 2020", value: "10"});
  assert.deepStrictEqual(facts.range.high, {label: "South, 2020", value: "30"});
  assert.strictEqual(facts.trend.direction, "fell");
  assert.strictEqual(facts.trend.subject, undefined, "the total of two series");
  assert.strictEqual(facts.trend.from, "40");
  assert.strictEqual(facts.trend.to, "32");
});

it("plotFacts names a lone series' trend, and skips it off a time axis", () => {
  const north = sales.filter(d => d.region === "North");
  const one = plotFacts(plot(north), "Line chart");
  assert.strictEqual(one.trend.subject, "North");
  assert.strictEqual(one.trend.direction, "rose");
  assert.strictEqual(one.unit, "series");
  const cats = plotFacts(
    plot(
      [
        {region: "A", year: "x", sales: 1},
        {region: "B", year: "y", sales: 2},
      ],
      {_xTime: false},
    ),
    "Bar chart",
  );
  assert.strictEqual(cats.trend, undefined);
  assert.strictEqual(cats.unit, "items", "one row per id");
  assert.deepStrictEqual(cats.range.low, {label: "A, x", value: "1"});
});

it("plotFacts measures x on a chart whose discrete axis is y", () => {
  const facts = plotFacts(
    plot(
      [
        {region: "A", sales: 4},
        {region: "B", sales: 8},
      ],
      {
        schema: {locale: "en-US", discrete: "y"},
        _x: d => d.sales,
        _y: d => d.region,
        _xKey: "sales",
        _yKey: "region",
        _xTime: false,
      },
    ),
    "Bar chart",
  );
  assert.strictEqual(facts.measure, "sales");
  assert.strictEqual(facts.by, "region");
  assert.deepStrictEqual(facts.range.high, {label: "B", value: "8"});
});

const parts = [
  {id: "a", n: 50},
  {id: "b", n: 30},
  {id: "c", n: 20},
];
const partsViz = (extra = {}) => ({
  constructor: Treemap,
  schema: {locale: "en-US", sum: fieldAccessor("n")},
  _filteredData: parts,
  _id: d => d.id,
  _drawLabel: d => d.id.toUpperCase(),
  ...extra,
});

it("partsFacts states the largest part's share and the smallest", () => {
  const facts = partsFacts(partsViz(), "Treemap", "sum");
  assert.strictEqual(facts.measure, "n");
  assert.strictEqual(facts.count, 3);
  assert.deepStrictEqual(facts.parts, {
    high: {label: "A", value: "50", share: "50%"},
    low: {label: "C", value: "20"},
  });
  const unsized = partsFacts(partsViz(), "Tree diagram");
  assert.strictEqual(unsized.measure, undefined);
  assert.strictEqual(unsized.parts, undefined);
});

it("facts mark a measure with no name as empty, and none as undefined", () => {
  const unnamed = partsFacts(
    partsViz({schema: {locale: "en-US", sum: d => d.n}}),
    "Treemap",
    "sum",
  );
  assert.strictEqual(unnamed.measure, "");
  assert.ok(unnamed.parts, "still measured");
  assert.strictEqual(
    plotFacts(plot(sales, {_yKey: undefined}), "Bar chart").measure,
    "",
  );
  const map = partsViz({constructor: Geomap, schema: {locale: "en-US"}});
  assert.strictEqual(mapFacts(map, "Map", "colorScale").measure, undefined);
});

it("mapFacts states the highest and lowest place by its color scale", () => {
  const viz = partsViz({
    constructor: Geomap,
    schema: {locale: "en-US", colorScale: fieldAccessor("n")},
  });
  const facts = mapFacts(viz, "Map", "colorScale");
  assert.strictEqual(facts.measure, "n");
  assert.deepStrictEqual(facts.extremes, {
    high: {label: "A", value: "50"},
    low: {label: "C", value: "20"},
  });
  assert.strictEqual(
    mapFacts({...viz, schema: {locale: "en-US"}}, "Map", "colorScale").extremes,
    undefined,
  );
});

it("describeFacts reads each chart the way its kind does", () => {
  assert.strictEqual(describeFacts(plot(sales)).type, "Bar chart");
  assert.ok(describeFacts(partsViz()).parts);
  assert.deepStrictEqual(
    describeFacts({constructor: Radar, schema: {}, _filteredData: parts}),
    {type: "Radar chart", count: 3, unit: "items"},
  );
});
