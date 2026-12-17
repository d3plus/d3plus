import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Hexbin} from "../../index.ts";
import {binHistory} from "../../src/charts/Hexbin/binHistory.ts";
import {binPoints} from "../../src/charts/Hexbin/binning.ts";
import {hexbinState} from "../../src/charts/Hexbin/layers.ts";
import {hexbinRow} from "../../src/charts/Hexbin/settings.ts";
import {chartMeasure} from "../../src/charts/nested/chartMeasure.ts";
import {chartPeriods, periodOf} from "../../src/charts/nested/markRows.ts";
import {markHistory} from "../../src/charts/nested/tooltipDefaults.ts";

useJsdom();

/**
    A Hexbin bin's history: each period's rows binned again on the grid the
    chart last painted, counting those in the hovered bin's cell.
*/

// Points at (x, y) per year: two in the cell [10, 20) x [10, 20) in 2020,
// none in 2021, three in 2022 (the shown year).
const rows = [
  {year: 2020, x: 12, y: 12},
  {year: 2020, x: 18, y: 15},
  {year: 2020, x: 35, y: 5},
  {year: 2021, x: 45, y: 45},
  {year: 2022, x: 11, y: 19},
  {year: 2022, x: 15, y: 15},
  {year: 2022, x: 19, y: 11},
  {year: 2022, x: 25, y: 15},
];

/** A Hexbin over `rows`, prepared, with a square grid of 10-pixel cells at the origin as its last paint's. */
function hexbin(shape = "square") {
  const viz = new Hexbin()
    .data(rows)
    .x("x")
    .y("y")
    .time("year")
    .width(400)
    .height(300);
  viz._preDraw();
  hexbinState(viz).grid = {
    x: v => v,
    y: v => v,
    origin: [0, 0],
    shape,
    size: 10,
  };
  return viz;
}

const years = [2020, 2021, 2022].map(y => Number(new Date(y, 0, 1)));

it("binHistory counts the hovered cell's rows in every period", () => {
  const viz = hexbin();
  const bin = hexbinRow("bin-s1_1", {kind: "bin", count: 3, value: 3});
  const history = binHistory(viz, bin, years, periodOf(viz));
  assert.deepStrictEqual(
    history.map(p => [new Date(p.period).getFullYear(), p.count]),
    [
      [2020, 2],
      [2021, 0],
      [2022, 3],
    ],
  );
  assert.deepStrictEqual(
    history[0].rows.map(r => r.x),
    [12, 18],
  );
  // Wrapped, as a hover gives it.
  assert.strictEqual(
    binHistory(viz, {__d3plus__: true, data: bin}, years, periodOf(viz))[2]
      .count,
    3,
  );
});

it("binHistory finds a hexagon by its key on the same grid", () => {
  const viz = hexbin("hex");
  const [cell] = binPoints([{x: 15, y: 15, row: {}}], {
    shape: "hex",
    size: 10,
    origin: [0, 0],
  });
  const bin = hexbinRow(`bin-${cell.key}`, {kind: "bin", count: 1, value: 1});
  const history = binHistory(viz, bin, years, periodOf(viz));
  assert.strictEqual(history.length, 3);
  assert.strictEqual(history[1].count, 0);
  assert.ok(history[2].count >= 1, "the 2022 point at (15, 15)");
});

it("binHistory: nothing for a contour, before a paint, or with small multiples", () => {
  const viz = hexbin();
  const contour = hexbinRow("contour-0", {kind: "contour", level: 1});
  assert.strictEqual(binHistory(viz, contour, years, periodOf(viz)), undefined);
  assert.strictEqual(binHistory(viz, rows[0], years, periodOf(viz)), undefined);
  const bin = hexbinRow("bin-s1_1", {kind: "bin", count: 3, value: 3});
  hexbinState(viz).grid = undefined;
  assert.strictEqual(binHistory(viz, bin, years, periodOf(viz)), undefined);
  const faceted = hexbin();
  faceted.facet("year");
  assert.strictEqual(
    binHistory(faceted, bin, years, periodOf(faceted)),
    undefined,
  );
});

it("markHistory draws a bin's count in every period, the shown one current", () => {
  const viz = hexbin();
  assert.deepStrictEqual(chartPeriods(viz).shown, [years[2]]);
  const bin = hexbinRow("bin-s1_1", {kind: "bin", count: 3, value: 3});
  const spark = markHistory(viz, bin, 0, chartMeasure(viz));
  assert.deepStrictEqual(
    spark.points.map(p => [p.value, p.current]),
    [
      [2, false],
      [0, false],
      [3, true],
    ],
  );
  assert.strictEqual(spark.rows.length, 5, "the rows it counted");
});
