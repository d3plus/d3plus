import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Callouts placed for you, enclosures, and brackets in a real browser, on
    both renderers: placed callouts keep inside the plot, off each other and
    every anchor, give way by priority on a small chart, and keep their
    spots through a redraw and a zoom; an enclosure outlines its marks
    behind the data, follows a zoom, and is drawn per panel; brackets sit
    past the axis labels, stack where they overlap, span whole bars, stay
    outside the plot through a zoom, and are drawn per panel; enclosures and
    brackets read as images.
*/

const box = "<div id='viz' style='width:640px;height:400px'></div>";

const PRELUDE = `
  const done = chart => new Promise(resolve => chart.select("#viz").duration(0).render(resolve));
  const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const nodes = chart => {
    const out = [];
    const walk = (list, ox, oy, path) => list.forEach(n => {
      const t = n.transform || {};
      const x = ox + (t.x || 0), y = oy + (t.y || 0);
      out.push({n, x, y, px: ox, py: oy, path});
      if (n.children) walk(n.children, x, y, [...path, String(n.key)]);
    });
    walk(chart._sceneRenderer._scene.root.children, 0, 0, []);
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

const near = (a, b, msg, tol = 1) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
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

  it(`[${renderer}] a small chart drops the lowest-priority callouts first, never one without a priority`, async () => {
    const r = await page(
      `const rows = [];
      for (let x = 0; x <= 20; x++) rows.push({id: "s", x, y: 50 + Math.sin(x / 2) * 30});
      const at = (x, label, priority) => ({x, y: rows[x].y, label, priority});
      const chart = new d3plus.LinePlot()
        .data(rows).groupBy("id").legend(false).renderer(arg)
        .width(220).height(180)
        .annotations([{shape: "Callout", maxWidth: 70, data: [
          at(3, "Top", 3), at(10, "Second", 2), at(16, "Third", 1),
          at(5, "Low one", 0), at(7, "Low two", 0), at(12, "Low three", 0),
          at(14, "Low four", 0), at(18, "Unranked"), at(1, "Unranked too"),
        ]}]);
      await done(chart);
      return boxes(chart).map(b => b.key);
      `,
      renderer,
    );
    const shown = r.map(k => Number(k.split("-")[3]));
    assert.ok(shown.length < 9, `some give way (${shown})`);
    for (const k of [0, 1, 2, 7, 8])
      assert.ok(shown.includes(k), `note ${k} stays`);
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

  it(`[${renderer}] brackets sit past the axis labels, stack where they overlap, and read as images`, async () => {
    const r = await page(
      `const rows = ["A", "B", "C", "D"].map((x, i) => ({id: x, x, y: 10 + i}));
      const bars = new d3plus.BarChart()
        .data(rows).groupBy("id").x("x").y("y").legend(false).renderer(arg)
        .xConfig({title: "Letters"});
      await done(bars);
      const plain = {...bars._plotArea};
      bars.annotations([
        {shape: "Bracket", from: "B", to: "C", label: "Middle"},
        {shape: "Bracket", from: "C", to: "D", label: "Overlap"},
        {shape: "Bracket", from: "A", to: "A"},
        {shape: "Bracket", axis: "y", from: 10, to: 12, label: "Low"},
      ]);
      await done(bars);
      const [ox, oy] = origin(bars);
      const line = k => {
        const e = nodes(bars).find(e => e.n.key === "annotation-front-" + k + "-bracket");
        return {points: e.n.points.map(([x, y]) => [x + e.x, y + e.y]), aria: e.n.aria};
      };
      const barRects = nodes(bars).filter(e => e.n.type === "rect" && e.n.datum && ["B", "C"].includes(e.n.datum.data && e.n.datum.data.id) && !String(e.n.key).endsWith("::hit"));
      const edges = barRects.map(e => [e.x + e.n.x, e.x + e.n.x + e.n.width]).flat();
      const tickLabels = nodes(bars).filter(e => e.n.type === "text" && /^[ABCD]$/.test(e.n.lines?.[0]?.text ?? ""));
      const labelBottom = Math.max(...tickLabels.map(e => e.y + (e.n.y ?? 0) + (e.n.height ?? 0)));
      const title = nodes(bars).find(e => e.n.type === "text" && (e.n.lines || []).some(l => l.text === "Letters"));
      const dom = document.querySelector("#viz [aria-label='Bracket: Middle']");
      return {
        plain,
        area: {...bars._plotArea},
        plot: plotRect(bars),
        middle: line(0),
        overlap: line(1),
        single: line(2),
        low: line(3),
        edges: [Math.min(...edges), Math.max(...edges)],
        labelBottom,
        titleY: title ? title.y + (title.n.y ?? 0) : null,
        role: dom ? dom.getAttribute("role") : null,
      };
      `,
      renderer,
    );
    const ys = l => l.points.map(p => p[1]);
    const xs = l => l.points.map(p => p[0]);
    const bottom = r.plot.y + r.plot.height;
    assert.ok(r.area.height < r.plain.height, "the plot shrinks for them");
    assert.ok(r.area.width < r.plain.width, "and for the y bracket");
    assert.ok(
      Math.min(...ys(r.middle)) > Math.max(bottom, r.labelBottom - 1),
      `below the x labels (${Math.min(...ys(r.middle))} vs ${r.labelBottom})`,
    );
    assert.ok(
      Math.min(...xs(r.middle)) <= r.edges[0] + 0.5 &&
        Math.max(...xs(r.middle)) >= r.edges[1] - 0.5,
      "spans B's and C's whole bars",
    );
    assert.ok(
      Math.min(...ys(r.overlap)) > Math.max(...ys(r.middle)),
      "an overlapping bracket stacks outward",
    );
    assert.strictEqual(
      Math.max(...ys(r.single)),
      Math.max(...ys(r.middle)),
      "one that overlaps none shares the first row",
    );
    assert.ok(Number.isFinite(r.labelBottom), "the x labels are found");
    assert.ok(r.titleY !== null, "the x title is found");
    assert.ok(
      r.titleY > Math.max(...ys(r.overlap)),
      "the title sits past them",
    );
    assert.ok(
      Math.max(...xs(r.low)) < r.plot.x,
      "a y bracket sits left of the plot",
    );
    assert.deepStrictEqual(r.middle.aria, {
      role: "img",
      label: "Bracket: Middle",
    });
    if (renderer === "svg") assert.strictEqual(r.role, "img");
  });

  it(`[${renderer}] brackets stay outside the plot through a zoom, and each panel draws its own`, async () => {
    const r = await page(
      `${points}
      const chart = new d3plus.Plot()
        .data(points).groupBy("id").legend(false).renderer(arg).zoom(true)
        .annotations([
          {shape: "Bracket", from: 20, to: 60, label: "Span"},
          {shape: "Bracket", from: 10, to: 30, side: "top"},
          {shape: "Enclose", ids: ["P0", "P1", "P2"], label: "Group"},
        ]);
      await done(chart);
      const find = () => nodes(chart).find(e => e.n.key === "annotation-front-0-bracket");
      const before = find();
      const beforeY = before.n.points[1][1] + before.y;
      document.querySelector("#viz .zoom-in").click();
      await frames();
      await new Promise(r => setTimeout(r, 50));
      document.querySelector("#viz .zoom-in").click();
      await frames();
      await new Promise(r => setTimeout(r, 50));
      const after = find();
      const outline = nodes(chart).find(e => e.n.key === "annotation-back-0-enclosure");
      const dom = document.querySelector("#viz [aria-label='Enclosure: Group']");
      const facets = new d3plus.Plot()
        .data(points.map((d, i) => ({...d, panel: i % 2 ? "odd" : "even"})))
        .groupBy("id").facet("panel").legend(false).renderer(arg)
        .annotations([{shape: "Bracket", axis: "y", from: 10, to: 40, label: "Band"}]);
      await done(facets);
      return {
        beforeY,
        after: after && {
          y: after.n.points[1][1] + after.y,
          count: after.n.points.length,
          clipped: after.path.includes("plot-zoom-content"),
        },
        bottom: plotRect(chart).y + plotRect(chart).height,
        outline: outline && outline.n.aria,
        role: dom ? dom.getAttribute("role") : null,
        panels: nodes(facets).filter(e => /annotation-front-0-bracket$/.test(e.n.key)).length,
      };
      `,
      renderer,
    );
    assert.ok(r.after, "drawn after the zoom");
    assert.strictEqual(r.after.clipped, false, "outside the zoom's clip");
    near(r.after.y, r.beforeY, "in the same row");
    assert.ok(r.after.y > r.bottom, "below the plot");
    assert.ok(r.after.count < 4, "an end cut off by the zoom is left open");
    assert.deepStrictEqual(r.outline, {role: "img", label: "Enclosure: Group"});
    if (renderer === "svg") assert.strictEqual(r.role, "img");
    assert.strictEqual(r.panels, 2, "one per panel");
  });
}
