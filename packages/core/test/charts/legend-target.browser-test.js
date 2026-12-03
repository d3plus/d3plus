import {it} from "vitest";
import {commands} from "vitest/browser";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `legendTarget`, on SVG and Canvas: the chart's legend paints in another
    page element, at that element's width, and the chart takes its margin
    back; the real pointer over it dims the chart, shows the entry's
    tooltip beside it, and a click hides an entry (with Back to undo it);
    linked charts follow it; a Dashboard's merged legend moves too; turning
    it off, or destroying the chart, empties the element.
*/

const data = [];
for (const id of ["Alpha", "Beta", "Gamma", "Delta"])
  for (const year of [2020, 2021, 2022])
    data.push({id, year, value: 10 + id.length * 3 + (year - 2020) * 2});

/** In-page helpers: the client center of a target legend entry, and waiting a paint. */
const helpers = `
  window.settle = () =>
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40))));
  window.entry = (viz, id) => {
    const state = viz._legendTarget;
    const origin = state.host.querySelector("svg, canvas").getBoundingClientRect();
    let found = null;
    const walk = (node, x, y) => {
      if (found) return;
      const t = node.transform || {};
      x += t.x || 0;
      y += t.y || 0;
      if (node.type === "rect" && node.datum && !String(node.key).endsWith("::hit")) {
        let d = node.datum;
        while (d && d.__d3plus__ && d.data) d = d.data;
        if (d && d.id === id)
          found = {x: origin.left + x + node.x + node.width / 2, y: origin.top + y + node.y + node.height / 2};
      }
      (node.children || []).forEach(c => walk(c, x, y));
    };
    walk(state.scene.root, 0, 0);
    return found;
  };
`;

/** In-page: each id's lowest painted opacity among a scene's rects. */
const opacities = `
  window.opacities = root => {
    const out = {};
    const walk = (node, parent) => {
      const o = (node.paint && typeof node.paint.opacity === "number" ? node.paint.opacity : 1) * parent;
      if (node.type === "rect" && node.datum) {
        let d = node.datum;
        while (d && d.__d3plus__ && d.data) d = d.data;
        if (d && d.id) out[d.id] = Math.min(out[d.id] ?? 1, o);
      }
      (node.children || []).forEach(c => walk(c, typeof node.opacity === "number" ? o * node.opacity : o));
    };
    walk(root, 1);
    return out;
  };
`;

