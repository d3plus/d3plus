import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {registerChart} from "../../src/charts/definition/chartRegistry.ts";
import {
  destroyNestedChart,
  drawNestedChart,
  inheritedConfig,
  NESTED_CHART_DEFAULTS,
  nestedChartClass,
  nestedChartConfig,
  nestedChartSpec,
  nestedSize,
  sameDrawKey,
  themeOnBackground,
  withNestedColor,
} from "../../src/charts/nested/nestedChart.ts";
import {
  colorNestedRows,
  nestedColorAccessor,
} from "../../src/charts/nested/nestedColor.ts";
import {
  rememberRolledRows,
  rolledRows,
} from "../../src/charts/nested/rolledRows.ts";
import {
  leafRows,
  rowsBehind,
  sourceRow,
} from "../../src/charts/nested/rowsBehind.ts";
import configPrep from "../../src/utils/configPrep.ts";

useJsdom();

/**
    The shared "small chart in a box" helpers: reading a `{type, config}`
    spec, resolving its config per row, drawing and reusing the chart in a
    slot, and the raw rows behind a drawn row.
*/

/** A stand-in chart that records what it is given. */
class FakeChart {
  constructor() {
    this.calls = [];
    this.schema = {};
    this._tooltipClass = {_portalEl: document.createElement("div")};
    document.body.appendChild(this._tooltipClass._portalEl);
  }
  select(node) {
    this.node = node;
    return this;
  }
  config(c) {
    this.calls.push(["config", c]);
    return this;
  }
  data(d) {
    this.calls.push(["data", d]);
    return this;
  }
  render() {
    this.calls.push(["render"]);
    return this;
  }
  destroy() {
    this.destroyed = true;
    return this;
  }
}
class OtherChart extends FakeChart {}

it("nestedChartClass reads a class or a registered name", () => {
  registerChart("NestedFake", FakeChart);
  assert.strictEqual(nestedChartClass("NestedFake"), FakeChart);
  assert.strictEqual(nestedChartClass(FakeChart), FakeChart);
  assert.strictEqual(nestedChartClass("NoSuchChart"), undefined);
  assert.strictEqual(nestedChartClass(4), undefined);
});

it("nestedChartSpec reads {type, config} and ignores anything else", () => {
  const fn = () => ({});
  assert.deepStrictEqual(nestedChartSpec({type: "LinePlot"}), {
    type: "LinePlot",
    config: undefined,
  });
  assert.strictEqual(nestedChartSpec({type: "Pie", config: fn}).config, fn);
  assert.deepStrictEqual(
    nestedChartSpec({type: FakeChart, config: {x: "year"}}).config,
    {x: "year"},
  );
  assert.strictEqual(
    nestedChartSpec({type: "Pie", config: 3}).config,
    undefined,
  );
  for (const v of [false, null, "LinePlot", {}, {type: 3}, [{type: "Pie"}]])
    assert.strictEqual(nestedChartSpec(v), undefined, JSON.stringify(v));
});

it("nestedChartConfig resolves an object or a function of {d, i, rows, viz}", () => {
  const d = {id: "a"};
  const rows = [{id: "a", year: 1}];
  const viz = {};
  const args = {d, i: 2, rows, viz};
  assert.deepStrictEqual(
    nestedChartConfig({type: "Pie", config: {x: 1}}, args),
    {x: 1},
  );
  assert.deepStrictEqual(nestedChartConfig({type: "Pie"}, args), {});
  let seen;
  const config = nestedChartConfig(
    {
      type: "Pie",
      config: (...given) => {
        seen = given;
        return {title: given[0].d.id};
      },
    },
    args,
  );
  assert.deepStrictEqual(config, {title: "a"});
  assert.strictEqual(seen.length, 1, "one argument");
  assert.strictEqual(seen[0], args);
  assert.strictEqual(
    nestedChartConfig({type: "Pie", config: () => false}, args),
    undefined,
  );
});

it("withNestedColor adds a color unless the config colors the chart", () => {
  const color = () => "red";
  assert.deepStrictEqual(withNestedColor({theme: "dark"}, {}, color), {
    theme: "dark",
    color,
  });
  assert.deepStrictEqual(withNestedColor(undefined, {}, color), {color});
  const inherited = {theme: "dark"};
  assert.strictEqual(
    withNestedColor(inherited, {color: "k"}, color),
    inherited,
  );
  assert.strictEqual(
    withNestedColor(inherited, {colorScale: "v"}, color),
    inherited,
  );
  assert.strictEqual(withNestedColor(inherited, {}, undefined), inherited);
});

