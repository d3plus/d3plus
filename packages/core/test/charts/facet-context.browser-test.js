import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Small multiples' faded context (`facetConfig.context`), on both
    renderers: each panel draws the other panels' marks in the theme's
    context gray at low opacity, above its grid lines and below its own
    marks, with nothing to hover, focus, or label; panels fitting their own
    scales draw none, and it's off by default.
*/

const draw = ({renderer, chart = "LinePlot", facetConfig, theme}) =>
  new Promise(resolve => {
    const data = [];
    ["A", "B", "C"].forEach((region, k) => {
      for (let year = 2018; year <= 2024; year++)
        data.push({region, year, sales: 20 + k * 15 + ((year * (k + 3)) % 7)});
    });
    const viz = new window.d3plus[chart]()
      .data(data)
      .groupBy("region")
      .x("year")
      .y("sales")
      .facet("region")
      .legend(false)
      .renderer(renderer)
      .duration(0)
      .select("#viz");
    if (facetConfig) viz.facetConfig(facetConfig);
    if (theme) viz.theme(theme);
    viz.render(() => {
      const nodes = [];
      const walk = (n, path) => {
        nodes.push({node: n, path});
        (n.children || []).forEach(c => walk(c, [...path, n]));
      };
      walk(viz.toScene().root, []);
      const slots = nodes.filter(({node}) =>
        /^facet-[^/]+\/facet-context$/.test(String(node.key)),
      );
      const leaves = [];
      const collect = n => {
        if (n.type === "group") n.children.forEach(collect);
        else leaves.push(n);
      };
      slots.forEach(({node}) => collect(node));
      // Where the context sits among its panel's nodes.
      const order = slots.map(({node, path}) => {
        const parent = path[path.length - 1];
        const keys = parent.children.map(c => String(c.key));
        const at = keys.indexOf(String(node.key));
        return {
          before: keys.slice(0, at).some(k => /axis-grid/.test(k)),
          after: keys.slice(at + 1).some(k => /plot-domain-clip/.test(k)),
        };
      });
      resolve({
        slots: slots.length,
        groups: slots.map(({node}) => node.children.length),
        leaves: leaves.map(n => ({
          type: n.type,
          datum: n.datum === undefined ? null : "set",
          aria: n.aria ?? null,
          interactive: n.interactive,
          stroke: n.paint?.stroke,
          opacity: n.paint?.opacity,
        })),
        order,
        canvas: !!document.querySelector("#viz canvas"),
      });
    });
  });

const page = '<div id="viz" style="width:700px;height:400px"></div>';

for (const renderer of ["svg", "canvas"]) {
  it(`each panel draws the others' lines, faded and inert (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      facetConfig: {context: true},
    });
    assert.strictEqual(out.canvas, renderer === "canvas");
    assert.strictEqual(out.slots, 3);
    assert.deepStrictEqual(out.groups, [2, 2, 2]);
    assert.ok(out.leaves.length >= 6, `${out.leaves.length} leaves`);
    for (const leaf of out.leaves) {
      assert.strictEqual(leaf.datum, null);
      assert.strictEqual(leaf.aria, null);
      assert.strictEqual(leaf.interactive, false);
      assert.strictEqual(leaf.stroke, "#868e96");
      assert.ok(leaf.opacity <= 0.25 + 1e-9, `${leaf.opacity}`);
    }
    // Above the grid lines, below the panel's own marks.
    for (const at of out.order) {
      assert.ok(at.before, "after the grid");
      assert.ok(at.after, "before the marks");
    }
  });

  it(`context takes a color and opacity, and the dark theme's gray (${renderer})`, async () => {
    const colored = await render(page, draw, {
      renderer,
      facetConfig: {context: {color: "#e8590c", opacity: 0.5}},
    });
    for (const leaf of colored.leaves) {
      assert.strictEqual(leaf.stroke, "#e8590c");
      assert.ok(leaf.opacity <= 0.5 + 1e-9 && leaf.opacity > 0.25);
    }
    const dark = await render(page, draw, {
      renderer,
      theme: "dark",
      facetConfig: {context: true},
    });
    assert.ok(dark.leaves.length);
    for (const leaf of dark.leaves) assert.strictEqual(leaf.stroke, "#adb5bd");
  });

  it(`bars and areas draw context too (${renderer})`, async () => {
    for (const chart of ["BarChart", "AreaPlot"]) {
      const out = await render(page, draw, {
        renderer,
        chart,
        facetConfig: {context: true},
      });
      assert.ok(out.leaves.length >= 2, `${chart}: ${out.leaves.length}`);
      for (const leaf of out.leaves) assert.strictEqual(leaf.datum, null);
    }
  });

  it(`off by default, and with independent scales (${renderer})`, async () => {
    const off = await render(page, draw, {renderer});
    assert.strictEqual(off.slots, 0);
    const independent = await render(page, draw, {
      renderer,
      facetConfig: {context: true, scales: "independent"},
    });
    assert.strictEqual(independent.leaves.length, 0);
  });
}

