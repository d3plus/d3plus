import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {
  legendTargetElement,
  legendTargetSurface,
  legendTargetWidth,
  releaseLegendTarget,
  routeLegendTargetEvent,
  tagInteractionGroup,
} from "../../src/charts/features/legendTarget.ts";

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
