import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";

/**
    `tooltipConfig.chart` in Chromium, on SVG and Canvas: hovering a bar that
    sums eleven years draws those years in a chart under the tooltip's table,
    in the chart's renderer, with a config function given the hovered row and
    its rows; the chart is reused while the tooltip moves between marks and
    torn down once it hides. A Plot's shared tooltip draws every series' rows
    at the hovered value, and an axis label's tooltip draws none.
*/

const countries = ["Brazil", "China", "Germany"];
const rows = countries.flatMap((country, c) =>
  Array.from({length: 11}, (_, t) => ({
    country,
    year: 2010 + t,
    value: 10 + c * 5 + t,
  })),
);

/**
    Runs in the page: draws a chart, and puts on `window` a function giving
    the client point at the middle of the mark whose row matches, and one
    describing the tooltip's chart.
*/
const setUp = async ({type, config: given, renderer, rows}) => {
  const d3plus = window.d3plus;
  // Config made in this page, so its objects are this page's plain objects.
  const config = JSON.parse(JSON.stringify(given));
  const viz = new d3plus[type]()
    .select("#viz")
    .data(JSON.parse(JSON.stringify(rows)))
    .renderer(renderer)
    .width(600)
    .height(400)
    .duration(0);
  window.__calls = [];
  const chart = config.tooltipConfig.chart;
  if (chart.config === "spy")
    chart.config = (d, i, rows) => {
      window.__calls.push({d, i, rows: rows.length});
      return {x: "year", y: "value", groupBy: "country"};
    };
  viz.config(config);
  window.__viz = viz;
  await new Promise(r => viz.render(r));
  window.__markPoint = (key, value) => {
    const surface = document.querySelector(
      renderer === "canvas" ? "#viz canvas" : "#viz svg",
    );
    const box = surface.getBoundingClientRect();
    let found;
    const walk = (n, x, y) => {
      const t = n.transform || {};
      const nx = x + (t.x || 0),
        ny = y + (t.y || 0);
      let d = n.datum;
      while (d && d.__d3plus__ && d.data) d = d.data;
      if (!found && n.type === "rect" && d && d[key] === value && n.shapeType)
        found = [nx + n.x + n.width / 2, ny + n.y + n.height / 2];
      for (const c of n.children || []) walk(c, nx, ny);
    };
    const c = viz._chartTransform || {x: 0, y: 0};
    for (const n of viz._chartScene || []) walk(n, c.x || 0, c.y || 0);
    return found && [box.left + found[0], box.top + found[1]];
  };
  window.__tooltipChart = () => {
    const slot = viz._tooltipClass._chartSlot;
    const node = document.querySelector(
      ".d3plus-tooltip .d3plus-tooltip-chart .d3plus-nested-chart",
    );
    const nested = slot.chart;
    return {
      shown: Boolean(node),
      drawn: nested ? nested._data.length : 0,
      renderer: nested ? nested._renderer || "svg" : null,
      canvas: Boolean(node && node.querySelector("canvas")),
      tooltip: nested ? nested.schema.tooltip(nested._data[0], 0) : null,
      uuid: nested ? nested._uuid : null,
      nested: document.querySelectorAll(".d3plus-nested-chart").length,
    };
  };
};

const hover = async (page, key, value) => {
  const point = await page.evaluate(
    ([k, v]) => window.__markPoint(k, v),
    [key, value],
  );
  assert.ok(point, `found the ${value} mark`);
  await page.mouse.move(point[0], point[1]);
  await page.waitForTimeout(150);
};

