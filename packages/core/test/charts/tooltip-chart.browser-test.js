import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";

/**
    `tooltipConfig.chart` in Chromium, on SVG and Canvas: hovering a bar that
    sums eleven years draws those years in a chart under the tooltip's table,
    in the chart's renderer and the bar's color, as wide as the tooltip and
    120 pixels tall, with a config function given the hovered row, its rows,
    and the chart; the chart is reused while the tooltip moves between marks
    and torn down once it hides. A Plot's shared tooltip draws every series'
    rows at the hovered value, an axis label's the rows at that label, a
    trend line's the rows it is fit to, and a marginal mark's its points'.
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
    chart.config = ({d, i, rows, viz: host}) => {
      window.__calls.push({d, i, rows: rows.length, host: host === viz});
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
      if (!found && n.type === "rect" && d && d[key] === value && n.shapeType) {
        found = [nx + n.x + n.width / 2, ny + n.y + n.height / 2];
      }
      if (
        n.type === "rect" &&
        d &&
        d[key] === value &&
        n.paint &&
        n.paint.fill !== "transparent"
      ) {
        window.__markColor = n.paint.fill;
      }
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
    const box = document.querySelector(".d3plus-tooltip .d3plus-tooltip-chart");
    const colors = nested
      ? [...new Set(nested._data.map((d, i) => nested.schema.color(d, i)))]
      : [];
    const painted = new Set();
    const walk = n => {
      const paint = n.paint || {};
      const color = n.shapeType === "Line" ? paint.stroke : paint.fill;
      if (
        n.shapeType &&
        n.interactionGroup !== "legend" &&
        !String(n.key).endsWith("::hit") &&
        color &&
        color !== "transparent" &&
        color !== "none"
      )
        painted.add(color);
      (n.children || []).forEach(walk);
    };
    if (nested && nested._paintedScene) walk(nested._paintedScene.root);
    return {
      colors,
      painted: [...painted],
      width: node ? node.offsetWidth : 0,
      height: node ? node.offsetHeight : 0,
      boxWidth: box ? box.clientWidth : 0,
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
      assert.strictEqual(first.width, first.boxWidth, "as wide as the tooltip");
      assert.strictEqual(first.height, 120);
      const markColor = await page.evaluate(() => window.__markColor);
      assert.deepStrictEqual(first.colors, [markColor], "in the bar's color");
      assert.strictEqual(first.painted.length, 1, "one line, in one color");
      const calls = await page.evaluate(() => window.__calls);
      assert.strictEqual(calls[0].d.country, "China");
      assert.strictEqual(calls[0].i, 0);
      assert.strictEqual(calls[0].rows, 11);
      assert.strictEqual(calls[0].host, true, "given the chart");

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
    assert.strictEqual(out.colors.length, 3, "each in its series' color");
    assert.strictEqual(out.painted.length, 3, "three bars, three colors");
    const calls = await page.evaluate(() => window.__calls);
    assert.strictEqual(calls.at(-1).rows, 3);
  });
});

it("an axis label's tooltip draws the rows at its tick, and its title's every row", async () => {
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
        xConfig: {
          title: "A country axis",
          titleTooltip: "Where the rows are",
          tickTooltip: "A country",
        },
        tooltipConfig: {chart: {type: "LinePlot", config: "spy"}},
      },
    });
    const hoverText = async text => {
      const point = await page.evaluate(text => {
        const label = [...document.querySelectorAll("#viz svg text")].find(
          t => t.textContent === text,
        );
        const r = label.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }, text);
      await page.mouse.move(point[0], point[1]);
      await page.waitForTimeout(150);
      return page.evaluate(() => ({
        text: document.querySelector(".d3plus-tooltip")?.innerText || "",
        chart: window.__tooltipChart(),
      }));
    };
    const title = await hoverText("A country axis");
    assert.ok(title.text.includes("Where the rows are"), title.text);
    assert.ok(title.chart.shown);
    assert.strictEqual(title.chart.drawn, 33, "every row");
    assert.strictEqual(title.chart.colors.length, 3, "each in its bar's color");
    assert.strictEqual(
      title.chart.painted.length,
      3,
      "three lines, three colors",
    );
    await page.mouse.move(5, 5);
    await page.waitForTimeout(150);
    const tick = await hoverText("China");
    assert.ok(tick.text.includes("A country"), tick.text);
    assert.strictEqual(tick.chart.drawn, 11, "China's rows");
    assert.strictEqual(tick.chart.colors.length, 1);
  });
});

it("a trend line's tooltip draws the rows it is fit to, in its color", async () => {
  await withPage('<div id="viz"></div>', async page => {
    await page.evaluate(setUp, {
      type: "Plot",
      renderer: "svg",
      rows,
      config: {
        groupBy: ["country", "year"],
        x: "year",
        y: "value",
        trendLine: true,
        tooltipConfig: {chart: {type: "LinePlot", config: "spy"}},
      },
    });
    const point = await page.evaluate(() => {
      const group = document.querySelector('#viz [data-key^="plot-trend-"]');
      const line = [...group.querySelectorAll("path")].find(
        p => !/::hit$/.test(p.getAttribute("data-key") || ""),
      );
      window.__trendColor = line.getAttribute("stroke");
      const p = line.getPointAtLength(line.getTotalLength() * 0.55);
      const s = new DOMPoint(p.x, p.y).matrixTransform(line.getScreenCTM());
      return [s.x, s.y];
    });
    await page.mouse.move(point[0], point[1]);
    await page.waitForTimeout(150);
    const out = await page.evaluate(() => window.__tooltipChart());
    assert.ok(out.shown, "the trend's tooltip holds a chart");
    assert.strictEqual(out.drawn, 11, "its series' rows");
    const color = await page.evaluate(() => window.__trendColor);
    assert.deepStrictEqual(out.colors, [color]);
  });
});

it("a marginal mark's tooltip draws its points' rows", async () => {
  await withPage('<div id="viz"></div>', async page => {
    await page.evaluate(setUp, {
      type: "Plot",
      renderer: "svg",
      rows,
      config: {
        groupBy: ["country", "year"],
        x: "year",
        y: "value",
        marginals: "histogram",
        tooltipConfig: {chart: {type: "LinePlot", config: "spy"}},
      },
    });
    const out = await page.evaluate(async () => {
      const viz = window.__viz;
      const walk = n => [n, ...(n.children || []).flatMap(walk)];
      const bin = viz._chartScene
        .flatMap(walk)
        .find(n => n.marginal && n.marginal.rows.length > 1);
      const send = (type, node) =>
        viz._routeSceneEvent({
          type,
          point: [1, 1],
          pick: {node, datum: node.datum, index: node.index},
          nativeEvent: {type, stopPropagation() {}, clientX: 300, clientY: 200},
        });
      send("mouseenter", bin);
      send("mousemove", bin);
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 50)));
      return {count: bin.marginal.rows.length, chart: window.__tooltipChart()};
    });
    assert.ok(out.chart.shown, "the marginal's tooltip holds a chart");
    assert.strictEqual(out.chart.drawn, out.count, "the bin's rows");
  });
});
