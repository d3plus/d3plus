import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Linked charts' filter mode on both renderers: a scatter plot's
    selection filters a BarChart and a LinePlot in its group, which draw
    their unfiltered marks faded and inert behind the filtered ones on the
    unfiltered axes; a Treemap just filters; and clearing the selection
    puts every chart back.
*/

const box = id =>
  `<div id="${id}" style="display:inline-block;width:400px;height:300px"></div>`;
const page = ["scatter", "bars", "lines", "tree"].map(box).join("");

const draw = ({renderer, group, backdrop = true}) =>
  new Promise(resolve => {
    const regions = {A: ["a1", "a2"], B: ["b1", "b2"], C: ["c1"]};
    const data = [];
    Object.keys(regions).forEach((region, r) =>
      regions[region].forEach((country, c) => {
        for (let year = 2020; year <= 2024; year++)
          data.push({
            region,
            country,
            year,
            x: 10 + r * 20 + c * 5,
            y: 20 + c * 10 + r,
            value: 50 + r * 10 + c * 20 + year - 2020,
          });
      }),
    );
    const latest = data.filter(d => d.year === 2024);
    const link = {group, filter: true, by: "country", filterBackdrop: backdrop};
    const make = (Chart, id, rows) =>
      new window.d3plus[Chart]()
        .select(`#${id}`)
        .data(rows)
        .renderer(renderer)
        .duration(0)
        .legend(false)
        .link(link);
    const scatter = make("Plot", "scatter", latest)
      .groupBy("country")
      .x("x")
      .y("y");
    const bars = make("BarChart", "bars", latest)
      .groupBy("region")
      .x("region")
      .y("value");
    const lines = make("LinePlot", "lines", data)
      .groupBy("region")
      .x("year")
      .y("value");
    const tree = make("Treemap", "tree", latest)
      .groupBy("country")
      .sum("value");
    const charts = [scatter, bars, lines, tree];
    const drawAll = () =>
      Promise.all(charts.map(c => new Promise(r => c.render(r))));
    const frame = () =>
      new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const backdropOf = viz => {
      let group = null;
      const walk = n => {
        if (String(n.key).endsWith("link-backdrop")) group = n;
        (n.children || []).forEach(walk);
      };
      walk(viz.toScene().root);
      const leaves = [];
      const collect = n =>
        n.type === "group" ? n.children.forEach(collect) : leaves.push(n);
      if (group) collect(group);
      return leaves.map(n => ({
        datum: n.datum === undefined ? null : "set",
        interactive: n.interactive,
        fill: n.paint?.fill,
        opacity: n.paint?.opacity,
      }));
    };
    const state = () => ({
      bars: bars._filteredData.map(d => `${d.region}:${d.value}`),
      lines: lines._filteredData.length,
      tree: tree._filteredData.map(d => d.country).sort(),
      scatter: scatter._filteredData.length,
      barsDomain: bars._yAxis._d3Scale.domain().map(Number),
      linesDomain: lines._yAxis._d3Scale.domain().map(Number),
      barBackdrop: backdropOf(bars),
      lineBackdrop: backdropOf(lines),
      treeBackdrop: backdropOf(tree),
      canvas: !!document.querySelector("#bars canvas"),
    });
    drawAll().then(async () => {
      const before = state();
      scatter.selection(d => d.country === "a1" || d.country === "b2");
      await drawAll();
      await frame();
      const filtered = state();
      scatter.selection(false);
      await drawAll();
      await frame();
      resolve({before, filtered, cleared: state()});
    });
  });

for (const renderer of ["svg", "canvas"]) {
  it(`a selection filters the group, with the unfiltered marks behind (${renderer})`, async () => {
    const {before, filtered, cleared} = await render(page, draw, {
      renderer,
      group: `filter-${renderer}`,
    });
    assert.strictEqual(before.canvas, renderer === "canvas");
    assert.deepStrictEqual(before.barBackdrop, [], "no backdrop unfiltered");
    assert.deepStrictEqual(
      filtered.bars,
      ["A:54", "B:84"],
      "the picked rows' sums",
    );
    assert.deepStrictEqual(filtered.tree, ["a1", "b2"]);
    assert.strictEqual(filtered.lines, 10, "two regions' lines");
    assert.strictEqual(filtered.scatter, 5, "the source isn't filtered");
    assert.deepStrictEqual(
      filtered.barsDomain,
      before.barsDomain,
      "the bars keep the unfiltered axis",
    );
    assert.strictEqual(
      filtered.barBackdrop.length,
      3,
      "a faded bar per region",
    );
    for (const leaf of [...filtered.barBackdrop, ...filtered.lineBackdrop]) {
      assert.strictEqual(leaf.datum, null);
      assert.strictEqual(leaf.interactive, false);
    }
    assert.ok(filtered.lineBackdrop.length >= 3, "faded lines");
    assert.ok(
      Math.min(...filtered.linesDomain) <= Math.min(...before.linesDomain),
      "the lines' axis widens to fit the filtered sums",
    );
    assert.deepStrictEqual(filtered.treeBackdrop, [], "a Treemap just filters");
    assert.deepStrictEqual(cleared.bars, before.bars, "clearing restores");
    assert.deepStrictEqual(cleared.barBackdrop, []);
  });
}

it("filterBackdrop: false just filters", async () => {
  const {filtered} = await render(page, draw, {
    renderer: "svg",
    group: "filter-off",
    backdrop: false,
  });
  assert.deepStrictEqual(filtered.bars, ["A:54", "B:84"]);
  assert.deepStrictEqual(filtered.barBackdrop, []);
});
