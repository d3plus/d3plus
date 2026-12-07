import {describe, it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";

/**
    A line's markers, drawn (`lineMarkers`) or shown on hover, take the
    line's stroke, which follows `color` when it names another field than
    the series id.
*/

const countries = {Brazil: "Americas", Mexico: "Americas", France: "Europe"};
const data = Object.entries(countries).flatMap(([country, region], c) =>
  [2019, 2020, 2021].map((year, y) => ({
    country,
    region,
    year,
    value: 10 + c * 5 + y * 2,
  })),
);

/**
    Renders a LinePlot colored by region (or by `colors`, a region → color
    map) into #viz, kept as `window.__viz`.
*/
async function chart(renderer, lineMarkers, colors) {
  const opened = await openPage(
    '<div id="viz" style="width:600px;height:400px;font-family:sans-serif;"></div>',
  );
  await opened.page.evaluate(
    ([data, renderer, lineMarkers, colors]) =>
      new Promise(resolve => {
        const viz = new window.d3plus.LinePlot()
          .data(data)
          .groupBy("country")
          .color(colors ? d => colors[d.region] : "region")
          .x("year")
          .y("value")
          .lineMarkers(lineMarkers);
        window.__viz = viz;
        viz.renderer(renderer).duration(0).select("#viz").render(resolve);
      }),
    [data, renderer, lineMarkers, colors],
  );
  return opened;
}

/** The drawn lines' strokes and the circles' fills, from the chart scene or the painted one. */
function paints(page, painted) {
  return page.evaluate(painted => {
    const viz = window.__viz;
    const lines = new Set();
    const circles = [];
    const walk = nodes =>
      nodes.forEach(n => {
        const series = n.shapeType === "Line" && n.datum?.__d3plus__;
        if (series && !`${n.key}`.endsWith("::hit")) lines.add(n.paint?.stroke);
        if (n.shapeType === "Circle" && n.type === "circle")
          circles.push(n.paint?.fill);
        if (n.children) walk(n.children);
      });
    walk(painted ? [viz._paintedScene.root] : viz._chartScene);
    return {lines: [...lines], circles};
  }, painted);
}

describe.each(["svg", "canvas"])("line marker colors (%s)", renderer => {
  it("drawn markers take their line's stroke", async () => {
    const {page, close} = await chart(renderer, true);
    try {
      const {lines, circles} = await paints(page, false);
      assert.strictEqual(lines.length, 2, "one stroke per region");
      assert.strictEqual(circles.length, data.length, "a marker per row");
      for (const fill of circles)
        assert.ok(lines.includes(fill), `${fill} is a line's stroke`);
      assert.strictEqual(new Set(circles).size, 2, "one fill per region");
    } finally {
      await close();
    }
  });

  it("markers follow a `color` function's colors", async () => {
    const colors = {Americas: "#e8590c", Europe: "#1c7ed6"};
    const {page, close} = await chart(renderer, true, colors);
    try {
      const {lines, circles} = await paints(page, false);
      assert.strictEqual(lines.length, 2, "one stroke per color");
      for (const fill of circles)
        assert.ok(lines.includes(fill), `${fill} is a line's stroke`);
      assert.strictEqual(new Set(circles).size, 2, "one fill per color");
    } finally {
      await close();
    }
  });

  it("hover markers take their line's stroke", async () => {
    const {page, close} = await chart(renderer, false);
    try {
      const box = await page.evaluate(() =>
        document.querySelector("#viz").getBoundingClientRect().toJSON(),
      );
      await page.mouse.move(box.left + 5, box.top + 5);
      await page.mouse.move(
        box.left + box.width / 2,
        box.top + box.height / 2,
        {
          steps: 3,
        },
      );
      await page.waitForTimeout(80);
      const {lines, circles} = await paints(page, true);
      assert.ok(circles.length >= 3, "a hover marker on each line");
      for (const fill of circles)
        assert.ok(lines.includes(fill), `${fill} is a line's stroke`);
    } finally {
      await close();
    }
  });
});
