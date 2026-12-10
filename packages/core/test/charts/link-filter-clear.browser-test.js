import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";
import {render} from "~test/browser/render.js";

/**
    Linked charts' filter mode in Chromium, on SVG and Canvas: with a real
    mouse, a click on a point filters a Treemap, a click on the plot's
    background or Escape clears it, and a drag that pans or draws a box
    doesn't; a filtered chart's legend keeps every entry, fading those with
    no rows left, and a chart whose labels stand in for its legend keeps
    it hidden while filtered.
*/

const page = `
  <div id="bars" style="width:500px;height:320px"></div>
  <div id="tree" style="width:500px;height:240px"></div>`;

/** Runs in the page: draws a scatter Plot and a Treemap in one filter-mode group. */
const start = renderer => {
  const rows = [
    {country: "a", x: 1, value: 10},
    {country: "b", x: 2, value: 40},
    {country: "c", x: 3, value: 20},
  ];
  const link = {group: `clear-${renderer}`, filter: true, by: "country"};
  window.__drawn = 0;
  const done = () => window.__drawn++;
  window.__bars = new window.d3plus.Plot()
    .select("#bars")
    .data(rows)
    .groupBy("country")
    .x("x")
    .y("value")
    .legend(false)
    .renderer(renderer)
    .duration(0)
    .link(link)
    .render(done);
  window.__tree = new window.d3plus.Treemap()
    .select("#tree")
    .data(rows)
    .groupBy("country")
    .sum("value")
    .legend(false)
    .renderer(renderer)
    .duration(0)
    .link(link)
    .render(done);
  return true;
};

/** Runs in the page: where to click, on screen. */
const spots = () => {
  const bars = window.__bars;
  const surface =
    document.querySelector("#bars canvas") ||
    document.querySelector("#bars svg");
  const rect = surface.getBoundingClientRect();
  const centers = {};
  const targets = window.d3plus.focusTargets(bars._paintedScene.root.children);
  for (const t of targets) {
    if (t.group !== "shape") continue;
    let d = t.node.datum;
    while (d && d.__d3plus__ && d.data) d = d.data;
    centers[d.country] = [rect.left + t.center[0], rect.top + t.center[1]];
  }
  // The plot's top-left corner, away from every point.
  const empty = [
    rect.left + bars._margin.left + 12,
    rect.top + bars._margin.top + 6,
  ];
  return {centers, empty};
};

/** Runs in the page: what the Treemap shows and what the Plot picks. */
const shown = () => ({
  tree: window.__tree._filteredData.map(d => d.country).sort(),
  active: typeof window.__bars._active === "function",
  selected: typeof window.__bars._selection === "function",
});

async function settle(page) {
  await page.waitForTimeout(120);
  for (let i = 0; i < 50; i++) {
    const busy = await page.evaluate(
      () => window.__bars._drawing || window.__tree._drawing,
    );
    if (!busy) break;
    await page.waitForTimeout(20);
  }
  await page.waitForTimeout(60);
}

for (const renderer of ["svg", "canvas"]) {
  it(`a background click or Escape clears a clicked filter, a drag doesn't (${renderer})`, () =>
    withPage(page, async page => {
      await page.evaluate(start, renderer);
      for (let i = 0; i < 100; i++) {
        if ((await page.evaluate(() => window.__drawn)) >= 2) break;
        await page.waitForTimeout(16);
      }
      await settle(page);
      const {centers, empty} = await page.evaluate(spots);

      await page.mouse.click(...centers.b);
      await settle(page);
      assert.deepStrictEqual((await page.evaluate(shown)).tree, ["b"]);

      // A pan drag across the background ends in no click.
      await page.mouse.move(...empty);
      await page.mouse.down();
      await page.mouse.move(empty[0] + 60, empty[1] + 30, {steps: 6});
      await page.mouse.up();
      await settle(page);
      assert.deepStrictEqual(
        (await page.evaluate(shown)).tree,
        ["b"],
        "a pan keeps the filter",
      );
      const panned = (await page.evaluate(spots)).empty;
      await page.mouse.click(...panned);
      await settle(page);
      let state = await page.evaluate(shown);
      assert.strictEqual(state.active, false, "a background click clears");
      assert.deepStrictEqual(state.tree, ["a", "b", "c"]);

      const again = (await page.evaluate(spots)).centers;
      await page.mouse.click(...again.c);
      await settle(page);
      assert.deepStrictEqual((await page.evaluate(shown)).tree, ["c"]);
      await page.evaluate(() =>
        window.dispatchEvent(
          new KeyboardEvent("keydown", {key: "Escape", bubbles: true}),
        ),
      );
      await settle(page);
      state = await page.evaluate(shown);
      assert.strictEqual(state.active, false, "Escape clears");
      assert.deepStrictEqual(state.tree, ["a", "b", "c"]);

      // With a select tool on, a click on no mark clears the selection,
      // and a box drawn over the background leaves the clicked filter.
      const third = (await page.evaluate(spots)).centers;
      await page.mouse.click(...third.a);
      await settle(page);
      await page.evaluate(() => window.__bars.selectMode("box").render());
      await settle(page);
      const spot = (await page.evaluate(spots)).empty;
      await page.mouse.move(spot[0], spot[1]);
      await page.mouse.down();
      await page.mouse.move(spot[0] + 30, spot[1] + 20, {steps: 6});
      await page.mouse.up();
      await settle(page);
      state = await page.evaluate(shown);
      assert.strictEqual(state.active, true, "a box drag keeps the filter");
      assert.deepStrictEqual(state.tree, ["a"]);
      await page.mouse.click(...spot);
      await settle(page);
      assert.strictEqual(
        (await page.evaluate(shown)).active,
        true,
        "the click clears the selection, not the filter",
      );
    }));
}

