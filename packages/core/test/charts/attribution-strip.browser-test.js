import {it} from "vitest";
import assert from "~test/browser/assert.js";

import {render} from "~test/browser/render.js";

/**
    The attribution credit claims a strip of its own directly under the chart
    area (features/attributionFeature.ts, claimed in pipeline/vizDraw.ts), so
    it never covers ticks, labels, or data, and sits above the timeline and a
    bottom legend.
*/

const DATA = [];
["Housing", "Food", "Transport"].forEach((c, i) =>
  [2021, 2022, 2023, 2024].forEach((y, j) =>
    DATA.push({category: c, year: y, spending: 120 + i * 60 + j * 12}),
  ),
);

const CREDIT = "Data &copy; Example Agency";
const LONG_CREDIT =
  "Source: U.S. Bureau of Economic Analysis, Personal Consumption Expenditures by Type of Product, Table 2.4.5U, retrieved December 2026";

/**
    Renders a `type` chart with `config` into a 600×360 container and
    reports where the credit, every SVG text, the timeline, and the legend
    sit (page coordinates), and the chart's final margin.
*/
const measure = (type, config) =>
  render(
    '<div id="viz" style="width:600px;height:360px"></div>',
    ({type, config, data}) =>
      new Promise(resolve => {
        const viz = new window.d3plus[type]()
          .select("#viz")
          .duration(0)
          .data(data)
          .config(config);
        viz.render(() => {
          const box = el => {
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return {top: r.top, bottom: r.bottom, left: r.left, right: r.right};
          };
          const extent = nodes => {
            const boxes = [...nodes].map(box).filter(b => b.bottom > b.top);
            if (!boxes.length) return null;
            return {
              top: Math.min(...boxes.map(b => b.top)),
              bottom: Math.max(...boxes.map(b => b.bottom)),
            };
          };
          const host = document.querySelector("#viz");
          const credits = host.querySelectorAll(".d3plus-attribution");
          const credit = credits[0];
          const svg = host.querySelector("svg");
          const origin = box(svg);
          const texts = [...svg.querySelectorAll("text")]
            .filter(t => t.textContent.trim())
            .map(t => ({text: t.textContent, ...box(t)}))
            .filter(t => t.bottom > t.top);
          resolve({
            count: credits.length,
            credit: box(credit),
            text: credit
              ? box(credit.querySelector(".d3plus-attribution-text"))
              : null,
            textShown: credit
              ? credit.querySelector(".d3plus-attribution-text").style
                  .display !== "none"
              : null,
            badgeShown: credit
              ? credit.querySelector(".d3plus-attribution-toggle").style
                  .display !== "none"
              : null,
            texts,
            // Where each x axis ends: the right end of its axis line.
            xAxisEnds: [
              ...svg.querySelectorAll('[data-key$="plot-x-axis"]'),
            ].map(
              g =>
                box(g.querySelector('[data-key="bar"], [data-key$="/bar"]'))
                  .right,
            ),
            timeline: extent(
              svg.querySelectorAll(
                ".d3plus-viz-timeline text, .d3plus-viz-timeline rect",
              ),
            ),
            origin,
            margin: {...viz._margin},
            width: viz._width ?? 600,
            height: viz.schema.height,
          });
        });
      }),
    {type, config, data: DATA},
  );

const overlaps = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The chart area's bottom and right edges, in page coordinates. */
const chartArea = out => ({
  bottom: out.origin.top + out.height - out.margin.bottom,
  right:
    out.origin.left + (out.origin.right - out.origin.left) - out.margin.right,
});

const PLOT = {groupBy: "category", x: "year", y: "spending", legend: false};

