import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Callouts placed for you, enclosures, and brackets in a real browser, on
    both renderers: placed callouts keep inside the plot, off each other and
    every anchor, give way by priority on a small chart, and keep their
    spots through a redraw and a zoom; an enclosure outlines its marks
    behind the data, follows a zoom, and is drawn per panel; a bracket spans
    whole bars and dates.
*/

const box = "<div id='viz' style='width:640px;height:400px'></div>";

const PRELUDE = `
  const done = chart => new Promise(resolve => chart.select("#viz").duration(0).render(resolve));
  const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const nodes = chart => {
    const out = [];
    const walk = (list, ox, oy) => list.forEach(n => {
      const t = n.transform || {};
      const x = ox + (t.x || 0), y = oy + (t.y || 0);
      out.push({n, x, y, px: ox, py: oy});
      if (n.children) walk(n.children, x, y);
    });
    walk(chart._sceneRenderer._scene.root.children, 0, 0);
    return out;
  };
  const rect = e => e && {x: e.x + e.n.x, y: e.y + e.n.y, width: e.n.width, height: e.n.height};
  const origin = chart => {
    const e = nodes(chart).find(e => /^annotation-(back|front)-\\d+$/.test(e.n.key));
    return [e.px, e.py];
  };
  const boxes = chart => nodes(chart)
    .filter(e => /^annotation-front-\\d+-\\d+-box$/.test(e.n.key))
    .map(e => ({key: e.n.key, ...rect(e)}));
  const plotRect = chart => {
    const [ox, oy] = origin(chart), a = chart._plotArea;
    return {x: ox + a.x, y: oy + a.y, width: a.width, height: a.height};
  };
  const anchorsOf = (chart, rows) => {
    const [ox, oy] = origin(chart);
    return rows.map(d => [ox + chart._xFunc(d.x), oy + chart._yFunc(d.y)]);
  };
`;

function page(body, arg) {
  return render(
    box,
    new Function("arg", `return (async () => { ${PRELUDE} ${body} })()`),
    arg,
  );
}

const overlap = (a, b) =>
  a.x < b.x + b.width - 0.5 &&
  b.x < a.x + a.width - 0.5 &&
  a.y < b.y + b.height - 0.5 &&
  b.y < a.y + a.height - 0.5;
const covers = (b, [x, y]) =>
  x > b.x && x < b.x + b.width && y > b.y && y < b.y + b.height;
const within = (b, p) =>
  b.x >= p.x - 1 &&
  b.y >= p.y - 1 &&
  b.x + b.width <= p.x + p.width + 1 &&
  b.y + b.height <= p.y + p.height + 1;

