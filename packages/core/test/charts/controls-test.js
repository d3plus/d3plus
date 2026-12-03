import {it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";
import {useJsdom} from "~test/jsdom.js";
import {BarChart, Treemap} from "../../index.ts";
import {
  chartControls,
  combineFilters,
  controlPatch,
  controlPosition,
  controlsRowFilter,
  controlValue,
  currentControlValue,
  initialControlValue,
  optionKey,
  passControlsFilter,
  placedControls,
  setControlValue,
  sliderRange,
  syncControls,
  toggleControlOption,
} from "../../src/charts/drawSteps/controlsState.ts";
import {
  controlMenuHtml,
  controlPanelHtml,
  estimatedControlWidth,
  syncControlsDom,
} from "../../src/charts/drawSteps/controlsMarkup.ts";
import {
  controlsContribution,
  controlsEvents,
} from "../../src/charts/drawSteps/controlsEvents.ts";
import {dataFilter} from "../../src/charts/pipeline/preDrawData.ts";
import {formatSlider} from "../../src/charts/drawSteps/controlsAnnounce.ts";

useJsdom();

/**
    `controls`: their values and the config they merge into the chart
    (`controlsState.ts`), their markup and its sync with those values
    (`controlsMarkup.ts`), and their handlers (`controlsEvents.ts`).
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
  options: [
    {label: "A", config: {filter: d => d.r === "A", hoverDistance: 5}},
    {label: "B", config: {filter: d => d.r === "B"}},
  ],
};
const year = {
  type: "slider",
  label: "Year",
  min: 2000,
  max: 2010,
  step: 2,
  config: v => ({filter: d => d.year === v}),
};
const text = {
  type: "text",
  label: "Name",
  placeholder: "Type…",
  config: t => ({filter: d => d.name.includes(t)}),
};
const choose = {
  type: "select",
  label: "Choose",
  options: [
    {label: "One", value: 1, config: {detectResizeDelay: 1}},
    {label: "Two", value: 2, config: {detectResizeDelay: 2}},
  ],
};

/** A chart that records its renders instead of drawing. */
function chart(controls, Chart = BarChart) {
  const viz = new Chart().config({controls});
  viz.renders = 0;
  viz.render = () => {
    viz.renders++;
    return viz;
  };
  return viz;
}

it("chartControls — the entries naming a known type", () => {
  const viz = new BarChart().controls([measure, null, {type: "nope"}, text]);
  assert.deepStrictEqual(chartControls(viz), [measure, text]);
  assert.deepStrictEqual(chartControls(new BarChart()), []);
});

it("controlPosition and placedControls — a control's own position, then controlsConfig's, then the menu", () => {
  const viz = new BarChart().controls([
    measure,
    {...text, position: "top-left"},
    {...year, position: "bad"},
  ]);
  assert.strictEqual(controlPosition(viz, measure), "menu");
  assert.deepStrictEqual(placedControls(viz, "menu"), [0, 2]);
  assert.deepStrictEqual(placedControls(viz, "top-left"), [1]);
  viz.controlsConfig({position: "top-right"});
  assert.deepStrictEqual(placedControls(viz, "top-right"), [0, 2]);
  assert.deepStrictEqual(placedControls(viz, "menu"), []);
  viz._ssr = true;
  assert.deepStrictEqual(
    placedControls(viz, "top-right"),
    [],
    "not on a server",
  );
});

it("optionKey and sliderRange — an option's value or label; a slider's defaults", () => {
  assert.strictEqual(optionKey(measure.options[0]), "Fast");
  assert.strictEqual(optionKey(measure.options[1]), "slow");
  assert.deepStrictEqual(sliderRange(year), {min: 2000, max: 2010, step: 2});
  assert.deepStrictEqual(sliderRange({type: "slider", label: "x"}), {
    min: 0,
    max: 100,
    step: 1,
  });
  assert.deepStrictEqual(sliderRange({...year, max: 1990, step: -1}), {
    min: 2000,
    max: 2000,
    step: 1,
  });
});

it("controlValue and initialControlValue — made valid for each type", () => {
  assert.strictEqual(initialControlValue(measure), "Fast", "the first option");
  assert.strictEqual(controlValue(measure, "slow"), "slow");
  assert.strictEqual(
    controlValue(measure, "Slow"),
    "Fast",
    "a key, not a label",
  );
  assert.strictEqual(controlValue(choose, "2"), 2, "text names a number key");
  assert.deepStrictEqual(initialControlValue(regions), []);
  assert.deepStrictEqual(controlValue(regions, ["B", "A", "Z"]), ["A", "B"]);
  assert.deepStrictEqual(controlValue(regions, "B"), ["B"]);
  assert.strictEqual(initialControlValue(year), 2000);
  assert.strictEqual(controlValue(year, 2050), 2010);
  assert.strictEqual(controlValue(year, "2004"), 2004);
  assert.strictEqual(controlValue(year, "x"), 2000);
  assert.strictEqual(initialControlValue(text), "");
  assert.strictEqual(controlValue(text, 5), "5");
});

it("combineFilters — every filter, or any, of a list", () => {
  const even = d => d % 2 === 0;
  const big = d => d > 5;
  assert.strictEqual(combineFilters([undefined], "all"), undefined);
  assert.strictEqual(combineFilters([even, undefined], "all"), even);
  const all = combineFilters([even, big], "all");
  const any = combineFilters([even, big], "any");
  assert.deepStrictEqual(
    [2, 7, 8, 3].map(d => all(d)),
    [false, false, true, false],
  );
  assert.deepStrictEqual(
    [2, 7, 8, 3].map(d => any(d)),
    [true, true, true, false],
  );
});

it("controlPatch — the option's config, checked options merged with OR'd filters, a function's config", () => {
  assert.deepStrictEqual(controlPatch(measure, "slow"), {
    config: {duration: 900},
  });
  assert.deepStrictEqual(controlPatch(measure, "none"), {config: {}});
  const none = controlPatch(regions, []);
  assert.deepStrictEqual(none.config, {});
  assert.strictEqual(none.filter, undefined);
  const both = controlPatch(regions, ["A", "B"]);
  assert.deepStrictEqual(both.config, {hoverDistance: 5});
  assert.deepStrictEqual(
    [{r: "A"}, {r: "B"}, {r: "C"}].map(d => both.filter(d)),
    [true, true, false],
  );
  const slider = controlPatch(year, 2004);
  assert.deepStrictEqual(slider.config, {});
  assert.ok(slider.filter({year: 2004}) && !slider.filter({year: 2006}));
  assert.ok(controlPatch(text, "ab").filter({name: "cabin"}));
});

it("syncControls — a new controls list merges each control's first value into the chart", () => {
  const viz = chart([{...measure, value: "slow"}, choose, year]);
  syncControls(viz);
  assert.strictEqual(viz.duration(), 900);
  assert.strictEqual(viz.detectResizeDelay(), 1);
  assert.deepStrictEqual(viz._controls.values, ["slow", 1, 2000]);
  assert.ok(
    viz._controlsFilter({year: 2000}) && !viz._controlsFilter({year: 2002}),
  );
  viz.duration(0);
  syncControls(viz);
  assert.strictEqual(viz.duration(), 0, "the same list again changes nothing");
  viz.controls([measure]);
  syncControls(viz);
  assert.strictEqual(viz.duration(), 100, "a new list sets up again");
  assert.strictEqual(viz._controlsFilter, undefined);
  assert.strictEqual(viz.renders, 0, "setting up never draws");
});

it("setControlValue — merges the new value's config and redraws; the same value does nothing", () => {
  const viz = chart([measure, choose]);
  syncControls(viz);
  setControlValue(viz, 0, "slow");
  assert.strictEqual(viz.duration(), 900);
  assert.strictEqual(viz.renders, 1);
  setControlValue(viz, 0, "slow");
  assert.strictEqual(viz.renders, 1);
  assert.strictEqual(currentControlValue(viz, 0), "slow");
  assert.strictEqual(currentControlValue(viz, 1), 1);
  assert.strictEqual(currentControlValue(viz, 5), undefined);
  setControlValue(viz, 9, "x");
  assert.strictEqual(viz.renders, 1, "no such control");
});

it("setControlValue — a checkbox puts back the keys no checked option sets", () => {
  const viz = chart([regions]);
  viz.hoverDistance(40);
  syncControls(viz);
  toggleControlOption(viz, 0, "A", true);
  assert.strictEqual(viz.hoverDistance(), 5);
  toggleControlOption(viz, 0, "B", true);
  assert.deepStrictEqual(currentControlValue(viz, 0), ["A", "B"]);
  assert.strictEqual(viz.hoverDistance(), 5);
  toggleControlOption(viz, 0, "A", false);
  assert.strictEqual(viz.hoverDistance(), 40, "back to its earlier value");
  assert.ok(viz._controlsFilter({r: "B"}) && !viz._controlsFilter({r: "A"}));
  toggleControlOption(viz, 0, "B", false);
  assert.strictEqual(viz._controlsFilter, undefined);
});

it("controlsRowFilter, dataFilter, and passControlsFilter — on top of the chart's filter, and down a Dashboard", () => {
  const viz = chart([year]);
  viz.filter(d => d.year > 2001);
  syncControls(viz);
  setControlValue(viz, 0, 2004);
  const filter = dataFilter(viz);
  assert.deepStrictEqual(
    [{year: 2000}, {year: 2004}, {year: 2006}].map(d => filter(d, 0)),
    [false, true, false],
  );
  assert.strictEqual(controlsRowFilter({}), undefined);
  const child = {};
  assert.strictEqual(passControlsFilter(viz, child), true);
  assert.strictEqual(child._inheritedControlsFilter, viz._controlsFilter);
  assert.strictEqual(passControlsFilter(viz, child), false, "unchanged");
  const grand = {};
  passControlsFilter(
    {...child, _inheritedControlsFilter: d => d.r === "A"},
    grand,
  );
  assert.ok(grand._inheritedControlsFilter({year: 2004, r: "A"}));
  assert.ok(!grand._inheritedControlsFilter({year: 2004, r: "B"}));
});

it("controlPanelHtml — a labeled group of buttons or checkboxes, or a label around a form element", () => {
  const viz = new BarChart().zoomControlClassName("btn");
  const host = document.createElement("div");
  host.innerHTML = controlPanelHtml(viz, measure, 0);
  const group = host.firstElementChild;
  assert.strictEqual(group.getAttribute("role"), "group");
  assert.strictEqual(group.getAttribute("aria-label"), "Measure");
  assert.strictEqual(group.style.pointerEvents, "auto");
  const buttons = [...host.querySelectorAll("button.d3plus-control-option")];
  assert.deepStrictEqual(
    buttons.map(b => [
      b.dataset.option,
      b.textContent,
      b.getAttribute("aria-pressed"),
    ]),
    [
      ["Fast", "Fast", "false"],
      ["slow", "Slow", "false"],
    ],
  );
  assert.ok(buttons[0].classList.contains("btn"));
  host.innerHTML = controlPanelHtml(viz, regions, 1);
  assert.strictEqual(host.querySelectorAll("input[type=checkbox]").length, 2);
  host.innerHTML = controlPanelHtml(viz, choose, 2);
  assert.strictEqual(host.firstElementChild.tagName, "LABEL");
  assert.deepStrictEqual(
    [...host.querySelectorAll("option")].map(o => o.value),
    ["1", "2"],
  );
  host.innerHTML = controlPanelHtml(viz, year, 3);
  const range = host.querySelector("input[type=range]");
  assert.deepStrictEqual(
    [range.min, range.max, range.step],
    ["2000", "2010", "2"],
  );
  assert.ok(host.querySelector("output.d3plus-control-output"));
  host.innerHTML = controlPanelHtml(viz, {...text, label: "<b>"}, 4);
  assert.strictEqual(host.querySelector("input").placeholder, "Type…");
  assert.strictEqual(
    host.querySelector(".d3plus-control-label").textContent,
    "<b>",
  );
});

it("controlMenuHtml — radio and checkbox menu items, or a labeled form element the arrow keys reach", () => {
  const host = document.createElement("div");
  host.innerHTML = controlMenuHtml(measure, 0);
  assert.deepStrictEqual(
    [...host.querySelectorAll(".zoom-menu-item")].map(i => [
      i.getAttribute("role"),
      i.getAttribute("tabindex"),
    ]),
    [
      ["menuitemradio", "-1"],
      ["menuitemradio", "-1"],
    ],
  );
  host.innerHTML = controlMenuHtml(regions, 0);
  assert.strictEqual(
    host.querySelectorAll('[role="menuitemcheckbox"]').length,
    2,
  );
  for (const control of [choose, year, text]) {
    host.innerHTML = controlMenuHtml(control, 3);
    const field = host.querySelector(".zoom-menu-field");
    assert.strictEqual(field.getAttribute("aria-label"), control.label);
    assert.strictEqual(field.getAttribute("tabindex"), "-1");
    assert.ok(!field.classList.contains("zoom-menu-item"), control.type);
  }
});

it("syncControlsDom — presses, checks, and sets each control from its value", () => {
  const viz = chart([
    measure,
    regions,
    choose,
    {...year, format: v => `Y${v}`},
    text,
  ]);
  syncControls(viz);
  const host = document.createElement("div");
  document.body.appendChild(host);
  host.innerHTML =
    controlPanelHtml(viz, measure, 0) +
    controlMenuHtml(regions, 1) +
    controlPanelHtml(viz, choose, 2) +
    controlPanelHtml(viz, chartControls(viz)[3], 3) +
    controlPanelHtml(viz, text, 4);
  viz._controls.values = ["slow", ["B"], 2, 2006, "ab"];
  syncControlsDom(viz, host);
  const pressed = [...host.querySelectorAll("button.d3plus-control-option")]
    .filter(b => !b.classList.contains("zoom-menu-item"))
    .map(b => b.getAttribute("aria-pressed"));
  assert.deepStrictEqual(pressed, ["false", "true"]);
  const checked = [...host.querySelectorAll(".zoom-menu-item")].map(i =>
    i.getAttribute("aria-checked"),
  );
  assert.deepStrictEqual(checked, ["false", "true"]);
  assert.strictEqual(host.querySelector("select").value, "2");
  const range = host.querySelector("input[type=range]");
  assert.strictEqual(range.value, "2006");
  assert.strictEqual(range.getAttribute("aria-valuetext"), "Y2006");
  assert.strictEqual(host.querySelector("output").textContent, "Y2006");
  const input = host.querySelector("input[type=text]");
  assert.strictEqual(input.value, "ab");
  input.focus();
  input.value = "abc";
  syncControlsDom(viz, host);
  assert.strictEqual(input.value, "abc", "leaves the input being typed in");
});

it("formatSlider and estimatedControlWidth — a slider's readout; a control's width before measuring", () => {
  assert.strictEqual(formatSlider(year, 2004), "2004");
  assert.strictEqual(
    formatSlider({...year, format: v => `${v}s`}, 2004),
    "2004s",
  );
  assert.strictEqual(formatSlider(text, 5), "5");
  for (const control of [measure, regions, choose, year, text])
    assert.ok(estimatedControlWidth(control) > 40, control.type);
  assert.ok(
    estimatedControlWidth(measure) <
      estimatedControlWidth({
        ...measure,
        options: [...measure.options, {label: "Medium"}],
      }),
  );
});

it("controlsEvents — a click chooses or toggles; a change, or Enter in a text input, sets the value", () => {
  const viz = chart([measure, regions, choose, year, text]);
  syncControls(viz);
  const events = controlsEvents(viz);
  const host = document.createElement("div");
  document.body.appendChild(host);
  host.innerHTML =
    controlPanelHtml(viz, measure, 0) +
    controlPanelHtml(viz, regions, 1) +
    controlPanelHtml(viz, choose, 2) +
    controlPanelHtml(viz, year, 3) +
    controlPanelHtml(viz, text, 4);
  const fire = (selector, type, el) =>
    events[selector][type]({type, target: el});
  fire(".d3plus-control-option", "click", host.querySelectorAll("button")[1]);
  const box = host.querySelectorAll("input[type=checkbox]")[0];
  box.checked = true;
  fire(".d3plus-control-check", "change", box);
  const sel = host.querySelector("select");
  sel.value = "2";
  fire(".d3plus-control-select", "change", sel);
  const range = host.querySelector("input[type=range]");
  range.value = "2006";
  fire(".d3plus-control-slider", "input", range);
  assert.strictEqual(viz._controls.values[3], 2000, "dragging applies nothing");
  assert.strictEqual(range.dataset.pending, "1");
  assert.strictEqual(host.querySelector("output").textContent, "2006");
  fire(".d3plus-control-slider", "change", range);
  assert.strictEqual(range.dataset.pending, undefined);
  const input = host.querySelector("input[type=text]");
  input.value = "q";
  fire(".d3plus-control-text", "input", input);
  assert.strictEqual(viz._controls.values[4], "", "typing applies nothing");
  events[".d3plus-control-text"].keydown({target: input, key: "Enter"});
  assert.deepStrictEqual(viz._controls.values, ["slow", ["A"], 2, 2006, "q"]);
  input.value = "qr";
  fire(".d3plus-control-text", "change", input);
  assert.strictEqual(viz._controls.values[4], "qr", "leaving it applies too");
  assert.strictEqual(viz.duration(), 900);
  assert.strictEqual(viz.detectResizeDelay(), 2);
});

it("controlsContribution — the top-left controls, or none", () => {
  const viz = new Treemap().controls([
    measure,
    {...text, position: "top-left"},
  ]);
  const c = controlsContribution(viz);
  assert.strictEqual(c.key, "controls");
  const host = document.createElement("div");
  host.innerHTML = c.html;
  assert.strictEqual(host.querySelectorAll("[data-control='1']").length, 2);
  assert.strictEqual(host.querySelectorAll("[data-control='0']").length, 0);
  assert.ok(c.events[".d3plus-control-text"].input);
  assert.strictEqual(
    controlsContribution(new Treemap().controls([measure])),
    null,
  );
  // its sync runs on the host it is given
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  document.body.append(svg, host);
  viz._select = select(svg);
  syncControls(viz);
  viz._controls.values[1] = "zz";
  c.onUpdate(host);
  assert.strictEqual(host.querySelector("input").value, "zz");
});
