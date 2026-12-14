import {it} from "vitest";
import assert from "~test/browser/assert.js";

import {render} from "~test/browser/render.js";
import states from "../../dev/charts/Geomap/State.json";
import population from "../../dev/charts/Geomap/state-population.json";

/**
    Generated chart descriptions through the chart API: with `svgDesc` unset
    a chart writes one from its data into its `<desc>` (and, on Canvas, the
    canvas's accessible label), in its locale; a string replaces it and
    `false` removes it.
*/

const box = '<div id="viz" style="width:600px;height:360px"></div>';

const sales = [];
for (const region of ["North", "South", "East"])
  [2020, 2021, 2022, 2023].forEach((year, y) => {
    const base = {North: 30, South: 42, East: 54}[region];
    const step = {North: 8, South: 3, East: -2}[region];
    sales.push({region, year, sales: base + y * step});
  });

/**
    Draws `chart` with `config` (labeled by its `labelKey` field, and sized
    by an unnamed accessor of its `sumKey` field, when they name one) and
    reports its description surfaces.
*/
const describe = ([chart, {labelKey, sumKey, ...config}, renderer]) =>
  new Promise(resolve => {
    const viz = new window.d3plus[chart]()
      .select("#viz")
      .renderer(renderer || "svg")
      .duration(0)
      .config(config);
    if (labelKey) viz.label(d => d[labelKey]);
    if (sumKey) viz.sum(d => d[sumKey]);
    viz.render(() => {
      const desc = document.querySelector("#viz desc");
      const canvas = document.querySelector("#viz canvas");
      const host = document.querySelector("#viz .d3plus-keyboard-nav");
      resolve({
        desc: desc ? desc.textContent : null,
        describedBy: host ? host.getAttribute("aria-describedby") : null,
        descId: desc ? desc.id : null,
        canvasRole: canvas ? canvas.getAttribute("role") : null,
        canvasLabel: canvas ? canvas.getAttribute("aria-label") : null,
      });
    });
  });

const line = {
  data: sales,
  groupBy: "region",
  x: "year",
  y: "sales",
  title: "Sales over time",
  xConfig: {title: "Year"},
  yConfig: {title: "Sales"},
};
const lineDesc =
  "Line chart of Sales by Year, with 3 series. Values range from 30 (North, 2020) to 54 (North, 2023). The total rose from 126 in 2020 to 153 in 2023.";

for (const renderer of ["svg", "canvas"]) {
  it(`LinePlot ${renderer}: writes its description into <desc> and the keyboard host`, async () => {
    const out = await render(box, describe, ["LinePlot", line, renderer]);
    assert.strictEqual(out.desc, lineDesc);
    assert.ok(
      out.describedBy.split(" ").includes(out.descId),
      "the keyboard host is described by it",
    );
    if (renderer === "canvas") {
      assert.strictEqual(out.canvasRole, "img");
      assert.strictEqual(out.canvasLabel, `Sales over time. ${lineDesc}`);
    }
  });

  it(`LinePlot ${renderer}: a string svgDesc replaces it, and false removes it`, async () => {
    const custom = await render(box, describe, [
      "LinePlot",
      {...line, svgDesc: "Custom."},
      renderer,
    ]);
    assert.strictEqual(custom.desc, "Custom.");
    const none = await render(box, describe, [
      "LinePlot",
      {...line, svgDesc: false},
      renderer,
    ]);
    assert.strictEqual(none.desc, "");
    assert.ok(!none.describedBy.split(" ").includes(none.descId));
    if (renderer === "canvas") {
      assert.strictEqual(custom.canvasLabel, "Sales over time. Custom.");
      assert.strictEqual(none.canvasLabel, "Sales over time");
    }
  });
}

for (const renderer of ["svg", "canvas"]) {
  it(`Treemap ${renderer}: an unnamed measure reads as "value"`, async () => {
    const out = await render(box, describe, [
      "Treemap",
      {
        data: sales.filter(d => d.year === 2023),
        groupBy: "region",
        sumKey: "sales",
      },
      renderer,
    ]);
    assert.ok(out.desc.startsWith("Treemap of value, with 3 items."), out.desc);
    if (renderer === "canvas")
      assert.ok(out.canvasLabel.includes("Treemap of value"), out.canvasLabel);
  });

  it(`BarChart ${renderer}: no data says so after the intro`, async () => {
    const out = await render(box, describe, [
      "BarChart",
      {...line, data: [], title: "Empty"},
      renderer,
    ]);
    assert.strictEqual(
      out.desc,
      "Bar chart of Sales by Year. No data to display.",
    );
    if (renderer === "canvas")
      assert.strictEqual(
        out.canvasLabel,
        "Empty. Bar chart of Sales by Year. No data to display.",
      );
  });
}

