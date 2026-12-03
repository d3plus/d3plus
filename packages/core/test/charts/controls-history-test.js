import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {BarChart} from "../../index.ts";
import {
  setControlValue,
  syncControls,
  toggleControlOption,
} from "../../src/charts/drawSteps/controlsState.ts";
import {
  announceControl,
  controlAnnouncement,
  formatSlider,
} from "../../src/charts/drawSteps/controlsAnnounce.ts";
import {goBack} from "../../src/charts/drawSteps/backControl.ts";
import {
  isControlsEntry,
  isDrillEntry,
  latestDrillEntry,
  removeLatestDrillEntry,
} from "../../src/charts/viz/history.ts";
import {applyChartConfig} from "../../src/charts/Dashboard/dashboardCharts.ts";

useJsdom();

/**
    `controls` on the Back history, their announcements, and a Dashboard's
    controls applying over each chart's own config.
*/

const measure = {
  type: "buttons",
  label: "Measure",
  options: [
    {label: "Fast", config: {duration: 100}},
    {label: "Slow", value: "slow", config: {duration: 900}},
  ],
};
const regions = {
  type: "checkbox",
  label: "Regions",
  options: [{label: "Americas", value: "am"}, {label: "Asia"}],
};
const year = {
  type: "slider",
  label: "Year",
  min: 2000,
  max: 2010,
  format: v => `FY${v}`,
  config: () => ({}),
};

/** A chart that records its renders, with a live region to announce in. */
function chart(controls) {
  const viz = new BarChart().config({controls});
  viz.renders = 0;
  viz.render = () => {
    viz.renders++;
    return viz;
  };
  viz._keyboardNav = {live: document.createElement("span")};
  return viz;
}

const english = (text, locale, ...args) =>
  text.replace(/\{(\d+)\}/g, (m, i) => args[i]);

it("controlAnnouncement — a control's label and choice; a checkbox's options checked or unchecked", () => {
  assert.strictEqual(
    controlAnnouncement(measure, "Fast", "slow", english),
    "Measure: Slow",
  );
  assert.strictEqual(
    controlAnnouncement(year, 2000, 2004, english),
    "Year: FY2004",
  );
  assert.strictEqual(
    controlAnnouncement({type: "text", label: "Name"}, "", "ab", english),
    "Name: ab",
  );
  assert.strictEqual(
    controlAnnouncement(regions, [], ["am"], english),
    "Americas checked",
  );
  assert.strictEqual(
    controlAnnouncement(regions, ["am"], ["Asia"], english),
    "Asia checked, Americas unchecked",
  );
  const t = (text, locale, ...args) =>
    `[${text}]`.replace(/\{(\d+)\}/g, (m, i) => args[i]);
  assert.strictEqual(
    controlAnnouncement(measure, "Fast", "slow", t),
    "[Measure: Slow]",
    "read through translate",
  );
});

it("announceControl and formatSlider — written to the live region, when the chart (or a Dashboard's chart) has one", () => {
  const viz = chart([measure]);
  announceControl(viz, measure, "Fast", "slow");
  assert.strictEqual(viz._keyboardNav.live.textContent, "Measure: Slow");
  announceControl({schema: viz.schema}, measure, "slow", "Fast");
  const live = document.createElement("span");
  announceControl(
    {
      schema: viz.schema,
      _dashboard: {children: [{chart: {}}, {chart: {_keyboardNav: {live}}}]},
    },
    measure,
    "Fast",
    "slow",
  );
  assert.strictEqual(
    live.textContent,
    "Measure: Slow",
    "a Dashboard announces through its first chart with a live region",
  );
  assert.strictEqual(formatSlider(year, 2004), "FY2004");
  assert.strictEqual(formatSlider(measure, 3), "3");
});

