import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Charts that share zoom in a link group line their plots up on the page
    (see `viz/linkAlign.ts`): stacked charts with y labels of different
    widths, and an overview with no y axis, end with the same plot left and
    right edges, whichever draws first and within a few redraws. Charts side
    by side, one with `zoom: false` in its link, and one with `align: false`
    keep their own, and a resize lines them up again. Both backends.
*/

/** Page-space plot edges of a chart: its surface's left plus its plot range. */
const EDGES = `
  window.edges = chart => {
    const base = chart._plotZoomBase;
    const left = chart._select.node().getBoundingClientRect().left + base.chartTransform.x;
    return [left + base.layout.xRange[0], left + base.layout.xRange[1]];
  };
  window.settle = async charts => {
    let last = "", same = 0;
    for (let i = 0; i < 80 && same < 4; i++) {
      await new Promise(r => setTimeout(r, 50));
      const now = JSON.stringify(charts.map(c => c._plotZoomBase ? window.edges(c).map(Math.round) : null));
      same = now === last ? same + 1 : 0;
      last = now;
    }
  };
`;

/**
    Draws charts into `html`, one per `{sel, Chart, config}`, on
    `window.charts`, then waits for the group to settle. `order` draws them
    in another order. Each chart counts its draws on `chart.draws`.
*/
function draw(html, specs, renderer, order) {
  return render(
    html,
    async ({specs, renderer, order, EDGES}) => {
      new Function(EDGES)();
      const rows = [];
      for (let i = 0; i < 400; i++)
        rows.push({
          id: "s",
          date: new Date(2023, 0, 1 + i),
          price: 1200000 + i * 3000 + Math.sin(i / 20) * 90000,
          volume: 20 + (i % 7),
        });
      window.charts = specs.map(({Chart, config}) => {
        const chart = new window.d3plus[Chart]()
          .data(rows)
          .groupBy("id")
          .x("date")
          .time("date")
          .timeline(false)
          .legend(false)
          .duration(0)
          .detectResizeDelay(0)
          .config(config)
          .renderer(renderer);
        chart.draws = 0;
        const draw = chart._draw.bind(chart);
        chart._draw = (...args) => {
          chart.draws++;
          return draw(...args);
        };
        return chart;
      });
      for (const i of order ?? specs.map((_, i) => i))
        await new Promise(resolve =>
          window.charts[i].select(specs[i].sel).render(resolve),
        );
      await window.settle(window.charts);
    },
    {specs, renderer, order, EDGES},
  );
}

const stack = `
  <div id='a' style='width:640px;height:240px'></div>
  <div id='b' style='width:640px;height:180px'></div>
  <div id='c' style='width:640px;height:120px'></div>`;

/** A price LinePlot (wide y labels), a volume BarChart (narrow), and an overview (no y axis). */
const group = (name, extra = {}) => [
  {sel: "#a", Chart: "LinePlot", config: {y: "price", link: name, ...extra.a}},
  {sel: "#b", Chart: "BarChart", config: {y: "volume", link: name, ...extra.b}},
  {
    sel: "#c",
    Chart: "AreaPlot",
    config: {
      y: "price",
      yConfig: {title: false, ticks: []},
      link: {group: name, zoom: "overview"},
      ...extra.c,
    },
  },
];

const edgesOf = () => window.charts.map(c => window.edges(c));
const near = (a, b) => Math.abs(a - b) <= 1;

for (const renderer of ["svg", "canvas"]) {
  for (const order of [undefined, [2, 1, 0]]) {
    const label = order ? "overview first" : "in page order";
    it(`[${renderer}] stacked linked charts end with the same plot edges (${label})`, async () => {
      await draw(stack, group(`al-${renderer}-${label}`), renderer, order);
      const [a, b, c] = edgesOf();
      assert.ok(
        near(a[0], b[0]) && near(a[0], c[0]),
        `the left edges line up (${a[0]}, ${b[0]}, ${c[0]})`,
      );
      assert.ok(
        near(a[1], b[1]) && near(a[1], c[1]),
        `the right edges line up (${a[1]}, ${b[1]}, ${c[1]})`,
      );
      const pads = window.charts.map(chart => chart._linkAlign ?? {left: 0});
      assert.ok(
        pads[2].left > 50,
        "the overview, with no y axis, pads its left the most",
      );
      assert.strictEqual(
        Math.min(...pads.map(p => p.left)),
        0,
        "the widest margin wins: one chart takes no padding",
      );
      assert.ok(
        window.charts.every(chart => chart.draws <= 4),
        `a bounded number of draws (${window.charts.map(c => c.draws)})`,
      );
    });
  }
}

it("once aligned, a date sits at the same page x in the price chart and the overview", async () => {
  await draw(stack, group("al-dates"), "svg");
  const [a, , c] = window.charts;
  const pageX = (chart, date) =>
    chart._select.node().getBoundingClientRect().left +
    chart._plotZoomBase.chartTransform.x +
    chart._xAxis._d3Scale(date);
  for (const date of [new Date(2023, 2, 1), new Date(2023, 8, 15)])
    assert.ok(
      Math.abs(pageX(a, date) - pageX(c, date)) < 2,
      `${date.toDateString()}: ${pageX(a, date)} vs ${pageX(c, date)}`,
    );
});

it("charts side by side, a chart with zoom: false, and one with align: false keep their own plots", async () => {
  await draw(
    `<div style='display:flex;gap:20px'>
       <div id='a' style='width:300px;height:220px'></div>
       <div id='b' style='width:300px;height:220px'></div>
     </div>`,
    [
      {sel: "#a", Chart: "LinePlot", config: {y: "price", link: "al-side"}},
      {sel: "#b", Chart: "BarChart", config: {y: "volume", link: "al-side"}},
    ],
    "svg",
  );
  assert.ok(
    window.charts.every(c => !c._linkAlign),
    "side by side: no padding",
  );
  await draw(
    stack,
    group("al-out", {
      b: {link: {group: "al-out", zoom: false}},
      c: {link: {group: "al-out", zoom: "overview", align: false}},
    }),
    "svg",
  );
  const [a, b, c] = edgesOf();
  assert.ok(!window.charts[1]._linkAlign, "zoom: false takes no padding");
  assert.ok(!window.charts[2]._linkAlign, "align: false takes none either");
  assert.ok(!near(a[0], b[0]) && !near(a[0], c[0]), "and keep their edges");
});

it("a resize lines the plots up again", async () => {
  await draw(stack, group("al-resize"), "svg");
  for (const id of ["a", "b", "c"])
    document.getElementById(id).style.width = "480px";
  await window.settle(window.charts);
  await new Promise(res => setTimeout(res, 300));
  await window.settle(window.charts);
  const [a, b, c] = edgesOf();
  const box = document.getElementById("a").getBoundingClientRect();
  assert.ok(a[1] < box.right, "the charts redrew at the new width");
  assert.ok(
    near(a[0], b[0]) &&
      near(a[0], c[0]) &&
      near(a[1], b[1]) &&
      near(a[1], c[1]),
    `lined up again (${a}, ${b}, ${c})`,
  );
});
