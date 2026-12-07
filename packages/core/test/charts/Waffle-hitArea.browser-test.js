import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";

/**
    Waffle hit areas in a real browser, on both renderers, with a real
    pointer: crossing the gap between two cells of one category (two seats
    of a party on a Parliament, two cells of a grid Waffle) keeps that
    category hovered and its tooltip up the whole way, a click in the gap
    reaches the category, and crossing into the next category switches to
    it without dropping the hover in between.
*/

const parties = [
  {party: "Left", seats: 40},
  {party: "Centre", seats: 25},
  {party: "Right", seats: 35},
];

/** A grid's categories, the first ending partway along a row. */
const shares = [
  {party: "Left", seats: 35},
  {party: "Centre", seats: 25},
  {party: "Right", seats: 40},
];

/**
    Draws `chart` and returns the client points of three cells on one row
    (a grid row, or a ring): two neighbors of the first category, then the
    first cell of the next category beside them. Also reports how many hit
    areas the scene holds.
*/
const draw = ([chart, renderer, data]) =>
  new Promise(resolve => {
    window.__log = [];
    const viz = new window.d3plus[chart]()
      .data(data)
      .groupBy("party")
      .sum("seats")
      .cellPadding(8)
      .renderer(renderer)
      .width(600)
      .height(400)
      .duration(0)
      .legend(false)
      .select("#viz");
    if (chart === "Waffle") viz.sort(false);
    viz.on("click.shape", d => window.__log.push(d.party));
    window.__viz = viz;
    viz.render(() => {
      const host =
        document.querySelector("#viz svg") ||
        document.querySelector("#viz canvas");
      const box = host.getBoundingClientRect();
      const cells = [];
      let hits = 0;
      const walk = (n, x, y) => {
        const t = n.transform || {};
        const nx = x + (t.x || 0),
          ny = y + (t.y || 0);
        const key = `${n.key}`;
        if (key.startsWith("waffle-") && key.endsWith("::hit")) hits++;
        else if (n.type === "circle" && key.startsWith("waffle-"))
          cells.push({
            key,
            x: nx + n.cx,
            y: ny + n.cy,
            r: n.r,
            party: n.datum.party,
          });
        else if (n.type === "rect" && key.startsWith("waffle-"))
          cells.push({
            key,
            x: nx + n.x + n.width / 2,
            y: ny + n.y + n.height / 2,
            r: n.width / 2,
            party: n.datum.party,
          });
        (n.children || []).forEach(c => walk(c, nx, ny));
      };
      walk(viz._paintedScene.root, 0, 0);
      // Each cell's row (its ring, or grid row) and place along it, from
      // its center in the chart's own space.
      const arc = viz.ctx.waffleArc;
      const order = new Map();
      for (const n of viz._chartScene) {
        const key = `${n.key}`;
        if (!key.startsWith("waffle-") || key.endsWith("::hit")) continue;
        const cx = n.type === "circle" ? n.cx : n.x + n.width / 2;
        const cy = n.type === "circle" ? n.cy : n.y + n.height / 2;
        order.set(
          key,
          arc
            ? {
                row: Math.round(Math.hypot(cx - arc.cx, cy - arc.cy)),
                along: Math.atan2(cx - arc.cx, arc.cy - cy),
              }
            : {row: Math.round(cy), along: cx},
        );
      }
      const rows = new Map();
      for (const c of cells) {
        const o = order.get(c.key);
        if (!rows.has(o.row)) rows.set(o.row, []);
        rows.get(o.row).push({...c, along: o.along});
      }
      let pair = null;
      for (const row of rows.values()) {
        row.sort((p, q) => p.along - q.along);
        for (let k = 0; !pair && k + 2 < row.length; k++) {
          const [a, b, next] = row.slice(k, k + 3);
          if (
            a.party === "Left" &&
            b.party === "Left" &&
            next.party === "Centre"
          )
            pair = [a, b, next];
        }
      }
      const client = c => [box.left + c.x, box.top + c.y];
      resolve({
        hits,
        r: pair && pair[0].r,
        gap: pair && Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y),
        points: pair && pair.map(client),
      });
    });
  });