it("setControlValue — announces each change and puts the earlier value on the Back history", () => {
  const viz = chart([measure, regions]);
  syncControls(viz);
  setControlValue(viz, 0, "slow");
  assert.strictEqual(viz._keyboardNav.live.textContent, "Measure: Slow");
  toggleControlOption(viz, 1, "am", true);
  assert.strictEqual(viz._keyboardNav.live.textContent, "Americas checked");
  assert.deepStrictEqual(viz._history, [
    {kind: "controls", index: 0, value: "Fast"},
    {kind: "controls", index: 1, option: "am", value: []},
  ]);
  setControlValue(viz, 0, "Fast", false);
  assert.strictEqual(
    viz._history.length,
    2,
    "Back's own change isn't recorded",
  );
});

it("setControlValue — changes in a row to one control are one Back step; another control, or a legend step, starts a new one", () => {
  const viz = chart([measure, year, regions]);
  syncControls(viz);
  setControlValue(viz, 1, 2002);
  setControlValue(viz, 1, 2005);
  setControlValue(viz, 1, 2007);
  assert.deepStrictEqual(viz._history, [
    {kind: "controls", index: 1, value: 2000},
  ]);
  setControlValue(viz, 0, "slow");
  setControlValue(viz, 1, 2009);
  assert.strictEqual(viz._history.length, 3, "a different control in between");
  viz._history.push({kind: "legend", hidden: [], solo: []});
  setControlValue(viz, 1, 2010);
  assert.strictEqual(viz._history.length, 5, "a legend step in between");
  viz._history.length = 3;
  goBack(viz);
  assert.strictEqual(viz._controls.values[1], 2007, "Back to before the run");
  goBack(viz);
  goBack(viz);
  assert.strictEqual(viz._controls.values[1], 2000);
  assert.strictEqual(viz._controls.values[0], "Fast");
});

it("setControlValue — a run that ends where it started is dropped, so Back undoes the change before it", () => {
  const viz = chart([measure, year]);
  syncControls(viz);
  setControlValue(viz, 0, "slow");
  setControlValue(viz, 1, 2004);
  setControlValue(viz, 1, 2000);
  assert.deepStrictEqual(viz._history, [
    {kind: "controls", index: 0, value: "Fast"},
  ]);
  goBack(viz);
  assert.strictEqual(viz._controls.values[0], "Fast");
  assert.strictEqual(viz._history.length, 0);
});

it("setControlValue — each checkbox option is a run of its own", () => {
  const viz = chart([regions]);
  syncControls(viz);
  toggleControlOption(viz, 0, "am", true);
  toggleControlOption(viz, 0, "Asia", true);
  assert.deepStrictEqual(viz._history, [
    {kind: "controls", index: 0, option: "am", value: []},
    {kind: "controls", index: 0, option: "Asia", value: ["am"]},
  ]);
  toggleControlOption(viz, 0, "Asia", false);
  assert.strictEqual(viz._history.length, 1, "Asia on, off: dropped");
  toggleControlOption(viz, 0, "am", false);
  assert.strictEqual(viz._history.length, 0, "Americas back off: dropped too");
  toggleControlOption(viz, 0, "am", true);
  toggleControlOption(viz, 0, "am", false);
  toggleControlOption(viz, 0, "am", true);
  assert.deepStrictEqual(
    viz._history,
    [{kind: "controls", index: 0, option: "am", value: []}],
    "Americas on, off, on: one run, from before its first toggle",
  );
  toggleControlOption(viz, 0, "Asia", true);
  setControlValue(viz, 0, []);
  assert.strictEqual(
    viz._history.length,
    3,
    "a change to several options is a step of its own",
  );
  goBack(viz);
  assert.deepStrictEqual(viz._controls.values[0], ["am", "Asia"]);
  goBack(viz);
  assert.deepStrictEqual(viz._controls.values[0], ["am"]);
  goBack(viz);
  assert.deepStrictEqual(viz._controls.values[0], []);
});

