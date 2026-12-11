import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";
import {render} from "~test/browser/render.js";

/**
    Network's `layout: "hierarchical"` in real Chromium, on both renderers:
    the nodes in layers, links routed square through the layers between
    their ends with one arrowhead on each stem they share and labels, no
    cluster names on the chart, nodes that drag along their layer only,
    and hover, click focus and the pointer on a routed link still working.
*/

const body = `
  <div id="viz" style="width:640px;height:520px;position:absolute;left:0;top:0;font-family:sans-serif"></div>`;

// Two triangles joined by one link (two clusters), a long link, and a cycle.
const links = [
  {source: "a", target: "b", w: 3},
  {source: "b", target: "c", w: 2},
  {source: "a", target: "c", w: 4},
  {source: "c", target: "d", w: 1},
  {source: "d", target: "e", w: 5},
  {source: "e", target: "f", w: 2},
  {source: "d", target: "f", w: 1},
  {source: "f", target: "d", w: 2},
  {source: "a", target: "f", w: 1},
];

/** Draws a hierarchical Network, runs `steps` (a function source), and reads its scene. */
const draw = async ({config, renderer, steps}) => {
  const {labelled, ...rest} = config;
  if (labelled) rest.linkLabel = d => d.w;
  const viz = new window.d3plus.Network()
    .config({duration: 0, layout: "hierarchical", links, ...rest})
    .renderer(renderer)
    .select("#viz");
  await new Promise(resolve => viz.render(resolve));
  const flat = list =>
    list.flatMap(n => (n.children ? [n, ...flat(n.children)] : [n]));
  const summary = (scene = viz._chartScene) => {
    const all = flat(scene);
    return {
      circles: all
        .filter(n => n.type === "circle")
        .map(n => ({
          key: n.key,
          cx: n.cx,
          cy: n.cy,
          opacity: n.paint?.opacity ?? 1,
        })),
      links: all
        .filter(n => n.type === "path" && /^network-link-.*\d$/.test(n.key))
        .map(n => ({key: n.key, d: n.d})),
      arrows: all.filter(n => /arrow/.test(`${n.key}`)).length,
      linkLabels: all.filter(n =>
        /^network-link-.*-label-group$/.test(`${n.key}`),
      ).length,
      clusterNames: all.filter(n => /cluster-label/.test(`${n.key}`)).length,
      stemArrows: all
        .filter(n => /^network-arrow-stem-/.test(`${n.key}`))
        .map(n => ({
          key: n.key,
          opacity: n.paint?.opacity ?? 1,
          links: (n.interactionPoints ?? []).length,
        })),
      linkOpacity: Object.fromEntries(
        all
          .filter(n => n.type === "path" && /^network-link-.*\d$/.test(n.key))
          .map(n => [n.key, n.paint?.opacity ?? 1]),
      ),
    };
  };
  const settle = () =>
    new Promise(resolve =>
      requestAnimationFrame(() => setTimeout(resolve, 60)),
    );
  const ctx = {viz, summary, settle};
  const extra = steps
    ? await new Function("ctx", `return (${steps})(ctx)`)(ctx)
    : {};
  const stems = new Set(
    viz.ctx.networkCtx.links.filter(l => l.stems).map(l => l.stems.target),
  ).size;
  return {...summary(), ...extra, stems, legend: viz._legendData.length};
};