for (const type of ["BarChart", "LinePlot"]) {
  it(`${type}: the credit sits under the chart area, clear of every x tick label`, async function () {
    const out = await measure(type, {...PLOT, attribution: CREDIT});
    assert.strictEqual(out.count, 1, "one credit");
    const ticks = out.texts.filter(t => /^20\d\d$/.test(t.text));
    assert.ok(ticks.length >= 4, "the x axis labels each year");
    for (const t of ticks)
      assert.ok(!overlaps(out.credit, t), `the credit clears "${t.text}"`);
    for (const t of out.texts)
      assert.ok(!overlaps(out.credit, t), `the credit clears "${t.text}"`);
    const area = chartArea(out);
    assert.ok(
      out.credit.top >= area.bottom - 0.5,
      "the credit starts below the chart area",
    );
    assert.strictEqual(out.xAxisEnds.length, 1, "one x axis");
    assert.ok(
      Math.abs(out.credit.right - out.xAxisEnds[0]) < 1,
      `the credit ends where the x axis does (${out.credit.right} vs ${out.xAxisEnds[0]})`,
    );
    assert.ok(out.textShown && !out.badgeShown, "a short credit reads in full");
  });
}

it("the chart area shrinks by the strip, and attribution: false claims nothing", async function () {
  const none = await measure("BarChart", PLOT);
  const off = await measure("BarChart", {...PLOT, attribution: false});
  const on = await measure("BarChart", {...PLOT, attribution: CREDIT});
  assert.strictEqual(none.count, 0, "no credit by default");
  assert.strictEqual(off.count, 0, "no credit when false");
  assert.deepStrictEqual(off.margin, none.margin, "false claims no margin");
  const strip = on.margin.bottom - none.margin.bottom;
  const height = on.credit.bottom - on.credit.top;
  assert.ok(height > 0, "the credit has a height");
  assert.ok(
    strip >= height && strip <= height + 8,
    `the bottom margin grows by the credit's strip (${strip} for a ${height}px credit)`,
  );
  assert.strictEqual(on.margin.top, none.margin.top, "the top is untouched");
  assert.strictEqual(on.margin.left, none.margin.left, "the left is untouched");
  assert.strictEqual(
    on.margin.right,
    none.margin.right,
    "the right is untouched",
  );
});

it("the credit sits above a timeline and a bottom legend", async function () {
  const out = await measure("LinePlot", {
    ...PLOT,
    legend: true,
    legendPosition: "bottom",
    time: "year",
    attribution: CREDIT,
  });
  assert.ok(out.timeline, "a timeline draws");
  // The legend's labels: the category names below the chart area.
  const area = chartArea(out);
  const labels = out.texts.filter(
    t => /^(Housing|Food|Transport)$/.test(t.text) && t.top >= area.bottom,
  );
  assert.strictEqual(labels.length, 3, "the legend labels each category");
  out.legend = {top: Math.min(...labels.map(t => t.top))};
  assert.ok(
    out.credit.bottom <= out.timeline.top + 0.5,
    "the credit is above the timeline",
  );
  assert.ok(
    out.credit.bottom <= out.legend.top + 0.5,
    "the credit is above the legend",
  );
  for (const t of out.texts)
    assert.ok(!overlaps(out.credit, t), `the credit clears "${t.text}"`);
});

it("a Treemap's credit takes a strip under its rectangles", async function () {
  const none = await measure("Treemap", {
    groupBy: "category",
    sum: "spending",
    legend: false,
  });
  const out = await measure("Treemap", {
    groupBy: "category",
    sum: "spending",
    legend: false,
    attribution: CREDIT,
  });
  assert.ok(out.margin.bottom > none.margin.bottom, "the strip is claimed");
  assert.ok(
    Math.abs(out.credit.right - chartArea(out).right) < 1,
    "the credit is right-aligned to the chart area",
  );
  assert.ok(
    out.credit.top >= chartArea(out).bottom - 0.5,
    "the credit is below the rectangles",
  );
});

