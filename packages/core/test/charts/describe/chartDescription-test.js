import {it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";

import {useJsdom} from "~test/jsdom.js";
import {BarChart} from "../../../index.ts";
import {
  chartDesc,
  describesItself,
} from "../../../src/charts/describe/chartDesc.ts";
import {
  applyChartDescription,
  chartDescription,
  updateChartDescription,
} from "../../../src/charts/describe/chartDescription.ts";

useJsdom();

it("describesItself: unset or empty svgDesc writes one, a string or false doesn't", () => {
  assert.strictEqual(describesItself({schema: {}}), true);
  assert.strictEqual(describesItself({schema: {svgDesc: ""}}), true);
  assert.strictEqual(describesItself({schema: {svgDesc: "Mine"}}), false);
  assert.strictEqual(describesItself({schema: {svgDesc: false}}), false);
});

it("chartDesc shows svgDesc, else the written one, else nothing", () => {
  const written = "Written.";
  assert.strictEqual(
    chartDesc({schema: {svgDesc: "Mine"}, _description: written}),
    "Mine",
  );
  assert.strictEqual(
    chartDesc({schema: {svgDesc: ""}, _description: written}),
    written,
  );
  assert.strictEqual(
    chartDesc({schema: {svgDesc: false}, _description: written}),
    "",
  );
  assert.strictEqual(chartDesc({schema: {}}), "");
});

/** A BarChart as its last draw left it, without drawing. */
const drawn = () => {
  const viz = new BarChart();
  Object.assign(viz, {
    _filteredData: [
      {id: "a", x: "A", y: 1},
      {id: "b", x: "B", y: 3},
    ],
    _x: d => d.x,
    _y: d => d.y,
    _xKey: "x",
    _yKey: "y",
    _id: d => d.id,
    _drawLabel: d => d.id,
  });
  viz.schema.discrete = "x";
  return viz;
};

it("chartDescription writes the chart's facts in its locale", () => {
  const viz = drawn();
  assert.strictEqual(
    chartDescription(viz),
    "Bar chart of y by x, with 2 items. Values range from 1 (a, A) to 3 (b, B).",
  );
  viz.locale("es-ES");
  assert.match(
    chartDescription(viz),
    /^Gráfico de barras de y por x, con 2 elementos\./,
  );
});

it("chartDescription writes nothing when the data can't be read", () => {
  const viz = drawn();
  viz._id = () => {
    throw new Error("unreadable");
  };
  assert.strictEqual(chartDescription(viz), "");
});

it("updateChartDescription writes one only while the chart describes itself", () => {
  const viz = drawn();
  updateChartDescription(viz);
  assert.match(viz._description, /^Bar chart/);
  viz.svgDesc("Mine");
  updateChartDescription(viz);
  assert.strictEqual(viz._description, undefined);
});

it("applyChartDescription fills the <desc> and labels a canvas", () => {
  const viz = drawn();
  const svg = document.body.appendChild(
    document.createElementNS("http://www.w3.org/2000/svg", "svg"),
  );
  const desc = svg.appendChild(
    document.createElementNS("http://www.w3.org/2000/svg", "desc"),
  );
  const canvas = document.createElement("canvas");
  viz._select = select(svg);
  viz._description = "Written.";
  applyChartDescription(viz);
  assert.strictEqual(desc.textContent, "Written.");
  assert.strictEqual(
    canvas.getAttribute("role"),
    null,
    "SVG leaves canvases be",
  );

  viz._renderer = "canvas";
  viz._sceneRenderer = {elements: () => [canvas]};
  viz.title("Sales");
  applyChartDescription(viz);
  assert.strictEqual(canvas.getAttribute("role"), "img");
  assert.strictEqual(canvas.getAttribute("aria-label"), "Sales. Written.");
  assert.strictEqual(canvas.getAttribute("aria-hidden"), "true", "ariaHidden");

  viz.ariaHidden(false).svgDesc(false);
  applyChartDescription(viz);
  assert.strictEqual(desc.textContent, "");
  assert.strictEqual(canvas.getAttribute("aria-label"), "Sales");
  assert.strictEqual(canvas.getAttribute("aria-hidden"), null);
});
