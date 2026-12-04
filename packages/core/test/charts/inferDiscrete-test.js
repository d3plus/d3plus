import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {
  BarChart,
  Beeswarm,
  BoxWhisker,
  BubbleChart,
  LinePlot,
  Marimekko,
  Pareto,
  Plot,
  Pyramid,
  RESET,
  Scatter,
  Waterfall,
} from "../../index.ts";
import {
  hasCategoryValues,
  inferDiscrete,
  resolveDiscrete,
} from "../../src/charts/Plot/inferDiscrete.ts";
import {vizDiscrete} from "../../src/charts/viz/discrete.ts";

useJsdom();

const rows = [
  {id: "a", fruit: "Apples", value: 4, year: "2020", day: "2020-01-01"},
  {id: "b", fruit: "Pears", value: 7, year: "2021", day: "2020-01-02"},
];

it("hasCategoryValues — text that doesn't read as a number", () => {
  assert.strictEqual(hasCategoryValues(["Apples", "Pears"]), true);
  assert.strictEqual(hasCategoryValues([1, 2, "Other"]), true, "any text");
  assert.strictEqual(hasCategoryValues([1, 2.5, 3]), false);
  assert.strictEqual(hasCategoryValues(["2019", "1.5", "-3"]), false);
  assert.strictEqual(hasCategoryValues([new Date(), undefined, null]), false);
  assert.strictEqual(hasCategoryValues([]), false);
});

it("inferDiscrete — the axis of text values; with both, the fewer distinct values", () => {
  const scatter = () => new Scatter().data(rows);
  assert.strictEqual(inferDiscrete(scatter().x("fruit").y("value")), "x");
  assert.strictEqual(inferDiscrete(scatter().x("value").y("fruit")), "y");
  assert.strictEqual(inferDiscrete(scatter().x("fruit").y("id")), "x", "a tie");
  const grid = ["a", "b", "c"].flatMap(name =>
    ["Low", "High"].map(level => ({name, level})),
  );
  const both = () => new Scatter().data(grid);
  assert.strictEqual(inferDiscrete(both().x("name").y("level")), "y");
  assert.strictEqual(inferDiscrete(both().x("level").y("name")), "x");
  assert.strictEqual(inferDiscrete(scatter().x("value").y("value")), undefined);
  assert.strictEqual(
    inferDiscrete(scatter().x("year").y("value")),
    undefined,
    "numeric strings",
  );
  assert.strictEqual(
    inferDiscrete(new Scatter().x("fruit")),
    undefined,
    "no data",
  );
  for (const Chart of [Plot, BubbleChart])
    assert.strictEqual(
      inferDiscrete(new Chart().data(rows).x("fruit").y("value")),
      "x",
    );
});

it("inferDiscrete — none when discrete is set, for a swarm, or on a time axis", () => {
  const scatter = () => new Scatter().data(rows).x("fruit").y("value");
  assert.strictEqual(inferDiscrete(scatter().discrete("y")), undefined);
  assert.strictEqual(inferDiscrete(scatter().swarm(true)), undefined);
  assert.strictEqual(inferDiscrete(scatter().swarm("y")), undefined);
  assert.strictEqual(inferDiscrete(scatter().swarm("auto")), "x");
  assert.strictEqual(
    inferDiscrete(new Beeswarm().data(rows).x("value").y("fruit")),
    undefined,
  );
  assert.strictEqual(
    inferDiscrete(new Scatter().data(rows).x("day").y("value").time("day")),
    undefined,
    "the time axis",
  );
  assert.strictEqual(
    inferDiscrete(
      new Scatter().data(rows).x("day").y("value").xConfig({scale: "time"}),
    ),
    undefined,
    "date strings on a time scale",
  );
});

it("inferDiscrete — bars, areas, and boxes on two axes of numbers stand on x", () => {
  const plot = () => new Plot().data(rows).x("value").y("value");
  for (const shape of ["Bar", "Area", "Box"])
    assert.strictEqual(inferDiscrete(plot().shape(shape)), "x", shape);
  assert.strictEqual(
    inferDiscrete(plot().shape(d => (d.id === "b" ? "Bar" : "Line"))),
    "x",
    "any row's bar",
  );
  assert.strictEqual(inferDiscrete(plot().shape("Circle")), undefined);
  assert.strictEqual(
    inferDiscrete(plot().shape("Bar").discrete("y")),
    undefined,
  );
  // Text still picks the axis.
  assert.strictEqual(
    inferDiscrete(new Plot().data(rows).x("value").y("fruit").shape("Bar")),
    "y",
  );
  assert.strictEqual(
    inferDiscrete(
      new Plot().data(rows).x("day").y("value").time("day").shape("Bar"),
    ),
    "x",
    "bars on a time axis",
  );
});

it("inferDiscrete — bars beside a swarm stand across its value axis", () => {
  const bars = new Plot().data(rows).x("value").y("value").shape("Bar");
  // With no circles, the swarm is off, and the bars stand on x.
  assert.strictEqual(inferDiscrete(bars.swarm(true)), "x");
  assert.strictEqual(inferDiscrete(bars.swarm("x")), "x");
  const mixed = new Plot()
    .data(rows)
    .x("value")
    .y("value")
    .shape(d => (d.id === "b" ? "Bar" : "Circle"));
  assert.strictEqual(inferDiscrete(mixed.swarm(true)), "x");
  assert.strictEqual(inferDiscrete(mixed.swarm("y")), "x");
  assert.strictEqual(inferDiscrete(mixed.swarm("x")), "y");
});