it("a long credit collapses to a badge in a one-line strip and opens upward", async function () {
  const none = await measure("BarChart", PLOT);
  const short = await measure("BarChart", {...PLOT, attribution: CREDIT});
  const out = await render(
    '<div id="viz" style="width:600px;height:360px"></div>',
    ({data, credit, config}) =>
      new Promise(resolve => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .duration(0)
          .data(data)
          .config({...config, attribution: credit});
        viz.render(() => {
          const node = document.querySelector("#viz .d3plus-attribution");
          const text = node.querySelector(".d3plus-attribution-text");
          const toggle = node.querySelector(".d3plus-attribution-toggle");
          const rect = () => {
            const r = node.getBoundingClientRect();
            return {top: r.top, bottom: r.bottom};
          };
          const collapsed = {
            rect: rect(),
            textShown: text.style.display !== "none",
            badgeShown: toggle.style.display !== "none",
            margin: viz._margin.bottom,
          };
          toggle.click();
          resolve({
            collapsed,
            open: {
              rect: rect(),
              textShown: text.style.display !== "none",
              background: node.style.background,
            },
          });
        });
      }),
    {data: DATA, credit: LONG_CREDIT, config: PLOT},
  );
  assert.ok(
    !out.collapsed.textShown && out.collapsed.badgeShown,
    "the long credit shows only its badge",
  );
  assert.strictEqual(
    out.collapsed.margin - none.margin.bottom,
    short.margin.bottom - none.margin.bottom,
    "the strip is as tall as a one-line credit's",
  );
  assert.ok(
    out.collapsed.rect.bottom - out.collapsed.rect.top <= 16,
    "the badge is one line tall",
  );
  assert.ok(out.open.textShown, "a click opens the credit");
  assert.ok(
    Math.abs(out.open.rect.bottom - out.collapsed.rect.bottom) < 1,
    "it stays anchored to the strip",
  );
  assert.ok(
    out.open.rect.top < out.collapsed.rect.top - 10,
    "it opens upward over the chart",
  );
  assert.ok(out.open.background, "the open credit has a backing");
});

it("small multiples share one strip under the grid", async function () {
  const rows = DATA.map(d => ({
    ...d,
    region: d.category === "Food" ? "A" : "B",
  }));
  const out = await render(
    '<div id="viz" style="width:600px;height:360px"></div>',
    ({rows, credit}) =>
      new Promise(resolve => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .duration(0)
          .data(rows)
          .groupBy("category")
          .x("year")
          .y("spending")
          .legend(false)
          .facet("region")
          .attribution(credit);
        viz.render(() => {
          const svg = document.querySelector("#viz svg");
          const node = document.querySelectorAll("#viz .d3plus-attribution");
          const r = node[0].getBoundingClientRect();
          const textBottom = Math.max(
            ...[...svg.querySelectorAll("text")]
              .filter(t => t.textContent.trim())
              .map(t => t.getBoundingClientRect().bottom),
          );
          resolve({
            count: node.length,
            panels: viz._facetPanels.length,
            creditTop: r.top,
            creditRight: r.right,
            xAxisEnds: [
              ...svg.querySelectorAll('[data-key$="plot-x-axis"]'),
            ].map(
              g =>
                g
                  .querySelector('[data-key="bar"], [data-key$="/bar"]')
                  .getBoundingClientRect().right,
            ),
            textBottom,
            areaBottom:
              svg.getBoundingClientRect().top +
              viz.schema.height -
              viz._margin.bottom,
          });
        });
      }),
    {rows, credit: CREDIT},
  );
  assert.strictEqual(out.panels, 2, "two panels");
  assert.strictEqual(out.count, 1, "one credit for the grid");
  assert.ok(
    out.creditTop >= out.areaBottom - 0.5,
    "the credit is under the grid",
  );
  assert.strictEqual(out.xAxisEnds.length, 2, "an x axis per panel");
  assert.ok(
    Math.abs(out.creditRight - Math.max(...out.xAxisEnds)) < 1,
    "the credit ends where the rightmost panel's x axis does",
  );
  assert.ok(
    out.creditTop >= out.textBottom - 0.5,
    "the credit is below every panel's labels",
  );
});

it("a theme colors the credit, with no backing at rest", async function () {
  const out = await render(
    '<div id="viz" style="width:600px;height:360px"></div>',
    ({data, credit, config}) =>
      new Promise(resolve => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .duration(0)
          .data(data)
          .config({...config, attribution: credit, theme: "dark"});
        viz.render(() => {
          const node = document.querySelector("#viz .d3plus-attribution");
          const style = getComputedStyle(node);
          resolve({color: style.color, background: style.backgroundColor});
        });
      }),
    {data: DATA, credit: CREDIT, config: PLOT},
  );
  assert.strictEqual(out.color, "rgb(248, 249, 250)", "the dark theme's text");
  assert.strictEqual(out.background, "rgba(0, 0, 0, 0)", "no background box");
});

