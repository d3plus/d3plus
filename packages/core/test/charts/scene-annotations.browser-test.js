import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `annotations` on charts without axes, in Chromium on both renderers:
    callouts and enclosures name their marks by `id` or `filter`, land on
    those marks, follow a zoom, and skip the kinds that need axes with a
    warning. A Plot callout names its mark by `id` too.
*/

const box = "<div id='viz' style='width:640px;height:400px'></div>";

const PRELUDE = `
  const done = chart => new Promise(resolve => chart.select("#viz").duration(0).render(resolve));
  const settle = (ms = 500) => new Promise(r => setTimeout(r, ms));
  const entries = chart => {
    const out = [];
    const walk = (list, ox, oy, k) => list.forEach(n => {
      const t = n.transform || {};
      const s = t.scale ?? 1;
      const x = ox + (t.x || 0) * k, y = oy + (t.y || 0) * k;
      out.push({n, x, y, k: k * s});
      if (n.children) walk(n.children, x, y, k * s);
    });
    walk(chart._sceneRenderer._scene.root.children, 0, 0, 1);
    return out;
  };
  const texts = chart => entries(chart).filter(e => String(e.n.key).includes("annotation-") && e.n.type === "text").map(e => e.n.lines.map(l => l.text).join(" "));
  const tip = (chart, suffix) => {
    const e = entries(chart).find(e => String(e.n.key).endsWith(suffix));
    if (!e) return null;
    const [x, y] = e.n.d.slice(1).split("L")[0].split(",").map(Number);
    return [e.x + x * e.k, e.y + y * e.k];
  };
  const markCenter = (chart, test) => {
    const e = entries(chart).find(e => e.n.type === "circle" && !String(e.n.key).endsWith("::hit") && test(e.n.datum));
    return e && {x: e.x + e.n.cx * e.k, y: e.y + e.n.cy * e.k, r: e.n.r * e.k};
  };
  const nodes = [];
  "ABCDEFGH".split("").forEach((id, i) => nodes.push({id, value: i + 1}));
  const links = nodes.slice(1).map((d, i) => ({source: nodes[i].id, target: d.id}));
`;

function page(body, arg) {
  return render(
    box,
    new Function("arg", `return (async () => { ${PRELUDE} ${body} })()`),
    arg,
  );
}

const near = (a, b, msg, tol = 1) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] Network: a callout's arrow ends at its node's edge, and follows a zoom`, async () => {
    const r = await page(
      `const chart = new d3plus.Network()
        .renderer(arg).nodes(nodes).links(links).legend(false);
      await done(chart);
      // The node nearest the middle stays in view when zoomed in.
      const middle = nodes
        .map(d => ({id: d.id, c: markCenter(chart, m => m && m.id === d.id)}))
        .sort((a, b) => Math.hypot(a.c.x - 320, a.c.y - 200) - Math.hypot(b.c.x - 320, b.c.y - 200))[0].id;
      const pair = nodes.map(d => d.id).filter(id => id !== middle).slice(0, 2);
      chart.annotations([
        {shape: "Callout", data: [{id: middle, label: "Middle"}]},
        {shape: "Enclose", ids: pair, label: "Pair"},
      ]);
      await done(chart);
      await settle();
      const before = {tip: tip(chart, "front-0-0-marker"), node: markCenter(chart, d => d && d.id === middle), texts: texts(chart)};
      chart.zoomIn();
      await settle(1200);
      const after = {tip: tip(chart, "front-0-0-marker"), node: markCenter(chart, d => d && d.id === middle), zoom: chart._zoomTransform};
      const outline = entries(chart).find(e => String(e.n.key).endsWith("-enclosure"));
      const front = entries(chart).find(e => e.n.key === "viz-annotations-front");
      const inFront = !!front && JSON.stringify(front.n.children.map(c => c.key)).includes(outline.n.key.replace(/-enclosure$/, ""));
      return {before, after, enclosure: {fill: outline.n.paint.fill, inFront}};`,
      renderer,
    );
    const check = ({tip, node}, when) => {
      const gap = Math.hypot(tip[0] - node.x, tip[1] - node.y);
      // At the edge, or short of it when the box crowds the node.
      assert.ok(
        gap <= node.r + 1.5 && gap >= node.r * 0.85,
        `${when}: the tip sits on the node's edge: ${gap} vs ${node.r}`,
      );
    };
    assert.ok(r.before.texts.includes("Middle"));
    assert.ok(r.before.texts.includes("Pair"));
    assert.deepStrictEqual(
      r.enclosure,
      {fill: "none", inFront: true},
      "an enclosure sits in front of the nodes, unfilled",
    );
    check(r.before, "drawn");
    assert.ok(r.after.zoom && r.after.zoom.scale > 1, "zoomed in");
    check(r.after, "zoomed");
  });
}

