import {it} from "vitest";
import assert from "assert";
import {captureWarnings} from "~test/helpers.js";
import {useJsdom} from "~test/jsdom.js";
import {Tooltip} from "../../index.ts";
import {
  chartMaxWidth,
  planTooltipChart,
  TOOLTIP_CHART_HEIGHT,
  TOOLTIP_CHART_NOTE_CLASS,
  TOOLTIP_CHART_WIDTH,
} from "../../src/components/tooltipChart.ts";
import {registerChart} from "../../src/charts/definition/chartRegistry.ts";

useJsdom();

/**
    A Tooltip's `chart`: a small chart drawn under its table, sized before
    the tooltip is placed, kept while the tooltip stays up, and torn down
    once it hides.
*/

/** A stand-in chart that records what it is given. */
class FakeChart {
  static made = [];
  constructor() {
    this.calls = [];
    FakeChart.made.push(this);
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

const box = tip =>
  (tip._portalEl ?? document.body).querySelector(".d3plus-tooltip-chart");

it("planTooltipChart: nothing without a chart, data, or a chart class", () => {
  const owner = (schema, data = [{id: 1}]) => ({
    _data: data,
    schema,
    _chartSlot: {},
    _chartWidth: 0,
  });
  assert.strictEqual(planTooltipChart(owner({chart: false})), undefined);
  assert.strictEqual(
    planTooltipChart(owner({chart: {type: FakeChart}}, [])),
    undefined,
  );
  const warnings = captureWarnings(() =>
    assert.strictEqual(
      planTooltipChart(owner({chart: {type: "NoSuchChart"}})),
      undefined,
    ),
  );
  assert.ok(warnings.some(w => w.includes("NoSuchChart")));
  assert.strictEqual(
    planTooltipChart(owner({chart: {type: FakeChart, config: () => false}})),
    undefined,
  );
});

it("planTooltipChart draws the host's rows behind the hovered row, at the default size, in its color", () => {
  const d = {id: "a"};
  const rows = [{id: "a", year: 1}];
  const spec = {type: FakeChart, config: {x: "year"}};
  const host = {name: "host"};
  const owner = {
    _data: [d],
    schema: {chart: spec, background: () => "#123456"},
    _chartSlot: {},
    _chartWidth: 0,
    _chartHost: {
      rows: () => rows,
      inherited: () => ({renderer: "canvas", theme: "dark", locale: "en-US"}),
      color: () => "#ff0000",
      viz: host,
    },
  };
  const plan = planTooltipChart(owner);
  assert.strictEqual(plan.Chart, FakeChart);
  assert.strictEqual(plan.data, rows);
  assert.strictEqual(plan.auto, true, "sized by the tooltip");
  assert.strictEqual(plan.width, TOOLTIP_CHART_WIDTH);
  assert.strictEqual(plan.height, TOOLTIP_CHART_HEIGHT);
  assert.strictEqual(TOOLTIP_CHART_HEIGHT, 120);
  const {color, ...inherited} = plan.inherited;
  assert.deepStrictEqual(inherited, {
    renderer: "canvas",
    theme: {base: "dark", background: "#123456"},
    locale: "en-US",
  });
  assert.strictEqual(color(rows[0]), "#ff0000", "the hovered mark's color");
  assert.deepStrictEqual(plan.key, [
    FakeChart,
    owner.schema.chart,
    d,
    "#ff0000",
    ...rows,
  ]);

  // A config function gets {d, i, rows, viz}.
  let args;
  spec.config = a => ((args = a), {x: "year"});
  planTooltipChart(owner);
  assert.deepStrictEqual(args, {d, i: 0, rows, viz: host});

  // A config's own color wins, as does a colorScale.
  spec.config = {color: "kind"};
  assert.strictEqual(planTooltipChart(owner).inherited.color, undefined);
  spec.config = {colorScale: "value"};
  assert.strictEqual(planTooltipChart(owner).inherited.color, undefined);

  // Colors set for one render win, then clear.
  spec.config = {};
  owner._chartColors = {color: "#00ff00"};
  assert.strictEqual(
    planTooltipChart(owner).inherited.color(rows[0]),
    "#00ff00",
  );
  assert.strictEqual(owner._chartColors, undefined);

  // No rows draw no chart.
  owner._chartRows = [];
  assert.strictEqual(planTooltipChart(owner), undefined);

  // Rows set for one render win, then clear.
  const preset = [{id: "b"}];
  owner._chartRows = preset;
  assert.strictEqual(planTooltipChart(owner).data, preset);
  assert.strictEqual(owner._chartRows, undefined);
  assert.strictEqual(planTooltipChart(owner).data, rows);

  // The config's own size.
  spec.config = {width: 320, height: 90};
  const sized = planTooltipChart(owner);
  assert.strictEqual(sized.auto, false);
  assert.strictEqual(sized.width, 320);
  assert.strictEqual(sized.height, 90);
});

it("chartMaxWidth widens the first tooltip's max-width to its chart", () => {
  assert.strictEqual(chartMaxWidth({_chartWidth: 0}, "300px", 0), "300px");
  assert.strictEqual(chartMaxWidth({_chartWidth: 400}, "300px", 1), "300px");
  assert.strictEqual(
    chartMaxWidth({_chartWidth: 400}, "300px", 0),
    "max(300px, 400px)",
  );
  assert.strictEqual(
    chartMaxWidth({_chartWidth: 400}, 250, 0),
    "max(250px, 400px)",
  );
  assert.strictEqual(chartMaxWidth({_chartWidth: 400}, "none", 0), "none");
});

it("Tooltip draws its chart under the table, keeps it while shown, and tears it down on hide", () => {
  FakeChart.made = [];
  const d = {id: "a", title: "Alpha"};
  const tip = new Tooltip()
    .data([d])
    .tbody([["Value", "1"]])
    .chart({type: FakeChart, config: {height: 80}})
    .render();
  const el = box(tip);
  assert.ok(el, "the chart's box is there");
  assert.strictEqual(el.previousElementSibling.tagName, "TABLE");
  assert.strictEqual(el.style.display, "block");
  assert.strictEqual(el.style.width, "auto", "as wide as the tooltip");
  assert.strictEqual(el.style.height, "80px");
  assert.strictEqual(tip._chartWidth, 0, "a default width doesn't widen it");
  assert.strictEqual(FakeChart.made.length, 1);
  const chart = FakeChart.made[0];
  assert.strictEqual(chart.node.parentNode, el);
  assert.strictEqual(chart.node.style.position, "absolute");
  // A standalone tooltip's chart draws the hovered row.
  assert.deepStrictEqual(
    chart.calls.find(c => c[0] === "data"),
    ["data", [d]],
  );

  // Re-rendering the same row leaves the chart alone.
  const count = chart.calls.length;
  tip.render();
  assert.strictEqual(chart.calls.length, count);
  assert.strictEqual(FakeChart.made.length, 1);

  // Another row redraws the same chart.
  tip.data([{id: "b"}]).render();
  assert.strictEqual(FakeChart.made.length, 1);
  assert.ok(chart.calls.length > count);
  assert.strictEqual(chart.node.parentNode, box(tip));

  tip.data([]).render();
  assert.ok(chart.destroyed);
  assert.strictEqual(tip._chartSlot.chart, undefined);
});

it("Tooltip hides the chart's box without a chart", () => {
  const tip = new Tooltip().data([{id: "a"}]).render();
  assert.strictEqual(box(tip).style.display, "none");
  assert.strictEqual(tip._chartWidth, 0);
  tip.chart({type: FakeChart, config: {width: 400}}).render();
  assert.strictEqual(box(tip).style.display, "block");
  assert.strictEqual(box(tip).style.width, "400px");
  assert.strictEqual(tip._chartWidth, 400, "a width it sets widens it");
  tip.chart(false).render();
  assert.strictEqual(box(tip).style.display, "none");
  assert.strictEqual(tip._chartSlot.chart, undefined);
  tip.data([]).render();
});

it("planTooltipChart draws the hovered mark's default only while chart is unset", () => {
  registerChart("FakeDefault", FakeChart);
  const d = {id: "a"};
  const rows = [{id: "a", year: 1}];
  const drawn = {
    type: "FakeDefault",
    config: {x: "period"},
    data: [{value: 1}],
    height: 90,
    note: "+ 2 more",
    key: ["sparkline", d, ...rows],
  };
  let asked = 0;
  const owner = (chart, colors) => ({
    _data: [d],
    schema: {chart},
    _chartSlot: {},
    _chartWidth: 0,
    _chartColors: colors,
    _chartDefault: () => (asked++, drawn),
    _chartHost: {
      rows: () => rows,
      inherited: () => ({renderer: "svg"}),
      color: () => "#ff0000",
    },
  });
  const unset = owner(undefined);
  const plan = planTooltipChart(unset);
  assert.strictEqual(plan.Chart, FakeChart);
  assert.strictEqual(plan.config, drawn.config);
  assert.strictEqual(plan.data, drawn.data);
  assert.strictEqual(plan.height, 90);
  assert.strictEqual(plan.note, "+ 2 more");
  assert.strictEqual(plan.auto, true, "as wide as the tooltip");
  assert.strictEqual(plan.inherited.color({}), "#ff0000", "the mark's color");
  assert.deepStrictEqual(plan.key, [FakeChart, ...drawn.key, "#ff0000"]);
  assert.strictEqual(unset._chartDefault, undefined, "lasts one render");
  assert.strictEqual(planTooltipChart(unset), undefined);
  // The render's own colors win.
  assert.strictEqual(
    planTooltipChart(owner(undefined, {color: "#00ff00"})).inherited.color({}),
    "#00ff00",
  );

  // `false` turns it off; the user's own chart replaces it.
  asked = 0;
  assert.strictEqual(planTooltipChart(owner(false)), undefined);
  const own = planTooltipChart(owner({type: FakeChart, config: {y: "v"}}));
  assert.deepStrictEqual(own.config, {y: "v"});
  assert.strictEqual(own.data, rows);
  assert.strictEqual(asked, 0, "the default is never worked out");

  // No default for the mark, or a type that names no chart, draws none.
  const empty = owner(undefined);
  empty._chartDefault = () => undefined;
  assert.strictEqual(planTooltipChart(empty), undefined);
  const unknown = owner(undefined);
  unknown._chartDefault = () => ({...drawn, type: "NoSuchChart"});
  assert.strictEqual(planTooltipChart(unknown), undefined);
});

it("Tooltip shows a default chart's line of text under it, and drops it after", () => {
  registerChart("FakeDefault", FakeChart);
  const tip = new Tooltip().data([{id: "a"}]);
  const drawn = {
    type: "FakeDefault",
    config: {},
    data: [{value: 1}],
    height: 60,
    note: "+ 4 more",
    key: ["members"],
  };
  tip._chartDefault = () => drawn;
  tip.render();
  const note = box(tip).querySelector(`.${TOOLTIP_CHART_NOTE_CLASS}`);
  assert.strictEqual(note.textContent, "+ 4 more");
  assert.strictEqual(note.style.top, "60px", "under the chart");
  assert.strictEqual(box(tip).style.height, "76px", "the box holds both");
  tip._chartDefault = () => ({...drawn, note: undefined});
  tip.render();
  assert.strictEqual(
    box(tip).querySelector(`.${TOOLTIP_CHART_NOTE_CLASS}`),
    null,
  );
  assert.strictEqual(box(tip).style.height, "60px");
  tip.data([]).render();
});