it("a Geomap's tile credit takes its strip on the first draw, keeps it on redraws, and drops it without tiles", async function () {
  const out = await render(
    '<div id="viz" style="width:600px;height:360px"></div>',
    () =>
      new Promise(resolve => {
        const viz = new window.d3plus.Geomap()
          .select("#viz")
          .duration(0)
          .projection("geoMercator");
        const read = () => {
          const node = document.querySelector("#viz .d3plus-attribution");
          const svg = document.querySelector("#viz svg");
          return {
            credit: node ? node.textContent : null,
            creditTop: node ? node.getBoundingClientRect().top : null,
            areaBottom:
              svg.getBoundingClientRect().top +
              viz.schema.height -
              viz._margin.bottom,
            bottom: viz._margin.bottom,
          };
        };
        viz.render(() => {
          const first = read();
          viz.render(() => {
            const second = read();
            viz.tiles(false).render(() => {
              resolve({first, second, off: read()});
            });
          });
        });
      }),
  );
  assert.ok(/Esri/.test(out.first.credit), "the tile credit shows");
  assert.ok(
    out.first.creditTop >= out.first.areaBottom - 0.5,
    "the credit is under the map",
  );
  assert.strictEqual(
    out.second.bottom,
    out.first.bottom,
    "a redraw keeps the same strip",
  );
  assert.strictEqual(out.off.credit, null, "no tiles, no credit");
  assert.ok(
    out.off.bottom < out.first.bottom,
    "without its credit the map claims no strip",
  );
});

it("a Plot redrawn with no data aligns its credit to the chart area", async function () {
  const out = await render(
    '<div id="viz" style="width:600px;height:360px"></div>',
    ({data, credit, config}) =>
      new Promise(resolve => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .duration(0)
          .data(data)
          .config({...config, attribution: credit});
        const right = () =>
          document.querySelector("#viz .d3plus-attribution").style.right;
        viz.render(() => {
          const drawn = {right: right(), margin: viz._margin.right};
          viz.data([]).render(() => {
            resolve({
              drawn,
              empty: {right: right(), margin: viz._margin.right},
              plotArea: viz._plotArea ?? null,
            });
          });
        });
      }),
    {data: DATA, credit: CREDIT, config: PLOT},
  );
  assert.notStrictEqual(
    out.drawn.right,
    `${out.drawn.margin}px`,
    "with data, the credit ends at the x axis",
  );
  assert.strictEqual(out.plotArea, null, "the empty draw has no plot area");
  assert.strictEqual(
    out.empty.right,
    `${out.empty.margin}px`,
    "with none, it ends at the chart area",
  );
});

it("a saved long credit on a Plot is cut to the width from the plot area's left edge", async function () {
  const out = await render(
    '<div id="viz" style="width:600px;height:360px"></div>',
    ({data, credit, config}) =>
      new Promise(resolve => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .duration(0)
          .data(data)
          .config({...config, attribution: credit});
        viz.render(() => {
          window.HTMLAnchorElement.prototype.click = async function () {
            const markup = await (await fetch(this.href)).text();
            const host = document.body.appendChild(
              document.createElement("div"),
            );
            host.innerHTML = markup;
            const text = host.querySelector("text.d3plus-attribution-save");
            const box = text.getBBox();
            resolve({
              text: text.textContent,
              left: box.x,
              right: box.x + box.width,
              plotLeft: viz._margin.left + viz._plotArea.x,
              plotRight:
                viz._margin.left + viz._plotArea.x + viz._plotArea.width,
            });
          };
          window.d3plus.saveChart(viz, "svg");
        });
      }),
    {data: DATA, credit: LONG_CREDIT, config: PLOT},
  );
  assert.ok(out.text.endsWith("…"), "the credit is cut short");
  assert.ok(out.plotLeft > 20, "the plot starts right of the y axis labels");
  assert.ok(
    out.left >= out.plotLeft - 1,
    `it starts no further left than the plot area (${out.left} vs ${out.plotLeft})`,
  );
  assert.ok(out.left < out.plotLeft + 40, "and fills the width up to it");
  assert.ok(Math.abs(out.right - out.plotRight) < 1, "ending at the x axis");
});
