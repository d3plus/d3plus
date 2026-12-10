import assert from "node:assert";
import {it} from "vitest";

import {useJsdom} from "~test/jsdom.js";
import {Tree} from "../../index.ts";
import {
  applyTreeLayout,
  dagKey,
  hasSharedNodes,
  layoutSharedNodes,
  mergeSharedNodes,
  runStages,
} from "../../internal.ts";

useJsdom();

/**
    A Tree whose data isn't a strict tree: an id under more than one parent
    at its level is drawn once, linked to each parent, and the nodes are
    laid out in layers, one per level. A strict tree lays out as it always
    has.
*/

// "auth" sits under both "platform" and "mobile"; "mobile" under both
// "eng" and "product".
const rows = [
  {division: "eng", team: "platform", project: "auth", value: 3},
  {division: "eng", team: "platform", project: "billing", value: 2},
  {division: "eng", team: "mobile", project: "app", value: 5},
  {division: "eng", team: "mobile", project: "auth", value: 1},
  {division: "product", team: "mobile", project: "app", value: 4},
  {division: "product", team: "growth", project: "onboarding", value: 2},
];
const groupBy = ["division", "team", "project"];

/** Lays a Tree out and returns its nodes and links by id. */
function layout(config = {}) {
  const chart = new Tree().config({
    data: rows,
    groupBy,
    height: 300,
    width: 600,
    multiParent: true,
    ...config,
  });
  chart._preDraw();
  chart._margin = {top: 0, right: 0, bottom: 0, left: 0};
  chart._padding = {top: 0, right: 0, bottom: 0, left: 0};
  const nodes = runStages({viz: chart}, [applyTreeLayout]).shapeData;
  const id = d => chart._ids(d.data)[d.depth - 1];
  return {
    chart,
    nodes,
    byId: Object.fromEntries(nodes.map(d => [`${d.depth}:${id(d)}`, d])),
    links: chart.ctx.linksData.map(d => [id(d.parent), id(d), d.linkKey]),
  };
}

/** A small drawn tree as `buildTreeData` leaves it: d3 nodes with rows. */
function drawn(chart) {
  chart._preDraw();
  const node = (depth, row, parent) => ({
    depth,
    data: {...row},
    rows: [row],
    parent,
    i: 0,
  });
  const root = {depth: 0};
  const a = node(1, rows[0], root);
  const b = node(1, rows[4], root);
  const x1 = node(2, rows[2], a);
  const x2 = node(2, rows[4], b);
  return [a, b, x1, x2];
}

it("dagKey: a node's depth and its id there", () => {
  const chart = new Tree().config({data: rows, groupBy});
  const [a, , x1, x2] = drawn(chart);
  assert.strictEqual(dagKey(chart, a), "1\u0000eng");
  assert.strictEqual(dagKey(chart, x1), dagKey(chart, x2));
});

it("hasSharedNodes: whether any id repeats at its depth", () => {
  const chart = new Tree().config({data: rows, groupBy});
  const nodes = drawn(chart);
  assert.strictEqual(hasSharedNodes(chart, nodes), true);
  assert.strictEqual(hasSharedNodes(chart, nodes.slice(0, 3)), false);
});

it("mergeSharedNodes: one node per id, a link to each parent, rows merged", () => {
  const chart = new Tree().config({data: rows, groupBy});
  const nodes = drawn(chart);
  const merged = mergeSharedNodes(chart, nodes);
  assert.strictEqual(merged.nodes.length, 3);
  const mobile = merged.nodes[2];
  assert.strictEqual(mobile, nodes[2], "the first repeat, in place");
  assert.strictEqual(mobile.data.value, 9, "rows merged");
  assert.deepStrictEqual(
    merged.links.map(l => l.key),
    ["eng-mobile", "product-mobile"],
  );
  assert.deepStrictEqual(merged.nodes[0].children, [mobile]);
  assert.deepStrictEqual(merged.nodes[1].children, [mobile]);
  assert.strictEqual(mobile.parent, nodes[0], "its first parent");
});

it("layoutSharedNodes: layers by depth, the shared child between its parents", () => {
  const chart = new Tree().config({data: rows, groupBy});
  const merged = mergeSharedNodes(chart, drawn(chart));
  const out = layoutSharedNodes(chart, merged.nodes, merged.links, 300, 100);
  const [a, b, x] = out;
  assert.deepStrictEqual(
    out.map(d => d.i),
    [0, 1, 2],
  );
  assert.strictEqual(a.y, 50);
  assert.strictEqual(x.y, 100);
  assert.ok(a.x > 0 && b.x < 300);
  assert.ok(Math.abs(x.x - (a.x + b.x) / 2) < 1e-6, "centered");
});

it("multiParent: off by default, a shared id drawn under each parent", () => {
  assert.strictEqual(new Tree().multiParent(), false);
  assert.strictEqual(new Tree().multiParent("yes").multiParent(), false);
  const {nodes, links} = layout({multiParent: false});
  // 2 divisions, 4 teams (mobile twice), 6 projects (app and auth twice).
  assert.strictEqual(nodes.length, 12);
  assert.ok(
    links.every(l => l[2] === undefined),
    "tidy-tree link keys",
  );
  const mobiles = nodes.filter(d => d.depth === 2 && d.data.team === "mobile");
  assert.strictEqual(mobiles.length, 2);
});

it("Tree: a shared id draws once, linked to every parent", () => {
  const {nodes, byId, links} = layout();
  assert.strictEqual(nodes.length, 9, "2 divisions, 3 teams, 4 projects");
  assert.strictEqual(Object.keys(byId).length, 9, "each id once per depth");
  // Every link once, keyed by its parent and child.
  assert.deepStrictEqual(
    links.map(l => l[2]).sort(),
    [
      "eng-mobile",
      "eng-platform",
      "mobile-app",
      "mobile-auth",
      "platform-auth",
      "platform-billing",
      "product-growth",
      "product-mobile",
      "growth-onboarding",
    ].sort(),
  );
  // A shared node sits between its parents, a layer below them.
  const mobile = byId["2:mobile"];
  assert.ok(byId["1:eng"].y < mobile.y && mobile.y < byId["3:auth"].y);
  assert.ok(
    mobile.x > Math.min(byId["1:eng"].x, byId["1:product"].x) &&
      mobile.x < Math.max(byId["1:eng"].x, byId["1:product"].x),
  );
  // A shared leaf merges its rows.
  assert.strictEqual(byId["3:auth"].data.value, 4);
  assert.strictEqual(byId["3:app"].data.value, 9);
  // Every node in each layer keeps clear of its neighbors.
  for (const depth of [1, 2, 3]) {
    const xs = nodes
      .filter(d => d.depth === depth)
      .map(d => d.x)
      .sort((p, q) => p - q);
    for (let k = 1; k < xs.length; k++) assert.ok(xs[k] - xs[k - 1] > 20);
  }
});

it("Tree: horizontal maps the layers to the right", () => {
  const {byId} = layout({orient: "horizontal"});
  assert.ok(byId["1:eng"].x < byId["2:mobile"].x);
  assert.ok(byId["2:mobile"].x < byId["3:app"].x);
});

it("Tree: a strict tree takes no shared links", () => {
  const strict = rows.filter((d, i) => i !== 3 && i !== 4);
  const {chart, links} = layout({data: strict});
  assert.ok(links.every(l => l[2] === undefined));
  assert.strictEqual(chart.ctx.linksData.length, strict.length + 3);
});
