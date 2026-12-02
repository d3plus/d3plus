import {it} from "vitest";
import assert from "assert";
import {
  dashboardLegendRule,
  ENTRY_KEY,
  entryAccessor,
  entryKey,
  entrySort,
  legendCharts,
  legendState,
  nestedSources,
  treeCharts,
} from "../../src/charts/Dashboard/dashboardLegend.ts";
import constant from "../../src/utils/constant.ts";

/** A stand-in chart: its legend setting, and a setter for it. */
function chart(name, legend = () => true) {
  const c = {name, schema: {legend}};
  c.legend = v => {
    c.schema.legend = typeof v === "function" ? v : constant(v);
    return c;
  };
  return c;
}

/** A stand-in dashboard holding `charts`. */
function dashboard(charts, schema = {}) {
  const d = chart("dashboard", schema.legend ?? (() => true));
  Object.assign(d.schema, schema);
  d._dashboard = {
    children: charts.map(c => ({chart: c})),
    legend: legendState(),
  };
  return d;
}

it("Dashboard: entryKey and entrySort compare entries by their text", () => {
  assert.strictEqual(entryKey("Asia"), "Asia");
  assert.strictEqual(entryKey(3), "3");
  assert.strictEqual(entryKey(new Date(5)), "5");
  const rows = ["Europe", "Americas", "Asia"].map(v => ({[ENTRY_KEY]: v}));
  assert.deepStrictEqual(
    rows.sort(entrySort).map(d => d[ENTRY_KEY]),
    ["Americas", "Asia", "Europe"],
  );
});

it("Dashboard: nestedSources picks nested dashboards whose legend is on, or those named", () => {
  const owns = [
    {legend: () => true, dashboard: false},
    {legend: () => true, dashboard: true},
    {legend: constant(false), dashboard: true},
  ];
  assert.deepStrictEqual(nestedSources(owns, undefined), [1]);
  assert.deepStrictEqual(nestedSources(owns, 0), [], "a chart named instead");
  assert.deepStrictEqual(nestedSources(owns, [1, 2]), [1]);
});

it("Dashboard: legendCharts hides the charts' legends, not a nested dashboard's", () => {
  const pie = chart("pie");
  const inner = dashboard([chart("bars")]);
  const outer = dashboard([pie, inner]);
  const {charts, nested} = legendCharts(outer);
  assert.deepStrictEqual(
    charts.map(c => c.chart.name),
    ["pie"],
  );
  assert.deepStrictEqual(
    nested.map(c => c.chart),
    [inner],
  );
  assert.strictEqual(
    pie.schema.legend(),
    false,
    "the pie's own legend is hidden",
  );
  assert.strictEqual(
    inner.schema.legend(),
    true,
    "the nested dashboard's isn't",
  );
  const off = dashboard([chart("pie")], {legend: constant(false)});
  assert.deepStrictEqual(legendCharts(off), {charts: [], nested: []});
});

it("Dashboard: treeCharts gathers a nested dashboard's charts, readying it first", () => {
  const bars = chart("bars"),
    lines = chart("lines");
  const inner = dashboard([bars, lines]);
  const outer = dashboard([chart("pie"), inner]);
  const readied = [];
  assert.deepStrictEqual(
    treeCharts(outer, d => readied.push(d)).map(c => c.name),
    ["pie", "bars", "lines"],
  );
  assert.deepStrictEqual(readied, [inner]);
  // A nested dashboard whose legend is off keeps its charts to itself.
  const quiet = dashboard([chart("bars")], {legend: constant(false)});
  assert.deepStrictEqual(
    treeCharts(dashboard([chart("pie"), quiet]), () => undefined).map(
      c => c.name,
    ),
    ["pie"],
  );
  // `legendChart` naming a chart leaves the nested dashboard out.
  assert.deepStrictEqual(
    treeCharts(
      dashboard([chart("pie"), dashboard([chart("x")])], {legendChart: 0}),
      () => undefined,
    ).map(c => c.name),
    ["pie"],
  );
});

it("Dashboard: dashboardLegendRule shows a lone entry only in a nested dashboard", () => {
  const viz = {
    _defaultLegend: (config, arr) => arr.length > 1,
    _dashboard: {legend: legendState()},
  };
  assert.strictEqual(dashboardLegendRule.call(viz, {}, [1]), false);
  assert.strictEqual(dashboardLegendRule.call(viz, {}, [1, 2]), true);
  viz._dashboard.legend.covered = new Set(["Asia"]);
  assert.strictEqual(dashboardLegendRule.call(viz, {}, [1]), true);
  assert.strictEqual(dashboardLegendRule.call(viz, {}, []), false);
});

it("Dashboard: entryAccessor ignores a color the chart's class sets itself", () => {
  const own = () => "#1c7ed6";
  const kpi = {
    schema: {color: own, groupBy: [d => d.metric]},
    _defaultConfig: () => ({color: own}),
  };
  assert.strictEqual(entryAccessor(kpi)({metric: "Revenue"}), "Revenue");
  kpi.schema.color = d => d.region;
  assert.strictEqual(entryAccessor(kpi)({region: "North"}), "North");
});