for (const renderer of ["svg", "canvas"]) {
  it(`tooltipConfig.chart draws the bar's eleven years, reuses its chart, and tears it down (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "BarChart",
        renderer,
        rows,
        config: {
          groupBy: "country",
          x: "country",
          y: "value",
          discrete: "x",
          legend: false,
          tooltipConfig: {chart: {type: "LinePlot", config: "spy"}},
        },
      });
      await hover(page, "country", "China");
      const first = await page.evaluate(() => window.__tooltipChart());
      assert.ok(first.shown, "the tooltip holds a chart");
      assert.strictEqual(first.drawn, 11, "it draws the bar's eleven rows");
      assert.strictEqual(first.renderer, renderer);
      assert.strictEqual(first.canvas, renderer === "canvas");
      assert.strictEqual(first.tooltip, false, "no tooltip of its own");
      const calls = await page.evaluate(() => window.__calls);
      assert.strictEqual(calls[0].d.country, "China");
      assert.strictEqual(calls[0].i, 0);
      assert.strictEqual(calls[0].rows, 11);

      // Straight onto the next bar: the same chart draws its rows.
      await hover(page, "country", "Germany");
      const second = await page.evaluate(() => window.__tooltipChart());
      assert.ok(second.shown);
      assert.strictEqual(second.drawn, 11);
      assert.strictEqual(second.nested, 1, "one nested chart on the page");
      const last = await page.evaluate(() => window.__calls.at(-1));
      assert.strictEqual(last.d.country, "Germany");

      // Leaving the chart hides the tooltip and tears the chart down.
      await page.mouse.move(5, 5);
      await page.waitForTimeout(150);
      const gone = await page.evaluate(() => window.__tooltipChart());
      assert.strictEqual(gone.shown, false);
      assert.strictEqual(gone.drawn, 0);
      assert.strictEqual(gone.nested, 0);
    });
  });
}

it("tooltipConfig.chart in a Plot's shared tooltip draws every series at the hovered value", async () => {
  await withPage('<div id="viz"></div>', async page => {
    await page.evaluate(setUp, {
      type: "LinePlot",
      renderer: "svg",
      rows,
      config: {
        groupBy: "country",
        x: "year",
        y: "value",
        tooltipConfig: {chart: {type: "LinePlot", config: "spy"}},
      },
    });
    const point = await page.evaluate(() => {
      const viz = window.__viz;
      const box = document.querySelector("#viz svg").getBoundingClientRect();
      const c = viz._chartTransform;
      return [
        box.left + c.x + viz._xAxis._getPosition(2015),
        box.top + c.y + viz._yAxis._getPosition(20),
      ];
    });
    await page.mouse.move(point[0], point[1]);
    await page.waitForTimeout(150);
    const out = await page.evaluate(() => window.__tooltipChart());
    assert.ok(out.shown);
    assert.strictEqual(out.drawn, 3, "one row per series");
    const calls = await page.evaluate(() => window.__calls);
    assert.strictEqual(calls.at(-1).rows, 3);
  });
});

it("an axis label's tooltip draws no chart", async () => {
  await withPage('<div id="viz"></div>', async page => {
    await page.evaluate(setUp, {
      type: "BarChart",
      renderer: "svg",
      rows,
      config: {
        groupBy: "country",
        x: "country",
        y: "value",
        discrete: "x",
        legend: false,
        xConfig: {title: "A country axis", titleTooltip: "Where the rows are"},
        tooltipConfig: {chart: {type: "LinePlot", config: "spy"}},
      },
    });
    const point = await page.evaluate(() => {
      const box = document.querySelector("#viz svg").getBoundingClientRect();
      const title = [...document.querySelectorAll("#viz svg text")].find(t =>
        t.textContent.includes("A country axis"),
      );
      const r = title.getBoundingClientRect();
      return [r.left + r.width / 2 || box.left, r.top + r.height / 2];
    });
    await page.mouse.move(point[0], point[1]);
    await page.waitForTimeout(150);
    const out = await page.evaluate(() => ({
      text: document.querySelector(".d3plus-tooltip")?.innerText || "",
      chart: window.__tooltipChart(),
    }));
    assert.ok(out.text.includes("Where the rows are"), out.text);
    assert.strictEqual(out.chart.shown, false);
  });
});
