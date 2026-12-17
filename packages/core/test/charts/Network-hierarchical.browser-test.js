import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";
import {render} from "~test/browser/render.js";

/**
    Network's `layout: "hierarchical"` in real Chromium, on both renderers:
    the nodes in layers, links curved through the layers between their
    ends by default, each on its own, or routed square through them
    (`linkStyle: "orthogonal"`) with one arrowhead on each stem they share
    and labels, no cluster names on the chart, nodes that drag along their
    layer only, and hover, click focus and the pointer on a link still
    working.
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
      config: {arrows: true, labelled: true, linkStyle: "orthogonal"},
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

  it(`Network hierarchical (${renderer}): spline links by default, each with its own head`, async () => {
    const drawn = await render(body, draw, {
      config: {arrows: true, labelled: true},
      renderer,
      steps: `async ({viz}) => ({stretches: viz.ctx.networkStems ?? null})`,
    });
    assert.strictEqual(drawn.stems, 0, "no link shares a stem");
    assert.strictEqual(drawn.stretches, null);
    assert.strictEqual(drawn.stemArrows.length, 0);
    // A head on every link.
    assert.strictEqual(drawn.arrows, drawn.links.length);
    assert.ok(drawn.linkLabels >= 5, `${drawn.linkLabels} link labels`);
    // Each link is a curve, drawn with many short steps.
    for (const {key, d} of drawn.links)
      assert.ok(d.split(/[ML]/).length > 8, `${key}: ${d}`);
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
      config: {arrows: true, linkStyle: "orthogonal"},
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
          [
            JSON.stringify({
              layout: "hierarchical",
              linkStyle: "orthogonal",
              links,
            }),
            renderer,
          ],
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

  it(`Network hierarchical (${renderer}): a shared stretch lights and lists its links`, () =>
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
          [
            JSON.stringify({
              layout: "hierarchical",
              linkStyle: "orthogonal",
              links,
            }),
            renderer,
          ],
        );
        const point = ([x, y]) =>
          page.evaluate(
            ([px, py]) => {
              const surface = document.querySelector("#viz canvas, #viz svg");
              const rect = surface.getBoundingClientRect();
              const t = window.__viz._chartTransform || {x: 0, y: 0};
              return {x: rect.left + t.x + px, y: rect.top + t.y + py};
            },
            [x, y],
          );
        // The stretch a's links leave it along, and its longest straight piece.
        const stem = await page.evaluate(() => {
          const viz = window.__viz;
          const stems = viz.ctx.networkStems.filter(s =>
            s.links.every(l => l.source.id === "a"),
          );
          const best = stems.sort((p, q) => q.links.length - p.links.length)[0];
          const [a, b] = best.pieces
            .filter(([p, q]) => p[0] === q[0] || p[1] === q[1])
            .sort(
              ([p, q], [r, s]) =>
                Math.hypot(s[0] - r[0], s[1] - r[1]) -
                Math.hypot(q[0] - p[0], q[1] - p[1]),
            )[0];
          return {
            at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
            targets: best.links.map(l => l.target.id).sort(),
          };
        });
        assert.ok(stem.targets.length >= 2, JSON.stringify(stem));
        const lit = () =>
          page.evaluate(() => {
            const viz = window.__viz;
            const read = pred =>
              pred
                ? viz.ctx.networkCtx.links
                    .filter(l => l.datum && pred(l.datum, 0))
                    .map(l => `${l.source.id}${l.target.id}`)
                    .sort()
                : [];
            return {
              hover: read(viz._hover),
              active: read(viz._active),
              focus: viz._focus,
              title: document.querySelector(".d3plus-tooltip-title")
                ?.textContent,
              rows: [
                ...document.querySelectorAll(".d3plus-tooltip-tbody tr"),
              ].map(r => r.textContent.trim()),
            };
          });
        const at = await point(stem.at);
        await page.mouse.move(at.x, at.y);
        await page.waitForTimeout(150);
        // A second move over the lit stretch keeps it.
        await page.mouse.move(at.x + 0.5, at.y + 0.5);
        await page.waitForTimeout(150);
        const hovered = await lit();
        const expected = stem.targets.map(t => `a${t}`);
        assert.deepStrictEqual(hovered.hover, expected);
        assert.strictEqual(hovered.title, "a");
        assert.strictEqual(hovered.rows.length, expected.length);
        assert.ok(
          hovered.rows.every(r => r.startsWith("→")),
          JSON.stringify(hovered.rows),
        );
        // A link's own stretch lights that link alone.
        const own = await page.evaluate(() => {
          const link = window.__viz.ctx.networkCtx.links.find(
            l => l.source.id === "e" && l.target.id === "f",
          );
          return [link.labelAt.x, link.labelAt.y];
        });
        const there = await point(own);
        await page.mouse.move(there.x, there.y);
        await page.waitForTimeout(150);
        assert.deepStrictEqual((await lit()).hover, ["ef"]);
        // Clicking the stretch focuses every link on it; again clears it.
        await page.mouse.move(at.x, at.y);
        await page.waitForTimeout(150);
        await page.mouse.click(at.x, at.y);
        await page.waitForTimeout(150);
        const clicked = await lit();
        assert.ok(clicked.focus.startsWith("stem:"), clicked.focus);
        assert.deepStrictEqual(clicked.active, expected);
        await page.mouse.click(at.x, at.y);
        await page.waitForTimeout(150);
        assert.strictEqual((await lit()).focus, undefined);
      },
      {},
    ));

  it(`Network hierarchical (${renderer}): only routed links light a stem together`, () =>
    withPage(
      "<div id='viz' style='width:640px;height:520px;font-family:sans-serif'></div>",
      async page => {
        const draw = linkStyle =>
          page.evaluate(
            ([json, r]) =>
              new Promise(resolve => {
                if (window.__viz)
                  window.__viz.config(JSON.parse(json)).render(resolve);
                else
                  window.__viz = new window.d3plus.Network()
                    .select("#viz")
                    .renderer(r)
                    .duration(0)
                    .config(JSON.parse(json))
                    .render(resolve);
              }),
            [
              JSON.stringify({layout: "hierarchical", links, linkStyle}),
              renderer,
            ],
          );
        // The middle of e → f, and of a stretch a's links share when
        // routed (else of a's link to b).
        const spots = () =>
          page.evaluate(() => {
            const viz = window.__viz;
            const surface = document.querySelector("#viz canvas, #viz svg");
            const rect = surface.getBoundingClientRect();
            const t = viz._chartTransform || {x: 0, y: 0};
            const at = ([x, y]) => ({
              x: rect.left + t.x + x,
              y: rect.top + t.y + y,
            });
            const all = viz.ctx.networkCtx.links;
            const middle = points => {
              const [p, q] = [
                points[Math.floor((points.length - 1) / 2)],
                points[Math.ceil((points.length - 1) / 2)],
              ];
              return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
            };
            const link = (s, t) =>
              all.find(l => l.source.id === s && l.target.id === t);
            const stems = (viz.ctx.networkStems ?? []).filter(s =>
              s.links.every(l => l.source.id === "a"),
            );
            const best = stems.sort(
              (p, q) => q.links.length - p.links.length,
            )[0];
            const piece = best?.pieces
              .filter(([p, q]) => p[0] === q[0] || p[1] === q[1])
              .sort(
                ([p, q], [r, s]) =>
                  Math.hypot(s[0] - r[0], s[1] - r[1]) -
                  Math.hypot(q[0] - p[0], q[1] - p[1]),
              )[0];
            return {
              stem: at(piece ? middle(piece) : middle(link("a", "b").points)),
              ef: at(middle(link("e", "f").points)),
            };
          });
        const lit = () =>
          page.evaluate(() => {
            const viz = window.__viz;
            const read = pred =>
              pred
                ? viz.ctx.networkCtx.links
                    .filter(l => l.datum && pred(l.datum, 0))
                    .map(l => `${l.source.id}${l.target.id}`)
                    .sort()
                : [];
            return {
              hover: read(viz._hover),
              active: read(viz._active),
              focus: viz._focus,
              title: document.querySelector(".d3plus-tooltip-title")
                ?.textContent,
            };
          });
        const hover = async ({x, y}) => {
          await page.mouse.move(1, 1);
          await page.waitForTimeout(100);
          await page.mouse.move(x, y);
          await page.waitForTimeout(150);
          return lit();
        };
        for (const linkStyle of ["spline", "straight"]) {
          await draw(linkStyle);
          const at = await spots();
          // Each link answers the pointer on its own.
          const own = await hover(at.ef);
          assert.deepStrictEqual(own.hover, ["ef"], linkStyle);
          assert.strictEqual(own.title, "e → f", linkStyle);
          const leaving = await hover(at.stem);
          assert.strictEqual(leaving.hover.length, 1, JSON.stringify(leaving));
          assert.ok(leaving.hover[0].startsWith("a"), leaving.hover[0]);
          assert.strictEqual(leaving.title, `a → ${leaving.hover[0][1]}`);
          // A click focuses that one link, and a second clears it.
          await page.mouse.click(at.stem.x, at.stem.y);
          await page.waitForTimeout(150);
          const clicked = await lit();
          assert.ok(!`${clicked.focus}`.startsWith("stem:"), clicked.focus);
          assert.deepStrictEqual(clicked.active, leaving.hover);
          await page.mouse.click(at.stem.x, at.stem.y);
          await page.waitForTimeout(150);
        }
        for (const linkStyle of ["orthogonal", "step"]) {
          await draw(linkStyle);
          const at = await spots();
          const stem = await hover(at.stem);
          assert.deepStrictEqual(stem.hover, ["ab", "ac", "af"], linkStyle);
          assert.strictEqual(stem.title, "a", linkStyle);
          // The stretch, not the node: a click focuses its links.
          await page.mouse.click(at.stem.x, at.stem.y);
          await page.waitForTimeout(150);
          const clicked = await lit();
          assert.ok(`${clicked.focus}`.startsWith("stem:"), clicked.focus);
          assert.deepStrictEqual(clicked.active, ["ab", "ac", "af"]);
          await page.mouse.click(at.stem.x, at.stem.y);
          await page.waitForTimeout(150);
        }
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
        // Drawn again: straight out of b along the layers.
        assert.ok(
          after.stems.every(([x]) => Math.abs(x - after.cx) < 1e-6),
          JSON.stringify(after.stems),
        );
      },
      {},
    ));
}
