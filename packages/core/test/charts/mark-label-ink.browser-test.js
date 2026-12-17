import {it} from "vitest";
import assert from "~test/browser/assert.js";

import {render} from "~test/browser/render.js";

/**
    Labels drawn on marks pick pure black or white, whichever contrasts more
    with the mark, under the high-contrast themes, and keep the chart's own
    `colorDefaults` pair (#495057 or #f8f9fa) under every other theme.
*/

const box = '<div id="viz" style="width:600px;height:400px"></div>';

/** Draws `chart` with `theme` and lists its mark labels' fills. */
const labelFills = ([chart, theme, renderer]) =>
  new Promise(resolve => {
    const data = ["North", "South", "East", "West", "Central", "Coast"].map(
      (region, i) => ({region, year: 2024, sales: 40 - i * 4}),
    );
    const viz = new window.d3plus[chart]()
      .data(data)
      .groupBy("region")
      .theme(theme)
      .renderer(renderer)
      .duration(0)
      .select("#viz");
    if (chart === "Treemap") viz.sum("sales");
    if (chart === "Pie") viz.value("sales");
    if (chart === "BarChart") viz.x("region").y("sales");
    viz.render(() => {
      const fills = new Set();
      const walk = (n, inCells) => {
        const key = String(n.key);
        if (/axis/i.test(key)) return;
        const cells = inCells || key === "viz-chart-cells";
        if (cells && n.type === "text" && n.paint && n.paint.fill)
          fills.add(n.paint.fill);
        (n.children || []).forEach(c => walk(c, cells));
      };
      walk(viz._paintedScene.root, false);
      resolve([...fills]);
    });
  });

for (const renderer of ["svg", "canvas"])
  for (const chart of ["Treemap", "Pie", "BarChart"]) {
    it(`${chart} ${renderer}: high-contrast labels are pure black or white`, async () => {
      for (const theme of ["high-contrast", "high-contrast-dark"]) {
        const fills = await render(box, labelFills, [chart, theme, renderer]);
        assert.ok(fills.length, `${theme}: labels drawn`);
        for (const fill of fills)
          assert.ok(
            fill === "#000000" || fill === "#ffffff",
            `${theme}: ${fill}`,
          );
      }
    });

    it(`${chart} ${renderer}: other themes keep the colorDefaults pair`, async () => {
      for (const theme of ["light", "dark", "auto"]) {
        const fills = await render(box, labelFills, [chart, theme, renderer]);
        assert.ok(fills.length, `${theme}: labels drawn`);
        for (const fill of fills)
          assert.ok(
            fill === "#495057" || fill === "#f8f9fa",
            `${theme}: ${fill}`,
          );
      }
    });
  }