for (const [locale, text] of [
  ["es-ES", "Gráfico de barras de Sales por Year. No hay datos para mostrar."],
  ["pt-BR", "Gráfico de barras de Sales por Year. Não há dados para exibir."],
]) {
  it(`BarChart: no data, in ${locale}`, async () => {
    const out = await render(box, describe, [
      "BarChart",
      {...line, data: [], locale},
    ]);
    assert.strictEqual(out.desc, text);
  });
}

it("LinePlot: describes itself in the chart's locale", async () => {
  const out = await render(box, describe, [
    "LinePlot",
    {...line, locale: "es-ES"},
  ]);
  assert.strictEqual(
    out.desc,
    "Gráfico de líneas de Sales por Year, con 3 series. Los valores van de 30 (North, 2020) a 54 (North, 2023). El total subió de 126 en 2020 a 153 en 2023.",
  );
});

it("BarChart: one bar per category reads as items, without a trend", async () => {
  const out = await render(box, describe, [
    "BarChart",
    {
      data: [
        {fruit: "Apples", count: 12},
        {fruit: "Pears", count: 30},
        {fruit: "Plums", count: 7},
      ],
      groupBy: "fruit",
      x: "fruit",
      y: "count",
    },
  ]);
  assert.strictEqual(
    out.desc,
    "Bar chart of count by fruit, with 3 items. Values range from 7 (Plums) to 30 (Pears).",
  );
});

it("Treemap and Pie: the largest part's share and the smallest", async () => {
  const data = [
    {fruit: "Apples", count: 50},
    {fruit: "Pears", count: 30},
    {fruit: "Plums", count: 20},
  ];
  const treemap = await render(box, describe, [
    "Treemap",
    {data, groupBy: "fruit", sum: "count"},
  ]);
  assert.strictEqual(
    treemap.desc,
    "Treemap of count, with 3 items. The largest is Apples at 50 (50% of the total), and the smallest is Plums at 20.",
  );
  const donut = await render(box, describe, [
    "Donut",
    {data, groupBy: "fruit", value: "count"},
  ]);
  assert.match(
    donut.desc,
    /^Donut chart of count, with 3 items\. The largest is Apples/,
  );
});

it("Network: its nodes, links, and most connected node", async () => {
  const out = await render(box, describe, [
    "Network",
    {
      nodes: ["a", "b", "c", "d"].map((id, i) => ({id, x: i, y: i % 2})),
      links: [
        {source: "a", target: "b"},
        {source: "a", target: "c"},
        {source: "a", target: "d"},
        {source: "b", target: "c"},
      ],
      labelKey: "id",
    },
  ]);
  assert.strictEqual(
    out.desc,
    "Network diagram with 4 nodes and 4 links. The most connected is a, with 3 links.",
  );
});

it("Geomap: its places and the highest and lowest by its color scale", async () => {
  const out = await render(box, describe, [
    "Geomap",
    {
      data: population,
      groupBy: "State ID",
      colorScale: "Population",
      labelKey: "State",
      projection: "geoAlbersUsa",
      tiles: false,
      topojson: states,
    },
  ]);
  assert.match(
    out.desc,
    /^Map of Population, with \d+ items\. The highest is California at [\d.]+M, and the lowest is Wyoming at [\d.]+k\.$/,
  );
});

it("A chart without a description of its own counts its items", async () => {
  const out = await render(box, describe, [
    "Radar",
    {
      data: [
        {id: "a", axis: "x", value: 1},
        {id: "a", axis: "y", value: 2},
        {id: "a", axis: "z", value: 3},
      ],
      groupBy: "id",
      metrics: ["axis"],
      value: "value",
    },
  ]);
  assert.match(out.desc, /^Radar chart/);
});
