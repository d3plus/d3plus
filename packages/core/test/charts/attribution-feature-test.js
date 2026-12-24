import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {BarChart} from "../../index.ts";
import {
  ATTRIBUTION_GAP,
  attributionElement,
  attributionFeature,
  attributionPlacementFeature,
  attributionStyle,
} from "../../src/charts/features/attributionFeature.ts";
import {attributionStyleDefault} from "../../src/charts/viz/vizDefaults.ts";
import {themeDark, themeLight} from "../../src/utils/theme.ts";

useJsdom();

// The attribution credit's strip (attributionFeature, claimed in vizDraw)
// and its placement after the draw (attributionPlacementFeature).

/** A BarChart mounted in a container, ready for the features to run on. */
function chart(attribution) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  host.appendChild(svg);
  const viz = new BarChart().select(svg).width(400).height(300);
  viz.schema.attribution = attribution;
  viz._margin = {top: 10, right: 20, bottom: 30, left: 40};
  return {viz, host};
}

const margin = {top: 0, right: 0, bottom: 25, left: 0};

/** Gives an element a fixed layout box. */
function boxed(el, width, height) {
  el.getBoundingClientRect = () => ({
    width,
    height,
    top: 0,
    left: 0,
    right: width,
    bottom: height,
  });
}

it("attributionFeature claims nothing and builds no credit when attribution is off", () => {
  const {viz, host} = chart(false);
  const out = attributionFeature.layout({viz, layoutMargin: margin});
  assert.deepStrictEqual(out, {panel: null, margin: {}});
  assert.strictEqual(host.querySelector(".d3plus-attribution"), null);
  assert.strictEqual(attributionElement(viz), null);
});

it("attributionFeature claims nothing when there's no layout engine to measure the credit", () => {
  const {viz} = chart("Data &copy; Agency");
  const out = attributionFeature.layout({viz, layoutMargin: margin});
  assert.deepStrictEqual(out.margin, {bottom: 0});
  const node = attributionElement(viz);
  assert.ok(node, "the credit is built");
  assert.strictEqual(
    node.style.bottom,
    "25px",
    "it sits on the claims below it",
  );
  assert.strictEqual(
    node.querySelector(".d3plus-attribution-text").innerHTML,
    "Data © Agency",
  );
});

it("attributionFeature claims the taller of the credit's line and badge, plus the gap", () => {
  const {viz} = chart("Data");
  attributionFeature.layout({viz, layoutMargin: margin});
  const node = attributionElement(viz);
  // The line state shows the text; the badge state hides it.
  node.getBoundingClientRect = () => {
    const text = node.querySelector(".d3plus-attribution-text");
    const h = text.style.display === "none" ? 12 : 14;
    return {width: 50, height: h, top: 0, left: 0, right: 50, bottom: h};
  };
  const out = attributionFeature.layout({viz, layoutMargin: margin});
  assert.deepStrictEqual(out.margin, {bottom: 14 + ATTRIBUTION_GAP});
});

it("attributionFeature removes the credit when attribution is turned off", () => {
  const {viz, host} = chart("Data");
  attributionFeature.layout({viz, layoutMargin: margin});
  assert.ok(host.querySelector(".d3plus-attribution"));
  viz.schema.attribution = false;
  attributionFeature.layout({viz, layoutMargin: margin});
  assert.strictEqual(host.querySelector(".d3plus-attribution"), null);
});

it("attributionPlacementFeature right-aligns a short credit to the chart area on one line", () => {
  const {viz} = chart("Data");
  attributionFeature.layout({viz, layoutMargin: margin});
  const node = attributionElement(viz);
  boxed(node.querySelector(".d3plus-attribution-text"), 60, 14);
  const out = attributionPlacementFeature.layout({viz, layoutMargin: margin});
  assert.deepStrictEqual(out, {panel: null, margin: {}});
  assert.strictEqual(node.style.right, "20px");
  const text = node.querySelector(".d3plus-attribution-text");
  const toggle = node.querySelector(".d3plus-attribution-toggle");
  assert.strictEqual(text.style.display, "");
  assert.strictEqual(text.style.whiteSpace, "nowrap");
  assert.strictEqual(toggle.style.display, "none");
});

it("attributionPlacementFeature collapses a credit wider than half the chart, and a click opens it with a backing", () => {
  const {viz} = chart("A long credit");
  attributionFeature.layout({viz, layoutMargin: margin});
  const node = attributionElement(viz);
  // The chart area is 400 - 40 - 20 = 340 wide; half is 170.
  boxed(node.querySelector(".d3plus-attribution-text"), 200, 14);
  attributionPlacementFeature.layout({viz, layoutMargin: margin});
  const text = node.querySelector(".d3plus-attribution-text");
  const toggle = node.querySelector(".d3plus-attribution-toggle");
  assert.strictEqual(text.style.display, "none", "the text hides");
  assert.strictEqual(toggle.style.display, "", "the badge shows");
  assert.strictEqual(toggle.getAttribute("aria-expanded"), "false");
  assert.strictEqual(node.style.maxWidth, "280px");
  assert.strictEqual(node.style.background, "", "no backing while collapsed");

  toggle.dispatchEvent(new window.MouseEvent("click"));
  assert.strictEqual(text.style.display, "", "a click opens it");
  assert.strictEqual(toggle.getAttribute("aria-expanded"), "true");
  assert.ok(node.style.background, "the open credit has a backing");
  assert.strictEqual(node.style.padding, "4px 6px");
  assert.ok(viz._attributionPinned);
});

it("attributionStyle is plain text in the theme's text color", () => {
  assert.strictEqual(attributionStyleDefault.background, undefined);
  assert.strictEqual(attributionStyleDefault.padding, undefined);
  const {viz} = chart("Data");
  assert.strictEqual(attributionStyle(viz).color, themeLight.text);
  viz._theme = themeDark;
  assert.strictEqual(attributionStyle(viz).color, themeDark.text);
  viz.schema.attributionStyle = {...attributionStyleDefault, color: "red"};
  assert.strictEqual(attributionStyle(viz).color, "red", "a set color wins");
});