it("setControlValue — a control with history: false stays off the Back history, still announced", () => {
  const quiet = {...measure, history: false};
  const viz = chart([quiet, regions]);
  syncControls(viz);
  setControlValue(viz, 0, "slow");
  assert.strictEqual(viz._keyboardNav.live.textContent, "Measure: Slow");
  assert.strictEqual(viz._history?.length ?? 0, 0);
  toggleControlOption(viz, 1, "am", true);
  setControlValue(viz, 0, "Fast");
  assert.deepStrictEqual(viz._history, [
    {kind: "controls", index: 1, option: "am", value: []},
  ]);
});

it("goBack — puts the control's earlier value back, announced, and redraws", () => {
  const viz = chart([measure, regions]);
  syncControls(viz);
  setControlValue(viz, 0, "slow");
  toggleControlOption(viz, 1, "Asia", true);
  const renders = viz.renders;
  goBack(viz);
  assert.deepStrictEqual(viz._controls.values[1], []);
  assert.strictEqual(viz._keyboardNav.live.textContent, "Asia unchecked");
  goBack(viz);
  assert.strictEqual(viz._controls.values[0], "Fast");
  assert.strictEqual(viz.duration(), 100);
  assert.strictEqual(viz._history.length, 0);
  assert.strictEqual(viz.renders, renders + 2);
});

it("syncControls — a new controls list drops the old one's steps from the Back history", () => {
  const viz = chart([measure]);
  syncControls(viz);
  setControlValue(viz, 0, "slow");
  viz._history.unshift({depth: 1});
  viz.controls([regions]);
  syncControls(viz);
  assert.deepStrictEqual(viz._history, [{depth: 1}]);
});

it("isControlsEntry, isDrillEntry, and latestDrillEntry — controls steps aren't drill-downs", () => {
  const drill = {depth: 1};
  const controls = {kind: "controls", index: 0, value: "a"};
  const legend = {kind: "legend", hidden: [], solo: []};
  assert.ok(isControlsEntry(controls) && !isControlsEntry(drill));
  assert.ok(isDrillEntry(drill) && isDrillEntry({kind: "drill", depth: 0}));
  assert.ok(!isDrillEntry(controls) && !isDrillEntry(legend));
  const history = [drill, controls, legend];
  assert.strictEqual(latestDrillEntry(history), drill);
  assert.strictEqual(removeLatestDrillEntry(history), drill);
  assert.deepStrictEqual(history, [controls, legend]);
});

it("Dashboard controls — `chartConfig` collects apart from the dashboard's own config", () => {
  const viz = chart([
    {
      type: "buttons",
      label: "Measure",
      options: [
        {label: "A", config: {chartConfig: {y: "a"}, title: "A"}},
        {label: "B", config: {chartConfig: {y: "b"}}},
      ],
    },
    {
      type: "checkbox",
      label: "Style",
      options: [{label: "Wide", config: {chartConfig: {y: "w", x: "w"}}}],
    },
  ]);
  viz._dashboard = {};
  syncControls(viz);
  assert.deepStrictEqual(viz._controlsChartConfig, {y: "a"});
  assert.strictEqual(viz.schema.chartConfig, undefined);
  setControlValue(viz, 0, "B");
  assert.deepStrictEqual(viz._controlsChartConfig, {y: "b"});
  toggleControlOption(viz, 1, "Wide", true);
  assert.deepStrictEqual(
    viz._controlsChartConfig,
    {y: "w", x: "w"},
    "merged in control order",
  );
});

it("applyChartConfig — the dashboard controls' config applies over the chart's own", () => {
  const calls = [];
  const child = {chart: {config: c => calls.push(c)}, config: {y: "own"}};
  const inherited = {renderer: "svg"};
  applyChartConfig(child, inherited, undefined, {y: "a"});
  assert.deepStrictEqual(calls, [inherited, {y: "own"}, {y: "a"}]);
  applyChartConfig(child, inherited, undefined, child.applied.controls);
  assert.strictEqual(calls.length, 3, "unchanged");
  applyChartConfig(child, inherited, undefined, {y: "b"});
  assert.deepStrictEqual(calls.slice(3), [inherited, {y: "own"}, {y: "b"}]);
  assert.strictEqual(child.dirty, true);
});