it("colorNestedRows maps rows to a color", () => {
  const a = {id: 1},
    b = {id: 2};
  const map = colorNestedRows(new Map(), [a, b], "red");
  assert.strictEqual(map.get(a), "red");
  assert.strictEqual(map.get(b), "red");
  assert.strictEqual(colorNestedRows(new Map(), [a], undefined).size, 0);
});

it("nestedColorAccessor colors rows by their mark, else the one color", () => {
  assert.strictEqual(nestedColorAccessor(undefined), undefined);
  assert.strictEqual(nestedColorAccessor({}), undefined);
  assert.strictEqual(nestedColorAccessor({color: "red"})({id: 1}), "red");
  const a = {id: "a"},
    b = {id: "b"};
  const merged = {id: "ab"};
  rememberRolledRows(merged, [b, a]);
  const rows = new Map([
    [a, "red"],
    [b, "blue"],
  ]);
  const color = nestedColorAccessor({rows});
  assert.strictEqual(color(a), "red");
  assert.strictEqual(color({__d3plus__: true, data: b}), "blue");
  assert.strictEqual(
    color(merged),
    "blue",
    "a merged row takes its first row's",
  );
  assert.strictEqual(color({id: "z"}), "red", "anything else the first color");
  assert.strictEqual(
    color({id: "b", value: 12}),
    "blue",
    "a merge with no rows kept matches by its text fields",
  );
  assert.strictEqual(color({value: 12}), "red", "no text fields");
  assert.strictEqual(
    nestedColorAccessor({color: "green", rows})({id: "z"}),
    "green",
  );
});

it("nestedSize keeps a positive number, else the fallback", () => {
  assert.strictEqual(nestedSize(300, 240), 300);
  for (const v of [undefined, 0, -5, NaN, "300", null])
    assert.strictEqual(nestedSize(v, 240), 240, String(v));
});

it("sameDrawKey compares two keys item by item", () => {
  const a = {};
  assert.ok(sameDrawKey([a, 1, NaN], [a, 1, NaN]));
  assert.ok(!sameDrawKey([a, 1], [a, 2]));
  assert.ok(!sameDrawKey([a], [a, 1]));
  assert.ok(!sameDrawKey(undefined, [a]));
});

it("themeOnBackground paints a set theme on the box's background", () => {
  assert.deepStrictEqual(themeOnBackground("dark", "#333"), {
    base: "dark",
    background: "#333",
  });
  assert.deepStrictEqual(
    themeOnBackground({base: "light", text: "red"}, "#fff"),
    {
      base: "light",
      text: "red",
      background: "#fff",
    },
  );
  assert.strictEqual(themeOnBackground("auto", "#333"), "auto");
  assert.strictEqual(themeOnBackground(undefined, "#333"), undefined);
  assert.strictEqual(themeOnBackground("dark", undefined), "dark");
});

it("inheritedConfig gives a nested chart the outer chart's renderer, theme, and locale", () => {
  assert.deepStrictEqual(
    inheritedConfig({
      _renderer: "canvas",
      schema: {theme: "dark", locale: "fr-FR"},
    }),
    {renderer: "canvas", theme: "dark", locale: "fr-FR"},
  );
});

it("drawNestedChart draws into the slot's element, reuses it, and skips a repeated draw", () => {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  const slot = {};
  const rows = [{id: 1}];
  const draw = {
    Chart: FakeChart,
    config: {x: "year", width: 999},
    data: rows,
    width: 200,
    height: 100,
    inherited: {theme: "dark"},
    key: ["k"],
  };
  const chart = drawNestedChart(slot, parent, draw);
  assert.ok(chart instanceof FakeChart);
  assert.strictEqual(chart.node, slot.node);
  assert.strictEqual(slot.node.parentNode, parent);
  assert.strictEqual(slot.node.style.width, "200px");
  assert.strictEqual(slot.node.style.height, "100px");
  const [, config] = chart.calls[0];
  assert.strictEqual(config.tooltip, NESTED_CHART_DEFAULTS.tooltip);
  assert.strictEqual(config.legend, false);
  assert.strictEqual(config.duration, 0);
  assert.strictEqual(config.theme, "dark");
  assert.strictEqual(config.x, "year");
  assert.strictEqual(config.width, 200, "the resolved size wins");
  assert.deepStrictEqual(chart.calls[1], ["data", rows]);
  assert.deepStrictEqual(chart.calls[2], ["render"]);

  // The same key leaves the chart be.
  assert.strictEqual(drawNestedChart(slot, parent, draw), chart);
  assert.strictEqual(chart.calls.length, 3);

  // A new key redraws the same chart; a config's own `data` wins.
  const own = [{id: 2}];
  drawNestedChart(slot, parent, {...draw, config: {data: own}, key: ["j"]});
  assert.strictEqual(chart.calls.length, 6);
  assert.deepStrictEqual(chart.calls[4], ["data", own]);
  assert.ok(!("data" in chart.calls[3][1]));

  // Moving to another box moves the element.
  const other = document.createElement("div");
  drawNestedChart(slot, other, draw);
  assert.strictEqual(slot.node.parentNode, other);
  assert.strictEqual(slot.node.style.position, "relative");

  // An absolute draw takes its element out of the box's flow.
  drawNestedChart(slot, other, {...draw, absolute: true});
  assert.strictEqual(slot.node.style.position, "absolute");
  assert.strictEqual(slot.node.style.left, "0px");

  // Another class replaces the chart.
  const next = drawNestedChart(slot, parent, {...draw, Chart: OtherChart});
  assert.ok(chart.destroyed);
  assert.ok(next instanceof OtherChart);
  assert.notStrictEqual(next, chart);
});

