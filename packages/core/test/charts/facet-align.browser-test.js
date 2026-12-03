import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    A shared-scale grid's plot areas line up at every container width: each
    column's panels share their plot's x and width, and each row's their y
    and height, whether or not the narrower plot thins its x axis's ticks so
    that the last tick label no longer overhangs the plot's right end.
*/

/** Container widths from `from` to `to`, `step` apart. */
const range = (from, to, step) => {
  const out = [];
  for (let w = from; w <= to; w += step) out.push(w);
  return out;
};

/** Each width's misaligned plot areas, drawing `chart` (a class name) at each of `widths`. */
function sweep(chart, config, {data, height, renderer, widths}) {
  return render(
    "",
    async ({chart, config, data, height, renderer, widths}) => {
      const rows = [];
      if (data === "points")
        for (let i = 0; i < 40; i++)
          rows.push({
            id: `P${i}`,
            x: (i * 37) % 100,
            y: (i * 53) % 80,
            panel: `P${i % 4}`,
          });
      else
        ["East", "North", "South", "West"].forEach((region, r) => {
          for (let y = 0; y < 8; y++)
            ["A", "B"].forEach((series, s) =>
              rows.push({
                region,
                series,
                year: 2016 + y,
                value: 1000 + ((r * 7 + y * 13 + s * 5) % 23) * 350 * (r + 1),
              }),
            );
        });
      const spread = (boxes, keys) =>
        keys.find(k => {
          const vals = boxes.map(b => b[k]);
          return Math.max(...vals) - Math.min(...vals) > 0.5;
        });
      const bad = [];
      for (const width of widths) {
        document.body.innerHTML = `<div id="viz" style="width:${width}px;height:${height}px"></div>`;
        const viz = new window.d3plus[chart]()
          .select("#viz")
          .data(rows)
          .renderer(renderer)
          .detectVisible(false)
          .duration(0)
          .config(config);
        await new Promise(resolve => viz.render(resolve));
        const boxes = viz._facetPanels.map(p => {
          const a = p.state._plotArea,
            t = p.chartTransform;
          return {
            row: p.cell.row,
            column: p.cell.column,
            x: a.x + t.x,
            y: a.y + t.y,
            width: a.width,
            height: a.height,
          };
        });
        for (const c of new Set(boxes.map(b => b.column))) {
          const k = spread(
            boxes.filter(b => b.column === c),
            ["x", "width"],
          );
          if (k) bad.push(`${width}px: column ${c} ${k}`);
        }
        for (const r of new Set(boxes.map(b => b.row))) {
          const k = spread(
            boxes.filter(b => b.row === r),
            ["y", "height"],
          );
          if (k) bad.push(`${width}px: row ${r} ${k}`);
        }
      }
      return bad;
    },
    {chart, config, data, height, renderer, widths},
  );
}

const years = {groupBy: "series", facet: "region", x: "year", y: "value"};

const cases = [
  ["LinePlot", years, {data: "years", height: 480}],
  ["BarChart", years, {data: "years", height: 480}],
  ["Plot", years, {data: "years", height: 480}],
  [
    "Plot",
    {groupBy: "id", facet: "panel", facetConfig: {columns: 2}, legend: false},
    {data: "points", height: 400},
  ],
];

for (const [chart, config, opts] of cases) {
  for (const renderer of ["svg", "canvas"]) {
    it(`${chart} (${renderer}, ${opts.data}): every column's and row's plot areas line up at every width`, async () => {
      const widths =
        renderer === "svg" ? range(500, 640, 2) : range(500, 640, 6);
      const bad = await sweep(chart, config, {...opts, renderer, widths});
      assert.deepStrictEqual(bad, []);
    });
  }
}