it("Treemap and Pie: callouts by id and by filter, labeled with the chart's label", async () => {
  const r = await page(
    `const treemap = new d3plus.Treemap()
      .data(nodes).groupBy("id").sum("value").legend(false)
      .annotations([
        {shape: "Callout", data: [{id: "H", label: "Biggest"}]},
        {shape: "Callout", filter: d => d.value === 7},
      ]);
    await done(treemap);
    const treemapTexts = texts(treemap);
    const tile = entries(treemap).find(e => e.n.type === "rect" && e.n.datum && e.n.datum.id === "H" && !String(e.n.key).endsWith("::hit"));
    const treemapTip = tip(treemap, "front-0-0-marker");
    document.querySelector("#viz").innerHTML = "";
    const pie = new d3plus.Pie()
      .data(nodes).groupBy("id").value("value").legend(false)
      .annotations([{shape: "Callout", filter: d => d.value > 6, label: d => d.data.id + "!"}]);
    await done(pie);
    return {
      treemapTexts,
      tile: {x: tile.x + tile.n.x, y: tile.y + tile.n.y, width: tile.n.width, height: tile.n.height},
      treemapTip,
      pieTexts: texts(pie).sort(),
    };`,
  );
  assert.ok(r.treemapTexts.includes("Biggest"));
  assert.ok(
    r.treemapTexts.includes("G"),
    "a filter callout takes the chart's label",
  );
  const {tile, treemapTip} = r;
  near(
    treemapTip[0],
    tile.x + tile.width / 2,
    "the tip at the tile's center x",
  );
  near(
    treemapTip[1],
    tile.y + tile.height / 2,
    "the tip at the tile's center y",
  );
  assert.deepStrictEqual(r.pieTexts, ["G!", "H!"]);
});

it("Axis-only kinds are skipped off Plot with one warning, and a Plot callout takes an id", async () => {
  const r = await page(
    `const warnings = [];
    const warn = console.warn;
    console.warn = (...args) => warnings.push(args.join(" "));
    try {
      const chart = new d3plus.Treemap()
        .data(nodes).groupBy("id").sum("value")
        .annotations([{shape: "Bracket", from: 0, to: 1, label: "Nope"}, {shape: "Callout", data: [{id: "A", label: "A"}]}]);
      await done(chart);
      await done(chart);
      const skipped = texts(chart);
      document.querySelector("#viz").innerHTML = "";
      const plot = new d3plus.BarChart()
        .data(nodes).groupBy("id").x("id").y("value").legend(false)
        .annotations([{shape: "Callout", data: [{id: "E", label: "Fifth"}]}]);
      await done(plot);
      const bar = entries(plot).find(e => e.n.type === "rect" && e.n.datum && e.n.datum.data && e.n.datum.data.id === "E" && !String(e.n.key).endsWith("::hit"));
      return {
        warnings,
        skipped,
        plotTexts: texts(plot),
        bar: {x: bar.x + bar.n.x + bar.n.width / 2, y: bar.y + bar.n.y + bar.n.height / 2},
        plotTip: tip(plot, "front-0-0-marker"),
      };
    } finally {
      console.warn = warn;
    }`,
  );
  const bracket = r.warnings.filter(w => w.includes('"Bracket"'));
  assert.strictEqual(bracket.length, 1, r.warnings.join("\n"));
  assert.deepStrictEqual(r.skipped, ["A"]);
  assert.deepStrictEqual(r.plotTexts, ["Fifth"]);
  near(r.plotTip[0], r.bar.x, "the Plot callout's tip on its bar's center x");
  near(r.plotTip[1], r.bar.y, "and center y");
});