/** Each panel's own line path and the copies of it the other panels draw as context, after `zoom` runs. */
const zoomed = ({renderer, zoom, bars}) =>
  new Promise(resolve => {
    const data = [];
    ["A", "B", "C"].forEach((region, k) => {
      for (let year = 2010; year <= 2024; year++)
        data.push({region, year, sales: 20 + k * 15 + ((year * (k + 3)) % 7)});
    });
    const viz = new window.d3plus[bars ? "BarChart" : "LinePlot"]()
      .data(data)
      .groupBy("region")
      .x("year")
      .y("sales")
      .facet("region")
      .facetConfig({context: true})
      .zoom(true)
      .legend(false)
      .renderer(renderer)
      .duration(0)
      .select("#viz");
    viz.render(async () => {
      const frames = () =>
        new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (zoom) {
        for (let i = 0; i < zoom; i++)
          document.querySelector("#viz .zoom-in").click();
        await frames();
      }
      const own = {},
        copies = [];
      const walk = (n, inContext) => {
        const key = String(n.key);
        const context = inContext || /\/facet-context$/.test(key);
        if (n.type === "path" && n.d) {
          const m = key.match(/^(facet-[^/]+)\/(?:.*\/)?([^/]+)$/);
          // A panel's own line, keyed by its series.
          if (!context && m && m[1] === `facet-${m[2]}`) own[m[1]] = n.d;
          if (context) {
            const from = key.match(/facet-context\/(facet-[^/]+)\//);
            if (from) copies.push({from: from[1], d: n.d, key});
          }
        }
        if (n.type === "rect" && context)
          copies.push({rect: true, paint: n.paint});
        (n.children || []).forEach(c => walk(c, context));
      };
      walk(viz.toScene().root, false);
      resolve({
        own,
        copies,
        domain: viz._facetPanels?.map(p => p.key) ?? [],
      });
    });
  });

for (const renderer of ["svg", "canvas"]) {
  it(`context lines stay on the other panels' own lines when zoomed (${renderer})`, async () => {
    const views = [];
    for (const zoom of [0, 2]) {
      const out = await render(page, zoomed, {renderer, zoom});
      views.push(out.own["facet-A"]);
      const lines = out.copies.filter(c => c.d);
      assert.ok(lines.length >= 6, `${zoom}: ${lines.length} copies`);
      for (const copy of lines)
        assert.strictEqual(
          copy.d,
          out.own[copy.from],
          `${zoom}: ${copy.key} matches ${copy.from}'s own line`,
        );
    }
    assert.notStrictEqual(views[0], views[1], "the zoom redrew the panels");
  });

  it(`context bars draw as thin outlines (${renderer})`, async () => {
    const out = await render(page, zoomed, {renderer, bars: true});
    const rects = out.copies.filter(c => c.rect);
    assert.ok(rects.length >= 10, `${rects.length} bars`);
    for (const {paint} of rects) {
      assert.strictEqual(paint.fill, "none");
      assert.strictEqual(paint.strokeWidth, 1);
      assert.strictEqual(paint.opacity, undefined);
    }
  });
}
