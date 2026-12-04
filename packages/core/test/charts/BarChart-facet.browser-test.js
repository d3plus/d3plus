import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Faceted BarCharts in a real browser, on both renderers: horizontal bars
    (`discrete: "y"`) share their value axis and list their categories down
    each panel; vertical, stacked, and grouped bars draw in every panel; and
    text on the value axis (`x: "value", y: "cat"` with BarChart's
    `discrete: "x"`) draws each panel as the chart draws unfaceted, rather
    than failing to draw.
*/

/** Draws a BarChart with `config` and reads back what its panels drew. */
function draw(config, renderer) {
  return render(
    "<div id='viz' style='width:720px;height:480px'></div>",
    async ({config, renderer}) => {
      const rows = [];
      ["East", "North", "South", "West"].forEach((region, r) =>
        ["Alpha", "Bravo", "Charlie", "Delta"].forEach((cat, c) =>
          ["A", "B"].forEach((series, s) =>
            rows.push({
              region,
              series,
              cat,
              year: 2020 + c,
              value: 10 + ((r * 3 + c * 5 + s * 7) % 11) * (r + 1),
            }),
          ),
        ),
      );
      const logged = [];
      const error = console.error;
      console.error = (...args) => logged.push(String(args[0]));
      const viz = new window.d3plus.BarChart()
        .select("#viz")
        .data(rows)
        .renderer(renderer)
        .detectVisible(false)
        .duration(0)
        .config(config);
      try {
        await new Promise(resolve => viz.render(resolve));
      } finally {
        console.error = error;
      }
      const walk = (nodes, out = []) => {
        for (const n of nodes) {
          out.push(n);
          if (n.children) walk(n.children, out);
        }
        return out;
      };
      const panels = (viz._facetPanels || []).map(p => {
        const nodes = walk(p.scene);
        const row = n => (n.datum && n.datum.data) || n.datum;
        // Each bar, without its hit area.
        const bars = nodes.filter(
          n =>
            n.type === "rect" &&
            !String(n.key).endsWith("::hit") &&
            row(n) &&
            row(n).cat !== undefined,
        );
        const texts = nodes
          .filter(n => n.type === "text")
          .flatMap(n => (n.lines || []).map(l => l.text));
        return {
          value: p.value,
          bars: bars.map(b => ({
            width: b.width,
            height: b.height,
            finite: [b.x, b.y, b.width, b.height].every(Number.isFinite),
          })),
          texts,
          domains: {
            x: p.state._plotAxisDomains.x.map(String),
            y: p.state._plotAxisDomains.y.map(String),
          },
        };
      });
      const domains = viz._plotAxisDomains || {x: [], y: []};
      return {
        logged,
        panels,
        domains: {x: domains.x.map(String), y: domains.y.map(String)},
      };
    },
    {config, renderer},
  );
}

const base = {groupBy: "series", facet: "region"};

for (const renderer of ["svg", "canvas"]) {
  it(`BarChart facet ${renderer} — horizontal bars share the value axis and list each panel's categories`, async () => {
    const config = {groupBy: "series", x: "value", y: "cat", discrete: "y"};
    const single = await draw(config, renderer);
    const out = await draw({...config, facet: "region"}, renderer);
    assert.deepStrictEqual(out.logged, []);
    assert.strictEqual(out.panels.length, 4);
    const x = out.panels[0].domains.x;
    for (const p of out.panels) {
      assert.strictEqual(p.bars.length, 8, `${p.value} draws a bar per row`);
      for (const b of p.bars) {
        assert.ok(b.finite, `${p.value} bars have a place`);
        assert.ok(b.width > 0 && b.height > 0, `${p.value} bars have a size`);
      }
      // Every category one chart of the rows lists.
      assert.deepStrictEqual(
        [...p.domains.y].sort(),
        [...single.domains.y].sort(),
      );
      assert.strictEqual(p.domains.y.length, 4);
      assert.deepStrictEqual(p.domains.x, x, `${p.value} shares the x axis`);
      // Bars run along x: their lengths differ, their thickness doesn't.
      const heights = new Set(p.bars.map(b => Math.round(b.height)));
      const widths = new Set(p.bars.map(b => Math.round(b.width)));
      assert.strictEqual(heights.size, 1, `${p.value} bars are one thickness`);
      assert.ok(widths.size > 1, `${p.value} bar lengths follow their values`);
    }
    // The left column labels the categories; the bottom row labels values.
    const [, , south, west] = out.panels;
    assert.ok(south.texts.includes("Charlie"), "left panels label categories");
    assert.ok(!west.texts.includes("Charlie"), "right panels don't");
  });

  it(`BarChart facet ${renderer} — text on the value axis draws each panel as the chart does unfaceted`, async () => {
    const config = {groupBy: "series", x: "value", y: "cat"};
    const single = await draw(config, renderer);
    const faceted = await draw({...config, facet: "region"}, renderer);
    assert.deepStrictEqual(faceted.logged, [], "draws without an error");
    assert.strictEqual(faceted.panels.length, 4);
    for (const p of faceted.panels) {
      // The x axis lists every value, and the y axis reads the text as one
      // chart of the rows does.
      assert.deepStrictEqual(p.domains, single.domains, `${p.value} domains`);
      assert.strictEqual(p.bars.length, 8, `${p.value} draws a bar per row`);
    }
    // The bottom row labels the x axis's values.
    assert.ok(faceted.panels[2].texts.includes("10"), "x values labeled");
  });

  for (const [name, config] of [
    ["vertical", {x: "year", y: "value"}],
    ["stacked", {x: "year", y: "value", stacked: true}],
    ["grouped", {x: "cat", y: "value"}],
  ])
    it(`BarChart facet ${renderer} — ${name} bars draw in every panel`, async () => {
      const out = await draw({...base, ...config}, renderer);
      assert.deepStrictEqual(out.logged, []);
      assert.strictEqual(out.panels.length, 4);
      const y = out.panels[0].domains.y;
      for (const p of out.panels) {
        assert.strictEqual(p.bars.length, 8, `${p.value} draws a bar per row`);
        for (const b of p.bars) {
          assert.ok(b.finite, `${p.value} bars have a place`);
          assert.ok(b.width > 0 && b.height > 0, `${p.value} bars have a size`);
        }
        assert.deepStrictEqual(p.domains.y, y, `${p.value} shares the y axis`);
      }
    });
}
