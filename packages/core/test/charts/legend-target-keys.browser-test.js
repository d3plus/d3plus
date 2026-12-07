import {it} from "vitest";
import {userEvent} from "vitest/browser";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `legendTarget`, on SVG and Canvas: the legend shows even where the chart
    hides it by default (unless `legend: false`), lays out with the chart's
    `legendConfig`, holds a Tab stop of its own that the real keyboard
    drives like an in-chart legend, and saved images draw it back in.
*/

const data = [];
for (const id of ["Alpha", "Beta", "Gamma", "Delta"])
  for (const year of [2020, 2021, 2022])
    data.push({id, year, value: 10 + id.length * 3 + (year - 2020) * 2});

/** In-page helpers: a target legend's entry rects (in surface coordinates), and waiting a paint. */
const helpers = `
  window.settle = () =>
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40))));
  window.entries = viz => {
    const out = [];
    const walk = (node, x, y) => {
      const t = node.transform || {};
      x += t.x || 0;
      y += t.y || 0;
      if (node.type === "rect" && node.datum && !String(node.key).endsWith("::hit")) {
        let d = node.datum;
        while (d && d.__d3plus__ && d.data) d = d.data;
        if (d && d.id) out.push({id: d.id, x: x + node.x, y: y + node.y});
      }
      (node.children || []).forEach(c => walk(c, x, y));
    };
    const scene = viz._legendTarget && viz._legendTarget.scene;
    if (scene) walk(scene.root, 0, 0);
    return out;
  };
  window.keys = (node, out = []) => {
    out.push(node.key);
    (node.children || []).forEach(c => window.keys(c, out));
    return out;
  };
`;

const page = fn => new Function("arg", `${helpers}; return (${fn})(arg);`);

