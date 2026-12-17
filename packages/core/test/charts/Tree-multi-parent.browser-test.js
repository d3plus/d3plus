import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    A Tree with an id under more than one parent, in real Chromium on both
    renderers: with `multiParent`, the shared node drawn once with a link
    from each parent (an S-curve, or routed square through the levels with
    `linkStyle: "orthogonal"`, its labels over a halo), every scene key
    unique, and the shared
    node's tooltip and accessible name read as its own; without it, drawn
    under each parent.
*/

const body = `
  <div id="viz" style="width:640px;height:420px;position:absolute;left:0;top:0;font-family:sans-serif"></div>`;

const data = [
  {division: "eng", team: "platform", project: "auth", value: 3},
  {division: "eng", team: "platform", project: "billing", value: 2},
  {division: "eng", team: "mobile", project: "app", value: 5},
  {division: "eng", team: "mobile", project: "auth", value: 1},
  {division: "product", team: "mobile", project: "app", value: 4},
  {division: "product", team: "growth", project: "onboarding", value: 2},
];

const draw = async ({
  renderer,
  orient,
  multiParent = true,
  theme,
  linkStyle,
}) => {
  const viz = new window.d3plus.Tree()
    .config({
      data,
      duration: 0,
      groupBy: ["division", "team", "project"],
      legend: false,
      multiParent,
      orient,
      ...(linkStyle ? {linkStyle} : {}),
    })
    .renderer(renderer)
    .theme(theme ?? "light")
    .select("#viz");
  await new Promise(resolve => viz.render(resolve));
  const flat = list =>
    list.flatMap(n => (n.children ? [n, ...flat(n.children)] : [n]));
  const all = flat(viz._chartScene);
  const keys = all.map(n => `${n.key}`);
  const app = all.find(n => /^tree-Circle-app/.test(`${n.key}`));
  viz.schema.on["mousemove.shape"].call(
    viz,
    app.datum,
    0,
    undefined,
    new MouseEvent("mousemove", {clientX: 100, clientY: 100}),
  );
  await new Promise(resolve => setTimeout(resolve, 50));
  const title = document.querySelector(".d3plus-tooltip-title");
  return {
    keys,
    circles: all.filter(n => n.type === "circle").length,
    links: all.filter(n => /^tree-link-/.test(`${n.key}`)).map(n => n.key),
    linkDs: all.filter(n => /^tree-link-/.test(`${n.key}`)).map(n => n.d),
    labels: all
      .filter(n => n.type === "text" && /^tree-/.test(`${n.key}`) === false)
      .map(n => ({halo: !!n.halo, stroke: n.paint?.stroke})),
    aria: app.aria.label,
    title: title ? title.textContent : null,
  };
};

for (const renderer of ["svg", "canvas"])
  for (const orient of ["vertical", "horizontal"])
    it(`Tree multiple parents (${renderer}, ${orient}): one node, a link to each parent`, async () => {
      const drawn = await render(body, draw, {renderer, orient});
      const routed = await render(body, draw, {
        renderer,
        orient,
        linkStyle: "orthogonal",
      });
      assert.strictEqual(drawn.circles, 9);
      assert.strictEqual(
        new Set(drawn.keys).size,
        drawn.keys.length,
        "scene keys unique",
      );
      assert.ok(drawn.links.includes("tree-link-eng-mobile"));
      assert.ok(drawn.links.includes("tree-link-product-mobile"));
      assert.ok(drawn.links.includes("tree-link-platform-auth"));
      assert.ok(drawn.links.includes("tree-link-mobile-auth"));
      assert.strictEqual(drawn.links.length, 9);
      // S-curves by default; routed square through the levels when asked.
      assert.ok(drawn.linkDs.every(d => /C/.test(d)));
      assert.deepStrictEqual(routed.links, drawn.links);
      assert.ok(routed.linkDs.every(d => /L/.test(d) && !/C/.test(d)));
      // Routed, labels draw over a halo of the background, so the stems
      // that run through them break behind them; curved, they don't.
      assert.ok(routed.labels.length >= 9, `${routed.labels.length} labels`);
      assert.ok(routed.labels.every(l => l.halo && l.stroke));
      assert.ok(drawn.labels.every(l => !l.halo));
      assert.strictEqual(drawn.aria, "app.");
      assert.strictEqual(drawn.title, "app");
    });

for (const renderer of ["svg", "canvas"])
  it(`Tree multiple parents (${renderer}): without multiParent, drawn under each parent`, async () => {
    const drawn = await render(body, draw, {
      renderer,
      orient: "vertical",
      multiParent: false,
    });
    assert.ok(drawn.circles > 9, `${drawn.circles} circles`);
    assert.ok(!drawn.links.includes("tree-link-eng-mobile"));
    assert.ok(
      drawn.linkDs.every(d => /C/.test(d)),
      "curved links",
    );
    assert.ok(
      drawn.labels.every(l => !l.halo),
      "no halos",
    );
    // orthogonal draws it as an org chart; straight as lines.
    const routed = await render(body, draw, {
      renderer,
      orient: "vertical",
      multiParent: false,
      linkStyle: "orthogonal",
    });
    assert.deepStrictEqual(routed.links, drawn.links);
    assert.ok(routed.linkDs.every(d => /L/.test(d) && !/C/.test(d)));
    assert.ok(
      routed.labels.every(l => l.halo && l.stroke),
      "halos",
    );
    const straight = await render(body, draw, {
      renderer,
      orient: "vertical",
      multiParent: false,
      linkStyle: "straight",
    });
    assert.ok(straight.linkDs.every(d => /^M[^L]+L[^L]+$/.test(d)));
    assert.ok(
      straight.labels.every(l => !l.halo),
      "no halos",
    );
  });

for (const renderer of ["svg", "canvas"])
  it(`Tree multiple parents (${renderer}): label halos follow the theme`, async () => {
    const light = await render(body, draw, {
      renderer,
      orient: "vertical",
      linkStyle: "orthogonal",
    });
    const dark = await render(body, draw, {
      renderer,
      orient: "vertical",
      linkStyle: "orthogonal",
      theme: "dark",
    });
    assert.ok(dark.labels.every(l => l.halo));
    assert.notStrictEqual(dark.labels[0].stroke, light.labels[0].stroke);
  });