const points = `const points = [];
  for (let i = 0; i < 40; i++) points.push({id: "P" + i, x: (i * 37) % 100, y: (i * 53) % 80});
  const notes = [3, 11, 17, 26, 33].map(i => ({x: points[i].x, y: points[i].y, label: "Note " + i}));`;

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] placed callouts keep inside the plot, off each other and every anchor`, async () => {
    const r = await page(
      `${points}
      const chart = new d3plus.Plot()
        .data(points).groupBy("id").legend(false).renderer(arg)
        .annotations([{shape: "Callout", data: notes}]);
      await done(chart);
      return {boxes: boxes(chart), plot: plotRect(chart), anchors: anchorsOf(chart, notes)};
      `,
      renderer,
    );
    assert.strictEqual(r.boxes.length, 5, "every note has room");
    r.boxes.forEach((b, i) => {
      assert.ok(within(b, r.plot), `${b.key} is inside the plot`);
      r.anchors.forEach(a =>
        assert.ok(!covers(b, a), `${b.key} covers no anchor`),
      );
      r.boxes
        .slice(i + 1)
        .forEach(o => assert.ok(!overlap(b, o), `${b.key} is off ${o.key}`));
    });
  });

  it(`[${renderer}] a small chart drops the lowest-priority callouts first`, async () => {
    const r = await page(
      `const rows = [];
      for (let x = 0; x <= 20; x++) rows.push({id: "s", x, y: 50 + Math.sin(x / 2) * 30});
      const at = (x, label, priority) => ({x, y: rows[x].y, label, priority});
      const chart = new d3plus.LinePlot()
        .data(rows).groupBy("id").legend(false).renderer(arg)
        .width(220).height(180)
        .annotations([{shape: "Callout", maxWidth: 70, data: [
          at(3, "Top", 3), at(10, "Second", 2), at(16, "Third", 1),
          at(5, "Low one"), at(7, "Low two"), at(12, "Low three"), at(14, "Low four"),
        ]}]);
      await done(chart);
      return boxes(chart).map(b => b.key);
      `,
      renderer,
    );
    const shown = r.map(k => Number(k.split("-")[3]));
    assert.ok(shown.length < 7, `some give way (${shown})`);
    for (const k of [0, 1, 2])
      assert.ok(shown.includes(k), `priority note ${k} stays`);
  });

  it(`[${renderer}] placed callouts keep their spots through a redraw and a zoom`, async () => {
    const r = await page(
      `${points}
      const chart = new d3plus.Plot()
        .data(points).groupBy("id").legend(false).renderer(arg).zoom(true)
        .annotations([{shape: "Callout", data: notes}]);
      await done(chart);
      const first = boxes(chart);
      await done(chart);
      const redrawn = boxes(chart);
      document.querySelector("#viz .zoom-in").click();
      await frames();
      await new Promise(r => setTimeout(r, 50));
      const [ox, oy] = origin(chart);
      const tips = nodes(chart)
        .filter(e => /^annotation-front-0-\\d+-marker$/.test(e.n.key))
        .map(e => e.n.d.slice(1).split("L")[0].split(",").map((v, i) => +v + (i ? e.y : e.x)));
      const zoomedAnchors = anchorsOf(chart, notes);
      return {first, redrawn, tips, zoomedAnchors, plot: plotRect(chart)};
      `,
      renderer,
    );
    assert.deepStrictEqual(r.redrawn, r.first, "a redraw leaves them be");
    // After the zoom, every drawn callout still points at its anchor.
    assert.ok(r.tips.length > 0, "callouts are drawn after the zoom");
    r.tips.forEach(tip =>
      assert.ok(
        r.zoomedAnchors.some(a => Math.hypot(a[0] - tip[0], a[1] - tip[1]) < 1),
        `the arrow at ${tip} is on an anchor`,
      ),
    );
  });

  it(`[${renderer}] an enclosure outlines its marks behind the data and follows a zoom`, async () => {
    const r = await page(
      `${points}
      const ids = ["P0", "P1", "P2", "P3"];
      const chart = new d3plus.Plot()
        .data(points).groupBy("id").legend(false).renderer(arg).zoom(true)
        .annotations([{shape: "Enclose", ids, label: "Group", padding: 10}]);
      await done(chart);
      const state = () => {
        const outline = nodes(chart).find(e => e.n.key === "annotation-back-0-enclosure");
        const pts = outline.n.d.replace(/Z$/, "").slice(1).split("L")
          .map(p => p.split(",").map(Number)).map(([x, y]) => [x + outline.x, y + outline.y]);
        const anchors = anchorsOf(chart, points.filter(d => ids.includes(d.id)));
        return {pts, anchors};
      };
      const base = state();
      const all = nodes(chart).map(e => String(e.n.key));
      const order = {
        outline: all.indexOf("annotation-back-0-enclosure"),
        mark: nodes(chart).findIndex(e => e.n.datum && e.n.datum.data && e.n.datum.data.id === "P0" && e.n.type === "circle"),
        label: all.indexOf("annotation-back-0-label"),
      };
      document.querySelector("#viz .zoom-out").click();
      await frames();
      await new Promise(r => setTimeout(r, 50));
      return {base, zoomed: state(), order};
      `,
      renderer,
    );
    const inside = (pts, [x, y]) => {
      let hit = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i],
          [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          hit = !hit;
      }
      return hit;
    };
    for (const s of [r.base, r.zoomed])
      s.anchors.forEach(a =>
        assert.ok(inside(s.pts, a), `the outline holds the mark at ${a}`),
      );
    assert.ok(r.order.outline < r.order.mark, "the outline paints behind");
    assert.ok(r.order.label > r.order.mark, "its label paints above");
  });

  it(`[${renderer}] enclosures and placed callouts in each small-multiples panel`, async () => {
    const r = await page(
      `const rows = [];
      ["A", "B"].forEach((panel, k) => {
        for (let i = 0; i < 8; i++) rows.push({panel, id: panel + i, x: i * 10 + k * 5, y: (i * 7) % 30});
      });
      const chart = new d3plus.Plot()
        .data(rows).groupBy("id").facet("panel").legend(false).renderer(arg)
        .annotations([
          {shape: "Enclose", filter: d => d.x < 30, label: "Early"},
          {shape: "Callout", select: "max"},
        ]);
      await done(chart);
      const keys = nodes(chart).map(e => String(e.n.key));
      return {
        outlines: keys.filter(k => /annotation-back-0-enclosure$/.test(k)).length,
        callouts: keys.filter(k => /annotation-front-0-0-box$/.test(k)).length,
      };
      `,
      renderer,
    );
    assert.strictEqual(r.outlines, 2, "an outline in each panel");
    assert.strictEqual(r.callouts, 2, "a callout in each panel");
  });

  it(`[${renderer}] brackets span whole bars and dates along the plot's edge`, async () => {
    const r = await page(
      `const bars = new d3plus.BarChart()
        .data(["A", "B", "C", "D"].map((x, i) => ({id: x, x, y: 10 + i})))
        .groupBy("id").x("x").y("y").legend(false).renderer(arg)
        .annotations([{shape: "Bracket", from: "B", to: "C", label: "Middle"}]);
      await done(bars);
      const [ox, oy] = origin(bars);
      const bracket = nodes(bars).find(e => e.n.key === "annotation-front-0-bracket");
      const barRects = nodes(bars).filter(e => e.n.type === "rect" && e.n.datum && ["B", "C"].includes(e.n.datum.data && e.n.datum.data.id) && !String(e.n.key).endsWith("::hit"));
      const edges = barRects.map(e => [e.x + e.n.x, e.x + e.n.x + e.n.width]).flat();
      const bandStep = bars._xAxis._d3Scale.step ? bars._xAxis._d3Scale.step() : 0;
      const plot = plotRect(bars);
      const label = nodes(bars).find(e => e.n.key === "annotation-front-0-label");
      return {
        points: bracket.n.points.map(([x, y]) => [x + bracket.x, y + bracket.y]),
        centers: ["B", "C"].map(c => ox + bars._xFunc(c)),
        bandStep,
        edges: [Math.min(...edges), Math.max(...edges)],
        plot,
        label: label && label.n.lines.map(l => l.text).join(" "),
      };
      `,
      renderer,
    );
    const xs = r.points.map(p => p[0]);
    const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
    assert.ok(
      lo <= r.edges[0] + 0.5,
      `starts at B's slot (${lo} vs ${r.edges[0]})`,
    );
    assert.ok(
      hi >= r.edges[1] - 0.5,
      `ends at C's slot (${hi} vs ${r.edges[1]})`,
    );
    assert.ok(lo < r.centers[0] && hi > r.centers[1]);
    assert.ok(
      r.points.every(p => p[1] >= r.plot.y - 0.5 && p[1] < r.plot.y + 40),
      "along the top of the plot",
    );
    assert.strictEqual(r.label, "Middle");
  });
}