/** Runs in the page: a scatter filters a BarChart whose legend shows, and one whose labels stand in for it. */
const legends = ({renderer}) =>
  new Promise(resolve => {
    const rows = [
      {region: "A", country: "a1", x: 1, y: 1, value: 10},
      {region: "A", country: "a2", x: 2, y: 2, value: 20},
      {region: "B", country: "b1", x: 3, y: 3, value: 30},
      {region: "C", country: "c1", x: 4, y: 4, value: 40},
    ];
    const link = {group: `legend-${renderer}`, filter: true, by: "country"};
    const scatter = new window.d3plus.Plot()
      .select("#bars")
      .data(rows)
      .groupBy("country")
      .x("x")
      .y("y")
      .legend(false)
      .renderer(renderer)
      .duration(0)
      .link(link);
    const bars = new window.d3plus.BarChart()
      .select("#tree")
      .data(rows)
      .groupBy("region")
      .x("region")
      .y("value")
      .renderer(renderer)
      .duration(0)
      .link(link);
    const colored = new window.d3plus.BarChart()
      .select("#colored")
      .data(rows)
      .groupBy("country")
      .color("region")
      .x("country")
      .y("value")
      .renderer(renderer)
      .duration(0)
      .link(link);
    const all = [scatter, bars, colored];
    const drawAll = () =>
      Promise.all(all.map(c => new Promise(r => c.render(r))));
    const legendOf = viz => {
      const entries = [];
      const walk = (n, inLegend) => {
        const here = inLegend || /legend/.test(String(n.key));
        if (
          here &&
          n.type === "rect" &&
          n.datum &&
          !String(n.key).endsWith("::hit")
        ) {
          let d = n.datum;
          while (d && d.__d3plus__ && d.data) d = d.data;
          entries.push({region: d.region, fill: n.paint?.fill});
        }
        (n.children || []).forEach(c => walk(c, here));
      };
      walk(viz.toScene().root, false);
      return entries;
    };
    const state = () => ({
      bars: legendOf(bars).length,
      colored: legendOf(colored),
      hiddenColor: colored.schema.hiddenColor({}, 0),
    });
    drawAll().then(async () => {
      const before = state();
      scatter.selection(d => d.region === "A");
      await drawAll();
      resolve({before, filtered: state()});
    });
  });

for (const renderer of ["svg", "canvas"]) {
  it(`a filtered chart's legend keeps every entry, fading the empty ones (${renderer})`, async () => {
    const {before, filtered} = await render(
      `${page}<div id="colored" style="width:500px;height:300px"></div>`,
      legends,
      {renderer},
    );
    assert.strictEqual(before.bars, 0, "labeled bars stand in for the legend");
    assert.strictEqual(filtered.bars, 0, "and still do while filtered");
    const regions = entries => entries.map(e => e.region).sort();
    assert.deepStrictEqual(regions(before.colored), ["A", "B", "C"]);
    assert.deepStrictEqual(
      regions(filtered.colored),
      ["A", "B", "C"],
      "every entry stays",
    );
    const fill = region => filtered.colored.find(e => e.region === region).fill;
    assert.notStrictEqual(fill("A"), filtered.hiddenColor);
    assert.strictEqual(fill("B"), filtered.hiddenColor, "no rows left: faded");
    assert.strictEqual(fill("C"), filtered.hiddenColor);
  });
}