/** The parties the chart hovers and its tooltip shows, and the picked node. */
const state = () => {
  const viz = window.__viz;
  const rows = viz._filteredData || [];
  const hovered =
    typeof viz._hover === "function"
      ? rows.filter((d, i) => viz._hover(d, i)).map(d => d.party)
      : [];
  const tip = viz._tooltipClass.data().map(d => (d.data || d).party);
  const key = viz._lastScenePick?.node?.key;
  return {hovered, tip, key: key === undefined ? null : `${key}`};
};

/**
    Moves the pointer from `from` to `to` in `steps`, reading the state
    after each step once the deferred leave handlers have run.
*/
async function sweep(page, from, to, steps = 12) {
  const out = [];
  for (let k = 1; k <= steps; k++) {
    const x = from[0] + ((to[0] - from[0]) * k) / steps;
    const y = from[1] + ((to[1] - from[1]) * k) / steps;
    await page.mouse.move(x, y);
    await page.waitForTimeout(20);
    out.push(await page.evaluate(state));
  }
  return out;
}

for (const chart of ["Parliament", "Waffle"])
  for (const renderer of ["svg", "canvas"])
    it(`${chart} ${renderer}: crossing a gap keeps the category hovered`, async () => {
      const {page, errors, close} = await openPage(
        '<div id="viz" style="width:600px;height:400px;"></div>',
      );
      try {
        const drawn = await page.evaluate(draw, [
          chart,
          renderer,
          chart === "Waffle" ? shares : parties,
        ]);
        assert.strictEqual(drawn.hits, 3, "one hit area per category");
        assert.ok(drawn.points, "found two Left cells beside a Centre one");
        assert.ok(
          drawn.gap / 2 > drawn.r + 2,
          `the cells have a gap between them (${drawn.gap} vs ${drawn.r})`,
        );
        const [a, b, next] = drawn.points;

        await page.mouse.move(a[0] - 2, a[1] - 2);
        await page.mouse.move(...a, {steps: 3});
        await page.waitForTimeout(100);
        const across = await sweep(page, a, b);
        across.forEach((s, k) => {
          assert.deepStrictEqual(
            s.hovered,
            ["Left"],
            `step ${k}: Left hovered`,
          );
          assert.deepStrictEqual(s.tip, ["Left"], `step ${k}: Left's tooltip`);
        });
        assert.ok(
          across.some(s => s.key && s.key.endsWith("::hit")),
          "the gap picks Left's hit area",
        );

        // A click in the gap reaches the category, as on a cell.
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        await page.mouse.move(...mid);
        await page.waitForTimeout(50);
        assert.ok(
          (await page.evaluate(state)).key.endsWith("::hit"),
          "the gap's midpoint is a hit area",
        );
        await page.mouse.click(...mid);
        assert.deepStrictEqual(
          await page.evaluate(() => window.__log),
          ["Left"],
          "click.shape gets Left's row",
        );

        await page.mouse.move(...b);
        await page.waitForTimeout(50);
        const into = await sweep(page, b, next);
        let switched = false;
        into.forEach((s, k) => {
          assert.strictEqual(
            s.hovered.length,
            1,
            `step ${k}: one party hovered`,
          );
          assert.deepStrictEqual(s.tip, s.hovered, `step ${k}: its tooltip`);
          if (s.hovered[0] === "Centre") switched = true;
          else assert.ok(!switched, `step ${k}: no switch back once on Centre`);
        });
        assert.deepStrictEqual(
          into.at(-1).hovered,
          ["Centre"],
          "ends on Centre",
        );
        assert.deepStrictEqual(errors, [], "no page errors");
      } finally {
        await close();
      }
    });