for (const renderer of ["svg", "canvas"])
  it(`[${renderer}] annotations fade with the marks they are about`, async () => {
    const r = await page(
      `const chart = new d3plus.Network()
        .renderer(arg).nodes(nodes).links(links).legend(false)
        .annotations([
          {shape: "Callout", data: [{id: "C", label: "Callout C"}]},
          {shape: "Enclose", ids: ["A", "B"], label: "Pair"},
          {shape: "Callout", xRef: "plot", yRef: "plot", data: [{x: 0.9, y: 0.1, dx: 0, dy: 20, label: "Free"}]},
        ]);
      await done(chart);
      const opacity = text => {
        const e = entries(chart).find(e => e.n.type === "text" && e.n.lines.map(l => l.text).join(" ") === text);
        return e && e.n.paint && typeof e.n.paint.opacity === "number" ? e.n.paint.opacity : 1;
      };
      const outline = () => {
        const e = entries(chart).find(e => String(e.n.key).endsWith("-enclosure"));
        return e.n.paint;
      };
      const mark = id => {
        const e = entries(chart).find(e => e.n.type === "circle" && e.n.datum && e.n.datum.id === id && !String(e.n.key).endsWith("::hit"));
        return e && e.n.paint && typeof e.n.paint.opacity === "number" ? e.n.paint.opacity : 1;
      };
      const state = () => ({callout: opacity("Callout C"), pair: opacity("Pair"), outline: outline().opacity ?? 1, free: opacity("Free"), markC: mark("C")});
      chart.active(d => d.id === "A").render();
      await done(chart);
      const activeA = state();
      chart.active(d => d.id === "C").render();
      await done(chart);
      const activeC = state();
      chart.active(false).highlight(d => d.id === "H").render();
      await done(chart);
      const highlight = {fill: outline().stroke, callout: entries(chart).find(e => String(e.n.key).endsWith("front-0-0-box")).n.paint.stroke};
      chart.highlight(false).render();
      await done(chart);
      return {activeA, activeC, highlight, plain: state(), plainStroke: outline().stroke};`,
      renderer,
    );
    const {activeA, activeC} = r;
    assert.ok(activeA.callout < 1, "C's callout fades while A is active");
    assert.strictEqual(activeA.callout, activeA.markC, "as much as C does");
    assert.strictEqual(
      activeA.pair,
      1,
      "the pair stays while one of it is lit",
    );
    assert.strictEqual(activeA.free, 1, "a callout about no mark stays lit");
    assert.strictEqual(
      activeC.callout,
      1,
      "C's callout stays while C is active",
    );
    assert.ok(
      activeC.pair < 1 && activeC.outline < 1,
      "the pair fades once neither is lit",
    );
    assert.strictEqual(activeC.free, 1);
    assert.deepStrictEqual(
      [r.plain.callout, r.plain.pair, r.plain.free],
      [1, 1, 1],
      "all lit again",
    );
    assert.notStrictEqual(
      r.highlight.fill,
      r.plainStroke,
      "a highlight of other marks grays the outline",
    );
  });

for (const renderer of ["svg", "canvas"])
  it(`[${renderer}] Plot: a callout by id fades with its bar, an enclosure once all its bars fade, x/y callouts stay lit`, async () => {
    const r = await page(
      `const chart = new d3plus.BarChart()
        .renderer(arg).data(nodes).groupBy("id").x("id").y("value").legend(false)
        .annotations([
          {shape: "Callout", data: [{id: "E", label: "Bar E"}]},
          {shape: "Enclose", ids: ["A", "B"], label: "First two"},
          {shape: "Callout", data: [{x: "G", y: 7, dx: -40, dy: -30, label: "At G"}]},
        ]);
      await done(chart);
      const opacity = text => {
        const e = entries(chart).find(e => e.n.type === "text" && e.n.lines.map(l => l.text).join(" ") === text);
        if (!e) return null;
        return e.n.paint && typeof e.n.paint.opacity === "number" ? e.n.paint.opacity : 1;
      };
      const bar = id => {
        const e = entries(chart).find(e => e.n.type === "rect" && e.n.datum && e.n.datum.data && e.n.datum.data.id === id && !String(e.n.key).endsWith("::hit"));
        return e.n.paint && typeof e.n.paint.opacity === "number" ? e.n.paint.opacity : 1;
      };
      const state = () => ({callout: opacity("Bar E"), pair: opacity("First two"), free: opacity("At G"), barE: bar("E")});
      const plain = state();
      chart.active(d => d.id === "A").render();
      await done(chart);
      const activeA = state();
      chart.active(d => d.id === "E").render();
      await done(chart);
      const activeE = state();
      return {plain, activeA, activeE};`,
      renderer,
    );
    assert.deepStrictEqual(
      [r.plain.callout, r.plain.pair, r.plain.free],
      [1, 1, 1],
      "all drawn and lit",
    );
    assert.ok(r.activeA.callout < 1, "E's callout fades while A is active");
    assert.strictEqual(r.activeA.callout, r.activeA.barE, "as much as bar E");
    assert.strictEqual(r.activeA.pair, 1, "the enclosure stays while A is lit");
    assert.strictEqual(r.activeA.free, 1, "an x/y callout stays lit");
    assert.strictEqual(r.activeE.callout, 1);
    assert.ok(r.activeE.pair < 1, "the enclosure fades once A and B both fade");
    assert.strictEqual(r.activeE.free, 1);
  });

