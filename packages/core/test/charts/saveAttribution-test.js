import {it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";
import {textWidth} from "@d3plus/dom";
import {useJsdom} from "~test/jsdom.js";
import {Treemap} from "../../index.ts";
import {
  addSavedCredit,
  attributionLeft,
  canvasWithCredit,
  creditSegments,
  creditText,
  fitCredit,
  fitSegments,
  lineHeightPx,
  safeHref,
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

it("safeHref keeps http(s) and mailto links only", () => {
  assert.strictEqual(safeHref(" https://x.org "), "https://x.org");
  assert.strictEqual(safeHref("HTTP://x.org"), "HTTP://x.org");
  assert.strictEqual(safeHref("mailto:a@b.org"), "mailto:a@b.org");
  assert.strictEqual(safeHref("javascript:alert(1)"), undefined);
  assert.strictEqual(safeHref("data:text/html,x"), undefined);
  assert.strictEqual(safeHref("/relative"), undefined);
  assert.strictEqual(safeHref(null), undefined);
});

it("creditSegments splits the credit at its safe links", () => {
  assert.deepStrictEqual(
    creditSegments(
      "© <a href='https://osm.org' target='_blank' onclick='x()'><b>OSM</b> contributors</a>, <a href='javascript:alert(1)'>Bad</a>\n &amp; <a href='mailto:a@b.org'>Us</a><script>evil()</script>",
    ),
    [
      {text: "© "},
      {text: "OSM contributors", href: "https://osm.org"},
      {text: ", Bad & "},
      {text: "Us", href: "mailto:a@b.org"},
    ],
  );
  assert.deepStrictEqual(creditSegments("  "), []);
});

it("fitSegments cuts the runs where the text is cut, the ellipsis outside any link", () => {
  const segments = [
    {text: "Data from "},
    {text: "A Very Long Agency Name", href: "https://x.org"},
    {text: " and others"},
  ];
  assert.strictEqual(fitSegments(segments, 1000, STYLE), segments);
  const fit = fitSegments(segments, 80, STYLE);
  const last = fit[fit.length - 1];
  assert.deepStrictEqual(last, {text: "…"});
  const text = fit.map(s => s.text).join("");
  assert.strictEqual(
    text,
    fitCredit("Data from A Very Long Agency Name and others", 80, STYLE),
  );
  assert.strictEqual(fit[0].href, undefined);
  assert.strictEqual(fitSegments(segments, 1, STYLE).length, 0);
});

it("attributionLeft is the plot area's left edge, the leftmost panel's, or the chart area's", () => {
  const viz = {_margin: {left: 40}};
  assert.strictEqual(attributionLeft(viz), 40);
  viz._plotArea = {x: 30, y: 0, width: 300, height: 200};
  assert.strictEqual(attributionLeft(viz), 70);
  viz._facetPanels = [
    {area: {x: 250}, plotArea: {x: 20}},
    {area: {x: 50}, plotArea: {x: 25}},
    {area: {x: 10}},
  ];
  assert.strictEqual(attributionLeft(viz), 75);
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
  assert.strictEqual(text.querySelector("a"), null, "no links");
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

it("a saved SVG keeps the credit's safe links around their tspans", () => {
  const {viz, host} = credited(
    "Tiles <a href='https://tiles.org' target='_blank' onclick='x()'>Tiles Inc</a> <a href='javascript:alert(1)'>Bad</a>",
  );
  const copy = svgForSave(viz, false);
  const text = copy.querySelector("text.d3plus-attribution-save");
  assert.strictEqual(text.textContent, "Tiles Tiles Inc Bad");
  const links = [...text.querySelectorAll("a")];
  assert.strictEqual(links.length, 1, "only the https link");
  assert.deepStrictEqual(
    links[0].getAttributeNames(),
    ["href"],
    "with no other attributes",
  );
  assert.strictEqual(links[0].getAttribute("href"), "https://tiles.org");
  assert.strictEqual(links[0].firstChild.localName, "tspan");
  assert.strictEqual(links[0].textContent, "Tiles Inc");
  assert.ok(
    !copy.outerHTML.includes("javascript:"),
    "the unsafe href is dropped",
  );
  host.remove();
});

it("canvasWithCredit is null without a credit", () => {
  const {viz, host} = credited(false);
  const canvas = document.createElement("canvas");
  assert.strictEqual(canvasWithCredit(canvas, viz), null);
  host.remove();
});

it("safeHref resolves a relative href against the page's URL, keeping it when that makes an http(s) link", () => {
  const base = "https://example.org/charts/page.html";
  assert.strictEqual(safeHref("/about", base), "https://example.org/about");
  assert.strictEqual(
    safeHref("about.html", base),
    "https://example.org/charts/about.html",
  );
  assert.strictEqual(safeHref("//cdn.org/x", base), "https://cdn.org/x");
  assert.strictEqual(
    safeHref("javascript:alert(1)", base),
    undefined,
    "a scheme of its own isn't resolved",
  );
  assert.strictEqual(safeHref("/about", "file:///tmp/page.html"), undefined);
  assert.strictEqual(safeHref("/about", "about:blank"), undefined);
  assert.strictEqual(safeHref("/about"), undefined, "no page URL");
});

it("creditSegments keeps a relative link as an absolute https link on an http(s) page, and as text elsewhere", () => {
  const html = "Data from <a href='/about'>Us</a>";
  assert.deepStrictEqual(creditSegments(html, "https://example.org/x/"), [
    {text: "Data from "},
    {text: "Us", href: "https://example.org/about"},
  ]);
  assert.deepStrictEqual(creditSegments(html, "about:blank"), [
    {text: "Data from Us"},
  ]);
  assert.deepStrictEqual(creditSegments(html, "file:///tmp/page.html"), [
    {text: "Data from Us"},
  ]);
});

it("a saved SVG on a page that isn't http(s) keeps a relative link as plain text", () => {
  const {viz, host} = credited("Data from <a href='/about'>Us</a>");
  assert.strictEqual(document.baseURI, "about:blank");
  const text = svgForSave(viz, false).querySelector(
    "text.d3plus-attribution-save",
  );
  assert.strictEqual(text.textContent, "Data from Us");
  assert.strictEqual(text.querySelector("a"), null);
  host.remove();
});
