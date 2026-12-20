import {it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";
import {textWidth} from "@d3plus/dom";
import {useJsdom} from "~test/jsdom.js";
import {Treemap} from "../../index.ts";
import {
  addSavedCredit,
  creditText,
  fitCredit,
  lineHeightPx,
  savedCredit,
} from "../../src/charts/drawSteps/saveAttribution.ts";
import {svgForSave} from "../../src/charts/drawSteps/saveChart.ts";
import {attributionFeature} from "../../src/charts/features/attributionFeature.ts";

useJsdom();

// The attribution credit drawn into a saved image (saveAttribution.ts).

const SVG_NS = "http://www.w3.org/2000/svg";
const STYLE = {"font-size": 10, "font-family": "sans-serif"};

/** A Treemap with a credit built in its strip, `bottom` px up from the chart's bottom. */
function credited(attribution, bottom = 25) {
  const host = document.body.appendChild(document.createElement("div"));
  const svg = host.appendChild(document.createElementNS(SVG_NS, "svg"));
  const viz = new Treemap().width(400).height(300);
  viz._select = select(svg);
  viz.schema.attribution = attribution;
  viz._margin = {top: 10, right: 20, bottom: 50, left: 40};
  attributionFeature.layout({
    viz,
    layoutMargin: {top: 0, right: 0, bottom, left: 0},
  });
  return {viz, host, svg};
}

it("creditText drops markup and decodes entities", () => {
  assert.strictEqual(
    creditText("Data &copy; <a href='https://x.org'>Example</a>\n Agency"),
    "Data © Example Agency",
  );
  assert.strictEqual(creditText("<img src=x onerror='boom()'>"), "");
});

it("fitCredit keeps a credit that fits and cuts a long one short with an ellipsis", () => {
  assert.strictEqual(fitCredit("Short", 200, STYLE), "Short");
  const long = "A long credit for a narrow strip, cut short";
  const fit = fitCredit(long, 80, STYLE);
  assert.ok(fit.endsWith("…"), "an ellipsis");
  assert.ok(long.startsWith(fit.slice(0, -1)), "a prefix of the credit");
  assert.ok(textWidth(fit, STYLE) <= 80, "fits the width");
  assert.strictEqual(fitCredit(long, 1, STYLE), "", "nothing fits");
});

it("lineHeightPx reads a length, a multiple, or normal", () => {
  assert.strictEqual(lineHeightPx("14px", 10), 14);
  assert.strictEqual(lineHeightPx("1.4", 10), 14);
  assert.strictEqual(lineHeightPx("normal", 10), 12);
});

it("savedCredit places the credit in its strip, right-aligned like the page", () => {
  const {viz, host} = credited("Data &copy; Agency");
  const credit = savedCredit(viz);
  assert.strictEqual(credit.text, "Data © Agency");
  assert.strictEqual(credit.x, 400 - 20, "the chart area's right edge");
  assert.ok(
    credit.y < 300 - 25 && credit.y > 300 - 25 - 14,
    "its baseline is inside the strip's line",
  );
  assert.strictEqual(credit.fontSize, 10);
  assert.ok(credit.color, "in the credit's color");
  host.remove();
});

it("savedCredit is null without a credit", () => {
  const {viz, host} = credited(false);
  assert.strictEqual(savedCredit(viz), null);
  host.remove();
});

it("addSavedCredit and svgForSave draw the credit as text in a saved copy", () => {
  const {viz, host, svg} = credited("Data &copy; Agency");
  const copy = svgForSave(viz, false);
  const text = copy.querySelector("text.d3plus-attribution-save");
  assert.ok(text, "the copy has the credit");
  assert.strictEqual(text.textContent, "Data © Agency");
  assert.strictEqual(text.getAttribute("text-anchor"), "end");
  assert.strictEqual(text.getAttribute("x"), "380");
  assert.strictEqual(text.getAttribute("font-size"), "10px");
  assert.strictEqual(
    svg.querySelector("text"),
    null,
    "the live svg is untouched",
  );

  // A copy composed with a legendTarget legend takes it in the chart's group.
  const composed = document.createElementNS(SVG_NS, "svg");
  const group = composed.appendChild(document.createElementNS(SVG_NS, "g"));
  group.setAttribute("data-key", "legend-target-export-chart");
  addSavedCredit(composed, viz);
  assert.ok(group.querySelector("text.d3plus-attribution-save"));
  host.remove();
});