for (const renderer of ["svg", "canvas"]) {
  it(`Network hierarchical (${renderer}): layers, routed links, arrowheads`, async () => {
    const drawn = await render(body, draw, {
      config: {arrows: true, labelled: true},
      renderer,
    });
    const y = Object.fromEntries(
      drawn.circles.map(c => [c.key.replace("network-Circle-", ""), c.cy]),
    );
    assert.strictEqual(drawn.circles.length, 6);
    assert.ok(y.a < y.b && y.b < y.c && y.c < y.d, JSON.stringify(y));
    assert.ok(y.d < y.e && y.e < y.f, JSON.stringify(y));
    // Every link runs square to the layers between its rounded corners.
    for (const {key, d} of drawn.links) {
      assert.ok(!/[CQA]/.test(d), d);
      const points = d
        .replace(/^M/, "")
        .split(/[ML]/)
        .map(p => p.split(",").map(Number));
      // Only a corner's arc, a few pixels at a time, runs at a slant.
      const slanted = points.slice(1).filter(([x, y], k) => {
        const [px, py] = points[k];
        return Math.abs(x - px) > 0.02 && Math.abs(y - py) > 0.02;
      });
      assert.ok(
        slanted.every(([x, y]) => {
          const [px, py] =
            points[points.findIndex(p => p[0] === x && p[1] === y) - 1];
          return Math.hypot(x - px, y - py) < 8;
        }),
        `${key}: ${d}`,
      );
    }
    // One head on each stem into a node, whichever links share it.
    assert.ok(drawn.stems < links.length);
    assert.strictEqual(drawn.arrows, drawn.stems);
    assert.ok(drawn.stemArrows.length > 0);
    assert.ok(drawn.stemArrows.every(a => a.links > 1));
    assert.ok(drawn.linkLabels >= 5, `${drawn.linkLabels} link labels`);
    assert.ok(drawn.legend >= 2, "clusters still color the nodes");
    assert.strictEqual(drawn.clusterNames, 0, "but go unnamed");
  });

  it(`Network hierarchical (${renderer}): hover and click focus`, async () => {
    const drawn = await render(body, draw, {
      config: {},
      renderer,
      steps: `async ({viz, summary, settle}) => {
        const node = viz._chartScene.find(n => n.key === "network-Circle-b");
        viz.schema.on["mousemove.shape"].call(viz, node.datum, 0, undefined, new MouseEvent("mousemove", {clientX: 10, clientY: 10}));
        await settle();
        const flat = list => list.flatMap(n => (n.children ? [n, ...flat(n.children)] : [n]));
        const hovered = summary(flat(viz.toScene().children ?? [viz.toScene().root]));
        viz.schema.on["mouseleave.shape"].call(viz, node.datum, 0);
        viz.schema.on["click.shape"].call(viz, node.datum, 0, undefined, new MouseEvent("click"));
        await settle();
        return {hovered, focus: viz._focus};
      }`,
    });
    const op = key => drawn.hovered.circles.find(c => c.key === key).opacity;
    assert.ok(op("network-Circle-b") > op("network-Circle-e"), "b bright");
    assert.ok(op("network-Circle-a") > op("network-Circle-e"), "a too");
    assert.strictEqual(drawn.focus, "b");
  });

  it(`Network hierarchical (${renderer}): a shared stem's head lights with each link`, async () => {
    const drawn = await render(body, draw, {
      config: {arrows: true},
      renderer,
      steps: `async ({viz, summary, settle}) => {
        const stem = viz._chartScene.find(n => /^network-arrow-stem-/.test(n.key));
        const datum = stem.interactionPoints[1].datum;
        viz.schema.on["mousemove.shape"].call(viz, datum, 0, undefined, new MouseEvent("mousemove", {clientX: 10, clientY: 10}));
        await settle();
        const flat = list => list.flatMap(n => (n.children ? [n, ...flat(n.children)] : [n]));
        const hovered = summary(flat(viz.toScene().children ?? [viz.toScene().root]));
        const own = viz._chartScene.find(n => n.type === "path" && n.datum === datum && /\\d$/.test(n.key)).key;
        const other = viz._chartScene.find(n => n.type === "path" && n.datum === stem.interactionPoints[0].datum && /\\d$/.test(n.key)).key;
        return {hovered, stem: stem.key, own, other};
      }`,
    });
    const lit = drawn.hovered.stemArrows.find(a => a.key === drawn.stem);
    assert.strictEqual(lit.opacity, 1, "the shared head stays lit");
    assert.strictEqual(drawn.hovered.linkOpacity[drawn.own], 1);
    assert.ok(drawn.hovered.linkOpacity[drawn.other] < 1, "its neighbor dims");
    // A head on no hovered link's stem dims.
    assert.ok(
      drawn.hovered.stemArrows.some(a => a.opacity < 1) ||
        drawn.hovered.stemArrows.length === 1,
    );
  });

  it(`Network hierarchical (${renderer}): the pointer finds a routed link`, () =>
    withPage(
      "<div id='viz' style='width:640px;height:520px;font-family:sans-serif'></div>",
      async page => {
        await page.evaluate(
          ([json, r]) =>
            new Promise(resolve => {
              window.__viz = new window.d3plus.Network()
                .select("#viz")
                .renderer(r)
                .duration(0)
                .config(JSON.parse(json))
                .render(resolve);
            }),
          [JSON.stringify({layout: "hierarchical", links}), renderer],
        );
        const at = await page.evaluate(() => {
          const viz = window.__viz;
          const link = viz.ctx.networkCtx.links.find(
            l => l.source.id === "e" && l.target.id === "f",
          );
          const surface = document.querySelector("#viz canvas, #viz svg");
          const rect = surface.getBoundingClientRect();
          const t = viz._chartTransform || {x: 0, y: 0};
          return {
            x: rect.left + t.x + link.labelAt.x,
            y: rect.top + t.y + link.labelAt.y,
          };
        });
        await page.mouse.move(at.x, at.y);
        await page.waitForTimeout(150);
        const title = await page.evaluate(
          () => document.querySelector(".d3plus-tooltip-title")?.textContent,
        );
        assert.strictEqual(title, "e → f");
      },
      {},
    ));

  it(`Network hierarchical (${renderer}): a node drags along its layer only`, () =>
    withPage(
      "<div id='viz' style='width:640px;height:420px'></div>",
      async page => {
        const at = () =>
          page.evaluate(() => {
            const viz = window.__viz;
            const node = viz._chartScene.find(
              n => n.key === "network-Circle-b",
            );
            const surface = document.querySelector("#viz canvas, #viz svg");
            const rect = surface.getBoundingClientRect();
            const t = viz._chartTransform || {x: 0, y: 0};
            const links = viz.ctx.networkCtx.links.filter(
              l => l.source.id === "b" || l.target.id === "b",
            );
            const linkEnds = links.map(l =>
              l.source.id === "b" ? l.points[0] : l.points.at(-1),
            );
            // Where each link leaves or enters b, one point along its route.
            const stems = links.map(l =>
              l.source.id === "b" ? l.points[1] : l.points.at(-2),
            );
            return {
              cx: node.cx,
              cy: node.cy,
              linkEnds,
              stems,
              x: rect.left + t.x + node.cx,
              y: rect.top + t.y + node.cy,
              pinned: viz.ctx.networkLive?.pinned?.size ?? 0,
            };
          });
        await page.evaluate(
          ([json, r]) =>
            new Promise(resolve => {
              window.__viz = new window.d3plus.Network()
                .select("#viz")
                .renderer(r)
                .duration(0)
                .config(JSON.parse(json))
                .render(resolve);
            }),
          [JSON.stringify({layout: "hierarchical", links}), renderer],
        );
        const before = await at();
        await page.mouse.move(before.x, before.y);
        await page.mouse.down();
        for (let i = 1; i <= 6; i++) {
          await page.mouse.move(before.x + i * 10, before.y + i * 8);
          await page.waitForTimeout(20);
        }
        await page.mouse.up();
        await page.waitForTimeout(50);
        const after = await at();
        assert.ok(Math.abs(after.cx - before.cx - 60) < 1, `${after.cx}`);
        assert.strictEqual(after.cy, before.cy, "stays on its layer");
        assert.strictEqual(after.pinned, 1);
        // Its links follow it.
        assert.ok(
          after.linkEnds.every(
            ([x, y]) => Math.hypot(x - after.cx, y - after.cy) < 1,
          ),
          JSON.stringify(after.linkEnds),
        );
        // Routed again: straight out of b along the layers.
        assert.ok(
          after.stems.every(([x]) => Math.abs(x - after.cx) < 1e-6),
          JSON.stringify(after.stems),
        );
      },
      {},
    ));
}
