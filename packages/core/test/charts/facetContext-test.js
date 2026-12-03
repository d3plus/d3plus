import {it} from "vitest";
import assert from "assert";
import {themeLight} from "../../src/utils/theme.ts";
import {
  FACET_CONTEXT_KEY,
  contextMarks,
  facetContextSlot,
  fillFacetContext,
} from "../../src/charts/facet/facetContext.ts";
import {
  FACET_CONTEXT_OPACITY,
  resolveFacetConfig,
  resolveFacetContext,
} from "../../src/charts/facet/facetConfig.ts";

/**
    Small multiples' faded context (`facetConfig.context`): the config, the
    slot a chart leaves for it, the faded marks taken from a panel, and the
    marks each panel draws from the others.
*/

const line = (key, extra = {}) => ({
  type: "path",
  key,
  d: "M0,0L10,10",
  datum: {id: key},
  index: 0,
  aria: {label: key},
  hoverPaint: {stroke: "red"},
  paint: {stroke: "#4263eb", fill: "none", opacity: 0.8},
  ...extra,
});

it("resolveFacetContext: true, an object, or off", () => {
  assert.strictEqual(resolveFacetContext(undefined), undefined);
  assert.strictEqual(resolveFacetContext(false), undefined);
  assert.deepStrictEqual(resolveFacetContext(true), {
    opacity: FACET_CONTEXT_OPACITY,
  });
  assert.deepStrictEqual(resolveFacetContext({}), {opacity: 0.25});
  assert.deepStrictEqual(resolveFacetContext({opacity: 2, color: "#f00"}), {
    opacity: 1,
    color: "#f00",
  });
  assert.deepStrictEqual(resolveFacetContext({opacity: NaN, color: ""}), {
    opacity: 0.25,
  });
  assert.strictEqual(resolveFacetConfig({}).context, undefined);
  assert.deepStrictEqual(resolveFacetConfig({context: true}).context, {
    opacity: 0.25,
  });
});

it("facetContextSlot: only in a panel draw, with context on", () => {
  const viz = (step, context) => ({
    _facetStep: step,
    schema: {facetConfig: context === undefined ? {} : {context}},
  });
  assert.deepStrictEqual(facetContextSlot(viz("panel", undefined)), []);
  assert.deepStrictEqual(facetContextSlot(viz("chrome", true)), []);
  assert.deepStrictEqual(facetContextSlot(viz(undefined, true)), []);
  assert.deepStrictEqual(facetContextSlot(viz("panel", true)), [
    {type: "group", key: FACET_CONTEXT_KEY, children: []},
  ]);
});

it("contextMarks: faded, inert marks without axes, labels, or hit areas", () => {
  const nodes = [
    {
      type: "group",
      key: "plot-y-axis-grid",
      children: [line("grid", {datum: {id: 1}})],
    },
    {
      type: "group",
      key: "plot-domain-clip-0",
      clip: {type: "rect", x: 0, y: 0, width: 10, height: 10},
      aria: {label: "clip"},
      children: [
        line("a"),
        line("a::hit"),
        {type: "text", key: "label", datum: {id: "a"}, lines: []},
        line("deco", {datum: undefined}),
        {
          type: "rect",
          key: "bar",
          datum: {id: "b"},
          paint: {fill: "#e8590c", stroke: "transparent"},
        },
      ],
    },
    {type: "group", key: "plot-x-axis", children: [line("tick")]},
    {type: "group", key: "marginal-x-rug", children: [line("rug")]},
    {type: "group", key: "empty", children: [line("x::hit")]},
  ];
  const out = contextMarks(nodes, {color: "#999", opacity: 0.25});
  assert.strictEqual(out.length, 1);
  const group = out[0];
  assert.strictEqual(group.key, "plot-domain-clip-0");
  assert.ok(group.clip, "clips are kept");
  assert.strictEqual(group.aria, undefined);
  assert.deepStrictEqual(
    group.children.map(n => n.key),
    ["a", "bar"],
  );
  const [path, bar] = group.children;
  for (const node of [path, bar]) {
    assert.strictEqual(node.interactive, false);
    for (const k of ["datum", "index", "aria", "hoverPaint"])
      assert.strictEqual(node[k], undefined, k);
  }
  assert.deepStrictEqual(path.paint, {
    stroke: "#999",
    fill: "none",
    opacity: 0.2,
  });
  assert.deepStrictEqual(bar.paint, {
    fill: "#999",
    stroke: "transparent",
    opacity: 0.25,
  });
  // The panel's own nodes are untouched.
  assert.strictEqual(nodes[1].children[0].paint.stroke, "#4263eb");
});

it("fillFacetContext: each panel draws the others' marks on its plot area", () => {
  const area = (x, y) => ({x, y, width: 100, height: 80});
  const panels = [
    {key: "facet-A", scene: [line("a")], plotArea: area(30, 0)},
    {key: "facet-B", scene: [line("b")], plotArea: area(0, 0)},
    {key: "facet-C", scene: [line("c")], plotArea: {...area(0, 0), width: 50}},
  ];
  const slot = key => ({
    type: "group",
    key: `${key}/cells`,
    children: [
      {
        type: "group",
        key: `${key}/body`,
        children: [
          {type: "group", key: `${key}/${FACET_CONTEXT_KEY}`, children: []},
        ],
      },
    ],
  });
  const composed = () => panels.map(p => slot(p.key));
  const viz = context => ({schema: {facetConfig: {context}}});
  const contextOf = (scene, key) =>
    scene.find(n => n.key === `${key}/cells`).children[0].children[0].children;

  const scene = composed();
  fillFacetContext(viz(true), scene, panels, true);
  const a = contextOf(scene, "facet-A");
  // B lines up with A; C's plot is a different size, so it's left out.
  assert.deepStrictEqual(
    a.map(g => [g.key, g.transform]),
    [[`facet-A/${FACET_CONTEXT_KEY}/facet-B`, {x: 30, y: 0}]],
  );
  assert.strictEqual(
    a[0].children[0].key,
    `facet-A/${FACET_CONTEXT_KEY}/facet-B/b`,
  );
  assert.strictEqual(a[0].children[0].paint.stroke, themeLight.context);
  assert.strictEqual(a[0].children[0].paint.opacity, 0.8 * 0.25);
  const b = contextOf(scene, "facet-B");
  assert.deepStrictEqual(b[0].transform, {x: -30, y: 0});
  assert.strictEqual(contextOf(scene, "facet-C").length, 0);

  // A color of its own, and the dark theme's gray.
  const colored = composed();
  fillFacetContext(viz({color: "#0f0"}), colored, panels, true);
  assert.strictEqual(
    contextOf(colored, "facet-A")[0].children[0].paint.stroke,
    "#0f0",
  );
  const dark = composed();
  fillFacetContext(
    {...viz(true), _theme: {context: "#adb5bd"}},
    dark,
    panels,
    true,
  );
  assert.strictEqual(
    contextOf(dark, "facet-A")[0].children[0].paint.stroke,
    "#adb5bd",
  );

  // Off, or panels fitting their own scales: nothing.
  for (const [config, shared] of [
    [false, true],
    [true, false],
  ]) {
    const none = composed();
    fillFacetContext(viz(config), none, panels, shared);
    assert.strictEqual(contextOf(none, "facet-A").length, 0);
  }
});