it("destroyNestedChart tears the chart down and removes its elements", () => {
  const parent = document.createElement("div");
  const slot = {};
  const chart = drawNestedChart(slot, parent, {
    Chart: FakeChart,
    config: {},
    data: [],
    width: 10,
    height: 10,
  });
  const portal = chart._tooltipClass._portalEl;
  destroyNestedChart(slot);
  assert.ok(chart.destroyed);
  assert.strictEqual(parent.children.length, 0);
  assert.ok(!portal.isConnected);
  assert.deepStrictEqual(slot, {
    chart: undefined,
    node: undefined,
    drawn: undefined,
  });
  destroyNestedChart(slot);
});

it("rememberRolledRows keeps the rows a merged row stands for", () => {
  const merged = {id: "a", value: 3};
  const leaves = [
    {id: "a", value: 1},
    {id: "a", value: 2},
  ];
  rememberRolledRows(merged, leaves);
  assert.strictEqual(rolledRows(merged), leaves);
  assert.strictEqual(rolledRows({id: "a"}), undefined);
  assert.strictEqual(rolledRows(null), undefined);
  rememberRolledRows(null, leaves);
});

it("sourceRow unwraps a shape's wrappers", () => {
  const row = {id: 1};
  assert.strictEqual(
    sourceRow({__d3plus__: true, data: {__d3plus__: true, data: row}}),
    row,
  );
  assert.strictEqual(sourceRow(row), row);
});

it("leafRows: a row's rolled rows, else the row", () => {
  const a = {id: "a"},
    b = {id: "a"};
  const merged = {id: "a"};
  rememberRolledRows(merged, [a, b]);
  assert.deepStrictEqual(leafRows(merged), [a, b]);
  assert.deepStrictEqual(leafRows({__d3plus__: true, data: merged}), [a, b]);
  assert.deepStrictEqual(leafRows(a), [a]);
  assert.deepStrictEqual(leafRows(null), []);
});

it("rowsBehind: rolled rows, else rows sharing ids in the period, else the row", () => {
  const data = [
    {id: "a", year: 2019, value: 1},
    {id: "a", year: 2020, value: 2},
    {id: "b", year: 2020, value: 3},
    {id: "a", year: 2020, value: 4, hide: true},
  ];
  const viz = {
    _data: data,
    _ids: d => [d.id],
    schema: {
      filter: d => !d.hide,
      timeFilter: d => d.year === 2020,
    },
  };
  const merged = {id: "a", value: 3};
  rememberRolledRows(merged, [data[0], data[1]]);
  assert.deepStrictEqual(rowsBehind(viz, merged, 0), [data[0], data[1]]);
  assert.deepStrictEqual(rowsBehind(viz, {__d3plus__: true, data: merged}, 0), [
    data[0],
    data[1],
  ]);
  // Not merged: the period's rows sharing its ids, that pass the filter.
  assert.deepStrictEqual(rowsBehind(viz, {id: "a"}, 0), [data[1]]);
  // Every period with allTime, even for a merged row.
  assert.deepStrictEqual(rowsBehind(viz, merged, 0, true), [data[0], data[1]]);
  // No match: the row itself.
  const lone = {id: "z"};
  assert.deepStrictEqual(rowsBehind(viz, lone, 0), [lone]);
  assert.deepStrictEqual(rowsBehind({schema: {}}, lone, 0), [lone]);
  assert.deepStrictEqual(rowsBehind(viz, null, 0), []);
});

it("configPrep passes a tooltip's chart through as given", () => {
  const spec = {type: FakeChart, config: d => ({title: d.id})};
  const out = configPrep.call(
    {schema: {shapeConfig: {}}},
    {chart: spec, title: d => d.id},
  );
  assert.strictEqual(out.chart, spec);
  assert.notStrictEqual(out.title, undefined);
});
