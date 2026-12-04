import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {
  legendTargetElement,
  legendTargetHeight,
  legendTargetSurface,
  legendTargetWidth,
  releaseLegendTarget,
  routeLegendTargetEvent,
  tagInteractionGroup,
  targetLegendShown,
} from "../../src/charts/features/legendTarget.ts";
import {
  legendFocusRing,
  legendKeyTargets,
  syncLegendKeys,
  teardownLegendKeys,
} from "../../src/charts/features/legendTargetKeys.ts";
import {hasTargetLegend} from "../../src/charts/features/legendExport.ts";
import {BarChart, SlopeChart} from "../../index.ts";

useJsdom();

/**
    `legendTarget`: finding the element, its width, routing its pointer
    events to the chart, and tearing it down.
*/

it("tagInteractionGroup — stamps a group onto a node and every descendant", () => {
  const leaf = {type: "rect", key: "r"};
  const scene = {
    type: "group",
    key: "g",
    children: [{type: "group", key: "h", children: [leaf]}],
  };
  tagInteractionGroup(scene, "legend");
  assert.strictEqual(scene.interactionGroup, "legend");
  assert.strictEqual(scene.children[0].interactionGroup, "legend");
  assert.strictEqual(leaf.interactionGroup, "legend");
});

it("legendTargetElement — an element, or the one a selector matches; null otherwise", () => {
  const el = document.createElement("div");
  el.id = "legend-here";
  document.body.appendChild(el);
  const viz = legendTarget => ({schema: {legendTarget}});
  assert.strictEqual(legendTargetElement(viz("#legend-here")), el);
  assert.strictEqual(legendTargetElement(viz(el)), el);
  assert.strictEqual(legendTargetElement(viz(false)), null);
  assert.strictEqual(legendTargetElement(viz("#nothing")), null);
  assert.strictEqual(legendTargetElement(viz("##bad")), null, "a bad selector");
  assert.strictEqual(legendTargetElement(viz({})), null);
  assert.strictEqual(
    legendTargetElement({schema: {legendTarget: el}, _ssr: true}),
    null,
    "not on a server",
  );
});

it("legendTargetWidth — the element's width inside its padding, or the fallback", () => {
  const el = document.createElement("div");
  el.style.padding = "0 10px 0 6px";
  document.body.appendChild(el);
  Object.defineProperty(el, "clientWidth", {value: 216, configurable: true});
  assert.strictEqual(legendTargetWidth(el, 50), 200);
  Object.defineProperty(el, "clientWidth", {value: 0, configurable: true});
  assert.strictEqual(legendTargetWidth(el, 50), 50, "not laid out");
});

it("routeLegendTargetEvent — an entry's events and leaving go to the chart; empty space does nothing", () => {
  const seen = [];
  const viz = {_dispatchPick: e => seen.push(e.type)};
  routeLegendTargetEvent(viz, {type: "mousemove", pick: {node: {key: "a"}}});
  routeLegendTargetEvent(viz, {type: "mousemove"});
  routeLegendTargetEvent(viz, {type: "click", pick: {}});
  routeLegendTargetEvent(viz, {type: "mouseleave"});
  assert.deepStrictEqual(seen, ["mousemove", "mouseleave"]);
  routeLegendTargetEvent({}, {type: "mouseleave"});
});

it("releaseLegendTarget — destroys the renderer and removes its host", () => {
  const element = document.createElement("div");
  const host = document.createElement("div");
  element.appendChild(host);
  let destroyed = false;
  const viz = {
    schema: {},
    _legendTarget: {
      element,
      host,
      kind: "svg",
      renderer: {destroy: () => (destroyed = true)},
    },
  };
  releaseLegendTarget(viz);
  assert.ok(destroyed);
  assert.strictEqual(element.children.length, 0);
  assert.strictEqual(viz._legendTarget, undefined);
  releaseLegendTarget(viz);
});

it("legendTargetSurface — the target's scene and origin for a node painted there", () => {
  const host = document.createElement("div");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  host.appendChild(svg);
  svg.getBoundingClientRect = () => ({left: 40, top: 300});
  const node = {type: "rect", key: "legend-a"};
  const scene = {
    width: 100,
    height: 20,
    root: {
      type: "group",
      key: "root",
      children: [{type: "group", key: "viz-legend", children: [node]}],
    },
  };
  const viz = {_legendTarget: {host, scene, renderer: {elements: () => [svg]}}};
  assert.deepStrictEqual(legendTargetSurface(viz, node), {
    scene,
    origin: {left: 40, top: 300},
  });
  assert.deepStrictEqual(
    legendTargetSurface(viz, {type: "rect", key: "legend-a"}).origin,
    {left: 40, top: 300},
    "the same key, from a fresh scene",
  );
  assert.strictEqual(
    legendTargetSurface(viz, {type: "rect", key: "shape"}),
    undefined,
  );
  assert.strictEqual(legendTargetSurface({}, node), undefined);
});

it("targetLegendShown — a target shows the chart's legend unless `legend` was set", () => {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const slope = new SlopeChart();
  assert.strictEqual(targetLegendShown(slope), false, "no target");
  slope.legendTarget(el);
  assert.strictEqual(targetLegendShown(slope), true, "hidden by default");
  slope.legend(false);
  assert.strictEqual(targetLegendShown(slope), false, "set to false");
  const bar = new BarChart().legendTarget(el).legend(() => true);
  assert.strictEqual(targetLegendShown(bar), false, "a function decides");
});