it("resolveDiscrete — notes the inferred axis; the setting wins at once", () => {
  const scatter = new Scatter().data(rows).x("fruit").y("value");
  resolveDiscrete(scatter);
  assert.strictEqual(scatter._discrete, "x");
  assert.strictEqual(vizDiscrete(scatter), "x");
  assert.strictEqual(scatter.discrete(), "x", "discrete() reads it");
  assert.strictEqual(scatter.schema.discrete, undefined, "no setting made");
  // A setting made after the draw wins before the next one.
  scatter.discrete("y");
  assert.strictEqual(vizDiscrete(scatter), "y");
  resolveDiscrete(scatter);
  assert.strictEqual(scatter._discrete, undefined, "nothing inferred");
  scatter.discrete(undefined).x("value");
  resolveDiscrete(scatter);
  assert.strictEqual(vizDiscrete(scatter), undefined, "nothing to infer");
  // Bars with no baseline grow from 0.
  const bars = new Plot().data(rows).x("value").y("value").shape("Bar");
  resolveDiscrete(bars);
  assert.strictEqual(bars._shapeBaseline, 0);
  resolveDiscrete(bars.baseline(5));
  assert.strictEqual(bars._shapeBaseline, undefined, "the user's baseline");
  // Charts that set discrete themselves keep it, whatever their values.
  for (const Chart of [LinePlot, BoxWhisker, Marimekko, Pareto, Waterfall]) {
    const viz = new Chart().data(rows).x("value").y("fruit");
    resolveDiscrete(viz);
    assert.strictEqual(viz._discrete, undefined, Chart.name);
    assert.strictEqual(vizDiscrete(viz), "x", Chart.name);
  }
  const pyramid = new Pyramid().data(rows).x("fruit").y("value");
  resolveDiscrete(pyramid);
  assert.strictEqual(vizDiscrete(pyramid), "y", "Pyramid");
  // A BarChart stands its bars on the axis of text values, else on x.
  const barChart = new BarChart().data(rows).x("value").y("fruit");
  assert.strictEqual(barChart.discrete(), undefined, "unset before a draw");
  resolveDiscrete(barChart);
  assert.strictEqual(vizDiscrete(barChart), "y", "text on y lays bars along x");
  assert.strictEqual(barChart.discrete(), "y", "discrete() reads it");
  assert.strictEqual(barChart.schema.discrete, undefined, "no setting made");
  resolveDiscrete(barChart.x("fruit").y("value"));
  assert.strictEqual(vizDiscrete(barChart), "x", "text on x");
  resolveDiscrete(barChart.x("value"));
  assert.strictEqual(vizDiscrete(barChart), "x", "numbers on both axes");
  resolveDiscrete(barChart.x("fruit").discrete("y"));
  assert.strictEqual(vizDiscrete(barChart), "y", "the setting wins");
});

it("discrete() — the setting, else the axis the last draw inferred", () => {
  const viz = new BarChart().data(rows).x("value").y("fruit");
  resolveDiscrete(viz);
  assert.strictEqual(viz.discrete(), "y");
  // Numbers on y infer again at the next draw.
  resolveDiscrete(viz.y("value"));
  assert.strictEqual(viz.discrete(), "x", "flips back to x");
  // A setting wins, and a draw leaves it as set.
  viz.y("fruit").discrete("x");
  resolveDiscrete(viz);
  assert.strictEqual(viz.discrete(), "x");
  assert.strictEqual(viz.schema.discrete, "x");
  assert.strictEqual(viz._discrete, undefined, "nothing inferred");
  // RESET restores the unset default, and the next draw infers again.
  viz.discrete(RESET);
  assert.strictEqual(viz.schema.discrete, undefined);
  resolveDiscrete(viz);
  assert.strictEqual(viz.discrete(), "y");
  viz.config({discrete: "x"}).config({discrete: RESET});
  assert.strictEqual(viz.schema.discrete, undefined, "config() RESET");
  // config() reads the accessor, so it lists the inferred axis.
  resolveDiscrete(viz);
  assert.strictEqual(viz.config().discrete, "y");
  // A chart that sets its own axis restores it.
  const marimekko = new Marimekko().data(rows).discrete("y");
  marimekko.discrete(RESET);
  assert.strictEqual(marimekko.discrete(), "x", "Marimekko");
  marimekko.discrete(undefined).x("fruit");
  resolveDiscrete(marimekko);
  assert.strictEqual(marimekko.discrete(), "x", "inferred through its field");
  marimekko.x("value").y("fruit");
  resolveDiscrete(marimekko);
  assert.strictEqual(marimekko.discrete(), "y", "inferred through its field");
});

it("vizDiscrete — the setting, else the inferred axis", () => {
  assert.strictEqual(vizDiscrete({schema: {discrete: "y"}}), "y");
  assert.strictEqual(vizDiscrete({schema: {}, _discrete: "x"}), "x");
  assert.strictEqual(
    vizDiscrete({schema: {discrete: "y"}, _discrete: "x"}),
    "y",
  );
  assert.strictEqual(vizDiscrete({schema: {}}), undefined);
});
