import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Treemap} from "../../index.ts";
import {
  fitZoomPanel,
  panelControlsHtml,
  panelZoomButtons,
  showsZoomPanel,
  zoomControlsBox,
} from "../../src/charts/drawSteps/zoomControlsMarkup.ts";
import {
  zoomControlsHtml,
  zoomMenuSections,
} from "../../src/charts/drawSteps/zoomControlsMenuMarkup.ts";
import {estimatedControlWidth} from "../../src/charts/drawSteps/controlsMarkup.ts";

useJsdom();

/**
    `controls` in the zoom panel: at the top-right, left of the zoom
    buttons and folding into the menu when there's no room, and in the
    "More Controls" menu's Controls section.
*/

const measure = {
  type: "buttons",
  label: "Measure",
  options: [{label: "GDP"}, {label: "Population"}],
};
const region = {
  type: "select",
  label: "Region",
  options: [{label: "All"}, {label: "Asia"}],
};

/** The labels of a panel's menu sections. */
const sections = html => {
  const host = document.createElement("div");
  host.innerHTML = html;
  return [...host.querySelectorAll(".zoom-menu-section")].map(s =>
    s.getAttribute("aria-label"),
  );
};

it("zoomMenuSections — a Controls section after Zoom, Range and Select", () => {
  const viz = new Treemap().controls([measure, region]);
  assert.deepStrictEqual(
    zoomMenuSections(viz).map(s => [s.key, s.items.length]),
    [
      ["zoom", 1],
      ["select", 2],
      ["controls", 2],
    ],
  );
  viz.translate(d => (d === "Controls" ? "Steuerung" : d));
  assert.deepStrictEqual(sections(zoomControlsHtml(viz)).slice(-1), [
    "Steuerung",
  ]);
});

it("showsZoomPanel and panelZoomButtons — controls bring the panel, with only More Controls, to a chart without zoom", () => {
  const viz = new Treemap().zoom(false).controls([measure]);
  assert.strictEqual(showsZoomPanel(viz), true);
  assert.strictEqual(panelZoomButtons(viz), 0);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(viz);
  assert.deepStrictEqual(
    [...host.querySelectorAll("button.zoom-control")].map(b => b.classList[1]),
    ["zoom-more"],
  );
  assert.deepStrictEqual(sections(host.innerHTML), ["Controls"]);
  viz.controlsConfig({position: "top-left"});
  assert.strictEqual(showsZoomPanel(viz), false, "top-left ones sit elsewhere");
});

it("panelControlsHtml and zoomControlsHtml — top-right controls sit left of the zoom buttons; past `placed` they fold into the menu", () => {
  const viz = new Treemap()
    .controls([measure, region])
    .controlsConfig({position: "top-right"});
  const host = document.createElement("div");
  host.innerHTML = panelControlsHtml(viz, [1]);
  assert.deepStrictEqual(
    [...host.children].map(c => c.dataset.control),
    ["1"],
  );
  host.innerHTML = zoomControlsHtml(viz, 3, 0, 2);
  const first = host.firstElementChild;
  assert.ok(first.classList.contains("d3plus-control"), "controls first");
  assert.strictEqual(
    host.querySelectorAll(".d3plus-zoom-menu .d3plus-control-option").length,
    0,
  );
  assert.deepStrictEqual(sections(host.innerHTML), ["Zoom", "Select"]);
  host.innerHTML = zoomControlsHtml(viz, 0, 0, 1);
  assert.deepStrictEqual(sections(host.innerHTML), [
    "Zoom",
    "Select",
    "Controls",
  ]);
  assert.ok(
    host.querySelector(".d3plus-zoom-menu .d3plus-control-select"),
    "the region select folded",
  );
});

it("zoomControlsBox — counts the top-right controls that fit", () => {
  const viz = new Treemap()
    .controls([measure])
    .controlsConfig({position: "top-right"});
  const box = zoomControlsBox(viz);
  assert.strictEqual(box.controls, 1);
  assert.strictEqual(box.visible, 3);
  assert.strictEqual(
    box.width,
    estimatedControlWidth(measure) + 4 + 96,
    "the control, then the zoom buttons and More Controls",
  );
  assert.strictEqual(box.zoomWidth, 96, "the minimap matches just the buttons");
});

it("fitZoomPanel — the zoom buttons fold first, then the controls from the last, then the range buttons", () => {
  const m = {
    controls: [100, 60],
    ranges: [30],
    widths: [20, 20, 20],
    more: 20,
    gap: 4,
    padLeft: 0,
    padRight: 4,
    height: 24,
  };
  const fit = available => {
    const box = fitZoomPanel(m, available);
    return [box.controls, box.ranges, box.visible, box.width];
  };
  const all = 100 + 4 + 60 + 4 + 30 + 4 + 96;
  assert.deepStrictEqual(fit(500), [2, 1, 3, all]);
  assert.deepStrictEqual(fit(all - 1), [2, 1, 2, all - 24]);
  assert.deepStrictEqual(fit(230), [2, 1, 0, 100 + 4 + 60 + 4 + 30 + 4 + 24]);
  assert.deepStrictEqual(fit(200), [1, 1, 0, 100 + 4 + 30 + 4 + 24]);
  assert.deepStrictEqual(fit(80), [0, 1, 0, 30 + 4 + 24]);
  assert.deepStrictEqual(fit(10), [0, 0, 0, 24]);
  assert.strictEqual(fitZoomPanel(m, 500).zoomWidth, 30 + 4 + 96);
});

it("fitZoomPanel — without zoom controls and nothing in the menu, top-right controls show with no More Controls", () => {
  const m = {
    controls: [100],
    widths: [],
    more: 20,
    menu: false,
    gap: 4,
    padLeft: 0,
    padRight: 4,
    height: 24,
  };
  assert.deepStrictEqual(
    [fitZoomPanel(m, 500).controls, fitZoomPanel(m, 500).width],
    [1, 104],
  );
  assert.deepStrictEqual(
    [fitZoomPanel(m, 50).controls, fitZoomPanel(m, 50).width],
    [0, 24],
    "folded, it brings More Controls",
  );
});