/** A legend scene of three swatches in a row, under the "viz-legend" root group. */
function legendNodes() {
  const swatch = (id, x) => ({
    type: "rect",
    key: `legend-${id}`,
    x,
    y: 0,
    width: 10,
    height: 10,
    datum: {id},
    index: 0,
    aria: {label: `Entry ${id}`},
  });
  return [
    {
      type: "group",
      key: "viz-legend",
      children: [swatch("a", 0), swatch("b", 40), swatch("c", 80)],
    },
  ];
}

it("legendKeyTargets — a target legend's entries, in reading order", () => {
  assert.deepStrictEqual(
    legendKeyTargets(legendNodes()).map(t => [t.node.key, t.group]),
    [
      ["legend-a", "legend"],
      ["legend-b", "legend"],
      ["legend-c", "legend"],
    ],
  );
  assert.deepStrictEqual(legendKeyTargets([]), []);
});

it("syncLegendKeys and teardownLegendKeys — a named Tab stop in the element, while it has entries", () => {
  const viz = new BarChart();
  const host = document.createElement("div");
  document.body.appendChild(host);
  const surface = {host, origin: () => ({left: 0, top: 0}), repaint() {}};
  syncLegendKeys(viz, surface, legendNodes());
  const tab = host.querySelector(".d3plus-keyboard-nav");
  assert.strictEqual(tab.getAttribute("tabindex"), "0");
  assert.strictEqual(tab.getAttribute("aria-label"), "Legend");
  assert.strictEqual(
    tab.getAttribute("aria-roledescription"),
    "interactive legend",
  );
  assert.ok(
    document
      .getElementById(tab.getAttribute("aria-describedby"))
      .textContent.includes("legend entries"),
  );
  syncLegendKeys(viz, surface, []);
  assert.strictEqual(
    host.querySelector(".d3plus-keyboard-nav"),
    null,
    "no entries",
  );
  syncLegendKeys(viz.keyboardNav(false), surface, legendNodes());
  assert.strictEqual(
    host.querySelector(".d3plus-keyboard-nav"),
    null,
    "keyboardNav off",
  );
  viz.keyboardNav(true);
  syncLegendKeys(viz, surface, legendNodes());
  teardownLegendKeys(surface);
  assert.strictEqual(surface.keys, undefined);
  assert.strictEqual(host.querySelector(".d3plus-keyboard-nav"), null);
});

it("the target legend's keys — arrows move and announce, Enter clicks, Escape leaves; the ring follows", () => {
  const viz = new BarChart();
  const sent = [];
  viz._dispatchPick = e =>
    sent.push([e.type, e.pick?.node.key ?? null, e.nativeEvent.shiftKey]);
  const host = document.createElement("div");
  document.body.appendChild(host);
  let repaints = 0;
  const surface = {
    host,
    origin: () => ({left: 0, top: 0}),
    repaint: () => repaints++,
  };
  const nodes = legendNodes();
  syncLegendKeys(viz, surface, nodes);
  const tab = host.querySelector(".d3plus-keyboard-nav");
  const key = (k, shiftKey = false) =>
    tab.dispatchEvent(
      new KeyboardEvent("keydown", {key: k, shiftKey, bubbles: true}),
    );
  tab.dispatchEvent(new Event("focus"));
  assert.strictEqual(surface.keys.current, "legend-a");
  assert.strictEqual(surface.keys.live.textContent, "Entry a");
  assert.strictEqual(legendFocusRing(viz, surface, nodes).key, "viz-focus");
  key("ArrowRight");
  assert.strictEqual(surface.keys.current, "legend-b");
  key("End");
  assert.strictEqual(surface.keys.current, "legend-c");
  key("Enter", true);
  key("Escape");
  assert.strictEqual(surface.keys.current, null);
  assert.strictEqual(legendFocusRing(viz, surface, nodes), null);
  assert.deepStrictEqual(sent, [
    ["mouseenter", "legend-a", false],
    ["mousemove", "legend-a", false],
    ["mouseleave", null, false],
    ["mouseenter", "legend-b", false],
    ["mousemove", "legend-b", false],
    ["mouseleave", null, false],
    ["mouseenter", "legend-c", false],
    ["mousemove", "legend-c", false],
    ["click", "legend-c", true],
    ["mouseleave", null, false],
  ]);
  assert.ok(repaints >= 4);
});

it("hasTargetLegend — a legend drawn in another element, with entries", () => {
  assert.strictEqual(hasTargetLegend({}), false);
  const scene = children => ({
    width: 1,
    height: 1,
    root: {type: "group", key: "root", children},
  });
  assert.strictEqual(
    hasTargetLegend({_legendTarget: {scene: scene([])}}),
    false,
  );
  assert.strictEqual(
    hasTargetLegend({_legendTarget: {scene: scene(legendNodes())}}),
    true,
  );
});

it("legendTargetHeight — the element's own height inside its padding, not counting the legend; else the fallback", () => {
  const el = document.createElement("div");
  el.style.padding = "4px 0 6px";
  const host = document.createElement("div");
  host.style.height = "120px";
  el.appendChild(host);
  document.body.appendChild(el);
  let seen;
  Object.defineProperty(el, "clientHeight", {
    configurable: true,
    get: () => {
      seen = host.style.height;
      return 210;
    },
  });
  assert.strictEqual(legendTargetHeight(el, host, 50), 200);
  assert.strictEqual(seen, "0px", "measured without the legend");
  assert.strictEqual(host.style.height, "120px", "and put back");
  Object.defineProperty(el, "clientHeight", {configurable: true, value: 10});
  assert.strictEqual(legendTargetHeight(el, undefined, 50), 50);
});