it("LinePlot: id and filter callouts anchor on and fade with the last point they name, by x value, once per series", async () => {
  const r = await page(
    `const data = [];
    ["North", "South"].forEach((id, k) => [2019, 2020, 2021, 2022, 2023].forEach((x, j) => data.push({id, x, y: 10 + k * 20 + j})));
    const chart = new d3plus.LinePlot()
      .data(data).groupBy("id").x("x").y("y").legend(false)
      .annotations([
        {shape: "Callout", filter: d => d.id === "South" && d.x === 2022, label: "South, 2022"},
        {shape: "Callout", data: [{id: "North", label: "North"}]},
        {shape: "Callout", filter: d => d.id === "South", label: "All South"},
      ]);
    await done(chart);
    const opacity = text => {
      const e = entries(chart).find(e => e.n.type === "text" && e.n.lines.map(l => l.text).join(" ") === text);
      if (!e) return null;
      return e.n.paint && typeof e.n.paint.opacity === "number" ? e.n.paint.opacity : 1;
    };
    const tipAt = suffix => tip(chart, suffix);
    // The annotation groups sit at the origin of the axis functions.
    const point = (x, y) => {
      const group = entries(chart).find(e => e.n.key === "annotation-front-0");
      return [group.x + chart._xFunc(x), group.y + chart._yFunc(y)];
    };
    const at = {south: point(2022, 33), north: point(2023, 14), all: point(2023, 34)};
    const count = entries(chart).filter(e => e.n.type === "text" && e.n.lines.map(l => l.text).join(" ") === "All South").length;
    const plain = {south: opacity("South, 2022"), north: opacity("North"), tip: tipAt("front-0-0-marker"), northTip: tipAt("front-1-0-marker"), allTip: tipAt("front-2-0-marker"), count};
    chart.active(d => d.id === "North").render();
    await done(chart);
    const north = {south: opacity("South, 2022"), north: opacity("North")};
    chart.active(d => d.id === "South").render();
    await done(chart);
    const south = {south: opacity("South, 2022"), north: opacity("North")};
    chart.active(false).xConfig({reverse: true}).render();
    await done(chart);
    const reversed = {leftOf: chart._xFunc(2023) < chart._xFunc(2019), tip: tipAt("front-1-0-marker"), at: point(2023, 14), allTip: tipAt("front-2-0-marker"), all: point(2023, 34)};
    return {plain, north, south, at, reversed};`,
  );
  assert.strictEqual(r.plain.south, 1, "drawn and lit");
  assert.strictEqual(r.plain.north, 1);
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.5;
  assert.ok(
    near(r.plain.tip, r.at.south),
    `the filter callout points at South's 2022 point: ${r.plain.tip} vs ${r.at.south}`,
  );
  assert.ok(
    near(r.plain.northTip, r.at.north),
    `the id callout points at North's last point: ${r.plain.northTip} vs ${r.at.north}`,
  );
  assert.strictEqual(
    r.plain.count,
    1,
    "a filter keeping a whole series calls it out once",
  );
  assert.ok(
    near(r.plain.allTip, r.at.all),
    `at its last point: ${r.plain.allTip} vs ${r.at.all}`,
  );
  assert.ok(r.reversed.leftOf, "the x axis runs right to left");
  assert.ok(
    near(r.reversed.tip, r.reversed.at),
    `the id callout keeps the largest x value: ${r.reversed.tip} vs ${r.reversed.at}`,
  );
  assert.ok(
    near(r.reversed.allTip, r.reversed.all),
    `so does the filter callout: ${r.reversed.allTip} vs ${r.reversed.all}`,
  );
  assert.ok(r.north.south < 1, "South's callout fades while North is active");
  assert.strictEqual(r.north.north, 1);
  assert.strictEqual(r.south.south, 1);
  assert.ok(r.south.north < 1, "North's callout fades while South is active");
});
