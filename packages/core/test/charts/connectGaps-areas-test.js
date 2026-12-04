import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {AreaPlot, Plot, StackedArea} from "../../index.ts";
import {runStages} from "../../internal.ts";
import {
  lineGaps,
  areaGaps,
  zeroAreas,
} from "../../src/charts/Plot/connectGapsScene.ts";
import {
  computePlotAxisValues,
  formatPlotData,
} from "../../src/charts/Plot/pipeline.ts";

useJsdom();

/** An Area group's emit context over hand-made rows (x in tens of pixels). */
function emitCtx(setting, values, missingRows = [], Chart = AreaPlot) {
  const viz = new Chart()
    .connectGaps(setting)
    .shapeConfig({Area: {curve: "linear"}});
  return {
    viz,
    values,
    missingRows,
    shapeConfig: {x: d => d.x * 10, y: d => d.y},
  };
}

const row = (id, x, y, shape = "Area") => ({
  id,
  x,
  y,
  shape,
  data: {id, x, y},
  i: 0,
});

/** An Area's position accessors: x in tens of pixels, a baseline at 100. */
const accessors = {
  x: d => d.x * 10,
  x0: d => d.x * 10,
  x1: null,
  y: d => 100 - d.y,
  y0: () => 100,
  y1: d => 100 - d.y,
};

/** An Area node for a series, the way the Area shape computes it. */
const areaNode = (id, extra = {}) => ({
  type: "path",
  key: id,
  shapeType: "Area",
  d: "M0,0Z",
  transform: {x: 5, y: 0},
  interactionPoints: [{x: 0, y: 0, datum: {id}}],
  series: {keys: [1]},
  ...extra,
});

it("lineGaps: an Area group reads only its own missing rows", () => {
  const rows = [row("a", 1, 4), row("a", 3, 6)];
  const missing = [row("a", 2, null), row("a", 2, null, "Line")];
  const gaps = lineGaps(emitCtx("zero", rows, missing), "Area");
  assert.deepStrictEqual(
    gaps.series.get("a").filledRows.map(d => [d.x, d.y]),
    [
      [1, 4],
      [2, 0],
      [3, 6],
    ],
  );
  // A Line group skips the Area's null row.
  assert.strictEqual(lineGaps(emitCtx("zero", rows, [missing[0]])), null);
});

it("zeroAreas: redraws a gapped area through a point at zero at each missing step", () => {
  const rows = [row("a", 1, 4), row("a", 3, 6), row("b", 2, 9)];
  const gaps = lineGaps(emitCtx("zero", rows), "Area");
  const other = areaNode("b");
  const [a, b] = zeroAreas([areaNode("a"), other], gaps, accessors);
  // Top from left to right, then the baseline back, local to the transform.
  assert.strictEqual(a.d, "M5,96L15,100L25,94L25,100L15,100L5,100Z");
  assert.strictEqual(a.series, undefined, "no keyed morph");
  assert.deepStrictEqual(a.interactionPoints, [{x: 0, y: 0, datum: {id: "a"}}]);
  assert.strictEqual(b, other, "an area with no gap is left as is");
});

it("zeroAreas: a horizontal area runs to zero along x", () => {
  const rows = [row("a", 4, 1), row("a", 6, 3), row("b", 9, 2)];
  const ctx = emitCtx("zero", rows);
  ctx.viz.discrete("y");
  ctx.shapeConfig = {x: d => d.x, y: d => d.y * 10};
  const gaps = lineGaps(ctx, "Area");
  const [a] = zeroAreas([areaNode("a", {transform: {x: 0, y: 0}})], gaps, {
    x: d => d.x,
    x0: () => 0,
    x1: d => d.x,
    y: d => d.y * 10,
    y0: d => d.y * 10,
    y1: null,
  });
  assert.strictEqual(a.d, "M4,10L0,20L6,30L0,30L0,20L0,10Z");
});

it("areaGaps: zero runs only an unstacked area to zero", () => {
  const rows = [row("a", 1, 4), row("a", 3, 6), row("b", 2, 9)];
  const nodes = [areaNode("a")];
  const zeroed = areaGaps(emitCtx("zero", rows), nodes, accessors);
  assert.notStrictEqual(zeroed[0].d, "M0,0Z");
  [emitCtx(true, rows), emitCtx(false, rows)].forEach(ctx =>
    assert.strictEqual(areaGaps(ctx, nodes, accessors), nodes),
  );
  const stacked = areaGaps(
    emitCtx("zero", rows, [], StackedArea),
    nodes,
    accessors,
  );
  assert.deepStrictEqual(stacked, nodes, "a stack's outline is its own");
});

it("areaGaps: a stack's filler rows take no hover", () => {
  const node = areaNode("a", {
    interactionPoints: [
      {x: 0, y: 0, datum: {id: "a"}},
      {x: 10, y: 0, datum: {id: "a", gapFill: true}},
    ],
  });
  const [out] = areaGaps(emitCtx(true, [], [], StackedArea), [node], accessors);
  assert.deepStrictEqual(out.interactionPoints, [
    {x: 0, y: 0, datum: {id: "a"}},
  ]);
});

it("computePlotAxisValues: zero widens the value axis to 0 when an unstacked area skips a step", () => {
  const values = (data, connectGaps, stacked = false) => {
    const viz = new Plot()
      .data(data)
      .groupBy("id")
      .x("x")
      .y("y")
      .shape("Area")
      .stacked(stacked)
      .connectGaps(connectGaps);
    viz._preDraw();
    return runStages({viz}, [formatPlotData, computePlotAxisValues]).yData;
  };
  const gapped = [
    {id: "a", x: 1, y: 5},
    {id: "a", x: 2, y: null},
    {id: "a", x: 3, y: 8},
    {id: "b", x: 1, y: 6},
    {id: "b", x: 2, y: 7},
    {id: "b", x: 3, y: 9},
  ];
  assert.ok(values(gapped, "zero").includes(0));
  assert.ok(!values(gapped, true).includes(0));
  assert.ok(!values(gapped.slice(3), "zero").includes(0), "no gap");
  assert.ok(!values(gapped, "zero", true).includes(0), "a stack fills it");
});

it("formatPlotData: keeps each Area row it drops for a missing value", () => {
  const viz = new AreaPlot()
    .data([
      {id: "a", x: 1, y: 1},
      {id: "a", x: 2, y: null},
      {id: "a", x: 3, y: 3},
    ])
    .groupBy("id")
    .x("x")
    .y("y");
  viz._preDraw();
  const ctx = runStages({viz}, [formatPlotData]);
  assert.deepStrictEqual(
    ctx.plotMissingRows.map(d => [d.id, d.x, d.shape]),
    [["a", 2, "Area"]],
  );
});