const page = fn =>
  new Function("arg", `${helpers}; ${opacities}; return (${fn})(arg);`);

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] paints the legend in the element, sized to it, and the chart takes its margin back`, async () => {
    const out = await render(
      "<div id='viz' style='width:500px;height:300px'></div><div id='legend' style='width:120px;padding:0 10px'></div>",
      page(async ({data, renderer}) => {
        const make = target =>
          new window.d3plus.BarChart()
            .renderer(renderer)
            .duration(0)
            .config({
              data,
              groupBy: "id",
              x: "year",
              y: "value",
              stacked: true,
              legendTarget: target,
            });
        const viz = make("#legend").select("#viz");
        await new Promise(r => viz.render(r));
        const host = document.querySelector("#legend .d3plus-legend-target");
        const surface = host.querySelector(renderer);
        const legendInChart = [];
        const walk = n => {
          if (n.interactionGroup === "legend") legendInChart.push(n.key);
          (n.children || []).forEach(walk);
        };
        walk(viz._paintedScene.root);
        return {
          surface: [
            surface.getAttribute("width") || surface.width,
            host.style.height !== "0px",
          ],
          legendWidth: viz._legendClass.schema.width,
          margin: viz._margin.bottom + viz._margin.right,
          legendInChart: legendInChart.length,
          entries: viz._legendTarget.scene
            ? !!window.entry(viz, "Alpha")
            : false,
        };
      }),
      {data, renderer},
    );
    assert.strictEqual(
      out.legendWidth,
      120,
      "the element's width inside its padding",
    );
    assert.ok(out.surface[1], "the host is as tall as the legend");
    assert.strictEqual(
      out.legendInChart,
      0,
      "the chart's own scene leaves it out",
    );
    assert.ok(out.margin < 20, `no legend margin: ${out.margin}`);
    assert.ok(out.entries);
  });

  it(`[${renderer}] the real pointer: hover dims the chart and shows the tooltip beside the legend; a click hides an entry; Back undoes it`, async () => {
    window.commands = commands;
    const out = await render(
      "<div id='viz' style='width:500px;height:300px'></div><div id='legend' style='width:500px'></div>",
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
        const at = window.entry(viz, "Beta");
        await window.commands.mouseMove(at.x, at.y);
        await window.settle();
        const tooltip = document.querySelector(".d3plus-tooltip");
        const box = tooltip?.getBoundingClientRect();
        const legendBox = document
          .querySelector("#legend")
          .getBoundingClientRect();
        const out = {
          dimmed: window.opacities(viz._legendTarget.scene.root),
          chartDimmed: window.opacities(viz._paintedScene.root),
          tooltipNearLegend: box
            ? Math.abs(box.top - legendBox.top) < 200
            : false,
          tooltipText: tooltip?.textContent.includes("Beta"),
        };
        await window.commands.mouseClick(at.x, at.y);
        await window.settle();
        out.hidden = [...viz._hidden];
        out.drawn = new Set(viz._filteredData.map(d => d.id)).size;
        await window.commands.mouseMove(1, 700);
        await window.settle();
        document.querySelector("#viz .back-control").click();
        await window.settle();
        out.back = [...viz._hidden];
        return out;
      }),
      {data, renderer},
    );
    assert.ok(
      out.dimmed.Alpha < 1 && out.dimmed.Beta === 1,
      JSON.stringify(out.dimmed),
    );
    assert.ok(
      out.chartDimmed.Alpha < 1 && out.chartDimmed.Beta === 1,
      JSON.stringify(out.chartDimmed),
    );
    assert.ok(out.tooltipText, "the entry's tooltip");
    assert.ok(out.tooltipNearLegend, "anchored at the target legend");
    assert.deepStrictEqual(out.hidden, ["Beta"]);
    assert.strictEqual(out.drawn, 3);
    assert.deepStrictEqual(out.back, []);
  });

  it(`[${renderer}] turning it off draws the legend back inside; destroying the chart empties the element`, async () => {
    const out = await render(
      "<div id='viz' style='width:500px;height:300px'></div><div id='legend' style='width:500px'></div>",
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
        const count = () =>
          document.querySelectorAll("#legend .d3plus-legend-target").length;
        const inChart = () => {
          let n = 0;
          const walk = node => {
            if (node.interactionGroup === "legend") n++;
            (node.children || []).forEach(walk);
          };
          walk(viz._paintedScene.root);
          return n > 0;
        };
        const out = {on: [count(), inChart()]};
        viz.legendTarget(false);
        await new Promise(r => viz.render(r));
        out.off = [count(), inChart()];
        viz.legendTarget(document.getElementById("legend"));
        await new Promise(r => viz.render(r));
        viz.renderer(renderer === "svg" ? "canvas" : "svg");
        await new Promise(r => viz.render(r));
        out.switched = [count(), viz._legendTarget.kind];
        viz.destroy();
        out.destroyed = count();
        return out;
      }),
      {data, renderer},
    );
    assert.deepStrictEqual(out.on, [1, false]);
    assert.deepStrictEqual(out.off, [0, true]);
    assert.deepStrictEqual(out.switched, [
      1,
      renderer === "svg" ? "canvas" : "svg",
    ]);
    assert.strictEqual(out.destroyed, 0);
  });

  it(`[${renderer}] one target legend for a link group: hiding an entry hides it in every linked chart`, async () => {
    window.commands = commands;
    const out = await render(
      "<div id='a' style='width:400px;height:260px'></div><div id='b' style='width:400px;height:260px'></div><div id='legend' style='width:600px'></div>",
      page(async ({data, renderer}) => {
        const rows = data.filter(d => d.year === 2022);
        const a = new window.d3plus.Treemap()
          .select("#a")
          .renderer(renderer)
          .duration(0)
          .config({
            data: rows,
            groupBy: "id",
            sum: "value",
            link: "lt",
            legend: true,
            legendTarget: "#legend",
          });
        const b = new window.d3plus.Pie()
          .select("#b")
          .renderer(renderer)
          .duration(0)
          .config({
            data: rows,
            groupBy: "id",
            value: "value",
            link: "lt",
            legend: false,
          });
        await new Promise(r => a.render(r));
        await new Promise(r => b.render(r));
        const at = window.entry(a, "Gamma");
        await window.commands.mouseClick(at.x, at.y);
        await window.settle();
        await window.settle();
        return [[...a._hidden], [...b._hidden]];
      }),
      {data, renderer},
    );
    assert.deepStrictEqual(out, [["Gamma"], ["Gamma"]]);
  });

  it(`[${renderer}] a Dashboard's merged legend paints in the target`, async () => {
    const out = await render(
      "<div id='legend' style='width:800px'></div><div id='dash' style='width:800px;height:300px'></div>",
      page(async ({data, renderer}) => {
        const dash = new window.d3plus.Dashboard()
          .select("#dash")
          .renderer(renderer)
          .duration(0)
          .config({
            legendTarget: "#legend",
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
        return {
          hosts: document.querySelectorAll("#legend .d3plus-legend-target")
            .length,
          entries: ["Alpha", "Delta"].map(id => !!window.entry(dash, id)),
        };
      }),
      {data, renderer},
    );
    assert.strictEqual(out.hosts, 1);
    assert.deepStrictEqual(out.entries, [true, true]);
  });
}
