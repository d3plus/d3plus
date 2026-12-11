import {it} from "vitest";
import assert from "assert";
import {captureWarnings} from "~test/helpers.js";
import {useJsdom} from "~test/jsdom.js";
import {Tooltip} from "../../index.ts";
import {
  chartMaxWidth,
  planTooltipChart,
  TOOLTIP_CHART_HEIGHT,
  TOOLTIP_CHART_WIDTH,
} from "../../src/components/tooltipChart.ts";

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

it("planTooltipChart draws the host's rows behind the hovered row, at the default size", () => {
  const d = {id: "a"};
  const rows = [{id: "a", year: 1}];
  const spec = {type: FakeChart, config: {x: "year"}};
  const owner = {
    _data: [d],
    schema: {chart: spec, background: () => "#123456"},
    _chartSlot: {},
    _chartWidth: 0,
    _chartHost: {
      rows: () => rows,
      inherited: () => ({renderer: "canvas", theme: "dark", locale: "en-US"}),
    },
  };
  const plan = planTooltipChart(owner);
  assert.strictEqual(plan.Chart, FakeChart);
  assert.strictEqual(plan.data, rows);
  assert.strictEqual(plan.width, TOOLTIP_CHART_WIDTH);
  assert.strictEqual(plan.height, TOOLTIP_CHART_HEIGHT);
  assert.deepStrictEqual(plan.inherited, {
    renderer: "canvas",
    theme: {base: "dark", background: "#123456"},
    locale: "en-US",
  });
  assert.deepStrictEqual(plan.key, [FakeChart, owner.schema.chart, d, ...rows]);

  // Rows set for one render win, then clear.
  const preset = [{id: "b"}];
  owner._chartRows = preset;
  assert.strictEqual(planTooltipChart(owner).data, preset);
  assert.strictEqual(owner._chartRows, undefined);
  assert.strictEqual(planTooltipChart(owner).data, rows);

  // The config's own size.
  spec.config = {width: 320, height: 90};
  const sized = planTooltipChart(owner);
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
  assert.strictEqual(el.style.width, `${TOOLTIP_CHART_WIDTH}px`);
  assert.strictEqual(el.style.height, "80px");
  assert.strictEqual(FakeChart.made.length, 1);
  const chart = FakeChart.made[0];
  assert.strictEqual(chart.node.parentNode, el);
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
  tip.chart({type: FakeChart}).render();
  assert.strictEqual(box(tip).style.display, "block");
  assert.strictEqual(tip._chartWidth, TOOLTIP_CHART_WIDTH);
  tip.chart(false).render();
  assert.strictEqual(box(tip).style.display, "none");
  assert.strictEqual(tip._chartSlot.chart, undefined);
  tip.data([]).render();
});