const box =
  "<div id='viz' style='width:500px;height:300px'></div><div id='legend' style='width:500px'></div>";

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] shows a legend the chart hides by default, unless legend is false`, async () => {
    const out = await render(
      box,
      page(async ({data, renderer}) => {
        // A line plot labels its lines, so it hides its legend by default.
        const make = extra =>
          new window.d3plus.LinePlot()
            .select("#viz")
            .renderer(renderer)
            .duration(0)
            .config({data, groupBy: "id", x: "year", y: "value", ...extra});
        const inside = make({});
        await new Promise(r => inside.render(r));
        const hiddenInside = inside._legendClass._data?.length ?? 0;
        inside.destroy();
        const viz = make({legendTarget: "#legend"});
        await new Promise(r => viz.render(r));
        const shown = window.entries(viz).length;
        viz.legend(false);
        await new Promise(r => viz.render(r));
        return {hiddenInside, shown, off: window.entries(viz).length};
      }),
      {data, renderer},
    );
    assert.deepStrictEqual(out, {hiddenInside: 0, shown: 4, off: 0});
  });

  it(`[${renderer}] lays out with legendConfig: a column when it says so, else rows in a wide element`, async () => {
    const out = await render(
      box,
      page(async ({data, renderer}) => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .renderer(renderer)
          .duration(0)
          .config({
            data,
            groupBy: "id",
            x: "year",
            y: "value",
            legendTarget: "#legend",
          });
        await new Promise(r => viz.render(r));
        const spread = () => {
          const e = window.entries(viz);
          return {
            xs: new Set(e.map(d => Math.round(d.x))).size,
            ys: new Set(e.map(d => Math.round(d.y))).size,
          };
        };
        const rows = spread();
        viz.legendConfig({direction: "column", align: "left"});
        await new Promise(r => viz.render(r));
        return {rows, column: spread()};
      }),
      {data, renderer},
    );
    assert.deepStrictEqual(out.rows, {xs: 4, ys: 1});
    assert.deepStrictEqual(out.column, {xs: 1, ys: 4});
  });

  it(`[${renderer}] the real keyboard: its own Tab stop, arrows move with a ring, Enter hides, Shift+Enter highlights, Escape leaves`, async () => {
    const out = await render(
      box,
      page(async ({data, renderer}) => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .renderer(renderer)
          .duration(0)
          .config({
            data,
            groupBy: "id",
            x: "year",
            y: "value",
            legendTarget: "#legend",
          });
        await new Promise(r => viz.render(r));
        window.viz = viz;
        const tab = document.querySelector("#legend .d3plus-keyboard-nav");
        const chartTab = document.querySelector("#viz .d3plus-keyboard-nav");
        return {
          tabindex: tab.getAttribute("tabindex"),
          label: tab.getAttribute("aria-label"),
          after: !!(
            chartTab.compareDocumentPosition(tab) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ),
        };
      }),
      {data, renderer},
    );
    assert.deepStrictEqual(out, {tabindex: "0", label: "Legend", after: true});
    document.querySelector("#legend .d3plus-keyboard-nav").focus();
    await window.settle();
    const state = () => {
      const {viz} = window;
      const keys = viz._legendTarget.keys;
      return {
        current: keys.current,
        live: keys.live.textContent,
        ring: window.keys(viz._legendTarget.scene.root).includes("viz-focus"),
        hidden: [...viz._hidden],
        solo: [...viz._solo],
      };
    };
    const first = state();
    await userEvent.keyboard("{ArrowRight}");
    await window.settle();
    const second = state();
    await userEvent.keyboard("{Enter}");
    await window.settle();
    const hidden = state();
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await window.settle();
    const solo = state();
    await userEvent.keyboard("{Escape}");
    await window.settle();
    const left = state();
    assert.ok(first.current && first.ring, JSON.stringify(first));
    assert.ok(first.live.length > 0, "announces the entry");
    assert.ok(second.current !== first.current && second.ring);
    assert.strictEqual(hidden.hidden.length, 1, "Enter hides it");
    assert.ok(solo.solo.length === 1, JSON.stringify(solo));
    assert.deepStrictEqual([left.current, left.ring], [null, false]);
  });

  it(`[${renderer}] saved images draw the legend back in, on its legendPosition's side`, async () => {
    const out = await render(
      box,
      page(async ({data, renderer}) => {
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .renderer(renderer)
          .duration(0)
          .config({
            data,
            groupBy: "id",
            x: "year",
            y: "value",
            legendTarget: "#legend",
            legendPosition: "bottom",
          });
        await new Promise(r => viz.render(r));
        const size = markup => {
          const svg = new DOMParser().parseFromString(
            markup,
            "image/svg+xml",
          ).documentElement;
          return {
            width: Number(svg.getAttribute("width")),
            height: Number(svg.getAttribute("height")),
            legend: svg.querySelectorAll('[data-key="viz-legend"]').length,
            text: svg.textContent.includes("Gamma"),
          };
        };
        const bottom = size(viz.toSVGString());
        viz.legendPosition("left");
        await new Promise(r => viz.render(r));
        const left = size(viz.toSVGString());
        viz.legendTarget(false);
        await new Promise(r => viz.render(r));
        return {bottom, left, inside: size(viz.toSVGString())};
      }),
      {data, renderer},
    );
    assert.strictEqual(out.bottom.width, 500);
    assert.ok(out.bottom.height > 300, JSON.stringify(out.bottom));
    assert.ok(out.bottom.legend >= 1 && out.bottom.text);
    assert.ok(out.left.width > 500 && out.left.height === 300);
    assert.deepStrictEqual(
      [out.inside.width, out.inside.height],
      [500, 300],
      "a legend drawn inside the chart changes nothing",
    );
  });
}

it("a Dashboard's saved image draws its target legend back in", async () => {
  const out = await render(
    "<div id='legend' style='width:800px'></div><div id='dash' style='width:800px;height:300px'></div>",
    page(async ({data}) => {
      const dash = new window.d3plus.Dashboard()
        .select("#dash")
        .duration(0)
        .config({
          legendTarget: "#legend",
          legendPosition: "top",
          charts: [
            {
              chart: "BarChart",
              config: {data, groupBy: "id", x: "year", y: "value"},
            },
            {
              chart: "LinePlot",
              config: {data, groupBy: "id", x: "year", y: "value"},
            },
          ],
        });
      await new Promise(r => dash.render(r));
      await window.settle();
      const svg = new DOMParser().parseFromString(
        dash.toSVGString(),
        "image/svg+xml",
      ).documentElement;
      return {
        height: Number(svg.getAttribute("height")),
        legend: svg.querySelectorAll('[data-key="viz-legend"]').length,
      };
    }),
    {data},
  );
  assert.ok(out.height > 300, JSON.stringify(out));
  assert.ok(out.legend >= 1);
});

window.settle = () =>
  new Promise(r =>
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40))),
  );
