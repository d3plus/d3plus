import {it} from "vitest";
import assert from "assert";

import {useJsdom} from "~test/jsdom.js";
import {
  BarChart,
  Donut,
  Lollipop,
  Radar,
  TileGridMap,
  Treemap,
  Viz,
} from "../../../index.ts";
import {
  CHART_KINDS,
  chartKind,
} from "../../../src/charts/describe/chartKinds.ts";

useJsdom();

it("chartKind names a chart and reads its family and measure", () => {
  assert.deepStrictEqual(chartKind(new BarChart()), {
    type: "Bar chart",
    family: "plot",
    measure: undefined,
  });
  assert.deepStrictEqual(chartKind(new Treemap()), {
    type: "Treemap",
    family: "parts",
    measure: "sum",
  });
});

it("chartKind takes the family and measure of the chart a chart extends", () => {
  assert.deepStrictEqual(chartKind(new Donut()), {
    type: "Donut chart",
    family: "parts",
    measure: "value",
  });
  assert.deepStrictEqual(chartKind(new TileGridMap()), {
    type: "Map",
    family: "map",
    measure: "colorScale",
  });
});

it('chartKind calls a chart without a name of its own a "Chart"', () => {
  assert.deepStrictEqual(chartKind(new Lollipop()), {
    type: "Chart",
    family: "plot",
    measure: undefined,
  });
  assert.deepStrictEqual(chartKind(new Viz()), {
    type: "Chart",
    family: "generic",
  });
  assert.deepStrictEqual(chartKind(new Radar()), {
    type: "Radar chart",
    family: "generic",
  });
  assert.deepStrictEqual(chartKind({}), {type: "Chart", family: "generic"});
});

it("chartKind names a user's subclass after the chart it extends", () => {
  class MyBars extends BarChart {}
  assert.strictEqual(chartKind(new MyBars()).type, "Bar chart");
});

it("CHART_KINDS names real charts", async () => {
  const core = await import("../../../index.ts");
  for (const name of Object.keys(CHART_KINDS))
    assert.strictEqual(typeof core[name], "function", name);
});
