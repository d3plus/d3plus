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
  routeSharedLinks,
  runStages,
  sharedLinkD,
  straightTreeLinkD,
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

it("routeSharedLinks: each link routed from its parent to its child", () => {
  const chart = new Tree().config({data: rows, groupBy});
  chart._preDraw();
  const node = (depth, team, x, y) => ({
    depth,
    data: {division: "eng", team},
    i: 0,
    x,
    y,
  });
  const p = node(1, "a", 50, 0);
  const a = node(2, "a", 0, 100);
  const b = node(2, "b", 100, 100);
  const links = [
    {parent: p, child: a, key: "p-a"},
    {parent: p, child: b, key: "p-b"},
  ];
  const routes = routeSharedLinks(chart, links, true, (d, end) =>
    end === "child" ? 30 : 10,
  );
  const pa = routes.get("p-a");
  assert.deepStrictEqual(pa[0], [50, 0]);
  assert.deepStrictEqual(pa.at(-1), [0, 100]);
  // The jog runs between the parent and the child's label (10 to 70),
  // its corners 0.15 of the 100px gap across.
  assert.ok(
    pa.some(([x, y]) => x === 0 && y === 55),
    JSON.stringify(pa),
  );
  // Both leave the parent on one stem.
  assert.deepStrictEqual(routes.get("p-b")[1], pa[1]);
  // Running right, the jog is across.
  const right = routeSharedLinks(chart, links, false).get("p-a");
  assert.deepStrictEqual(right[1][1], 0);
});

it("sharedLinkD: from the child to the parent, cut at each outline", () => {
  const route = [
    [0, 0],
    [0, 50],
    [100, 50],
    [100, 100],
  ];
  assert.strictEqual(
    sharedLinkD(route, [100, 100], {child: 10, parent: 5}),
    "M0,-10L0,-50L-100,-50L-100,-95",
  );
});

it("Tree: orthogonal routes a shared node's links square to its level", () => {
  for (const orient of ["vertical", "horizontal"]) {
    const {chart} = layout({orient, linkStyle: "orthogonal"});
    const shared = chart.ctx.linksData.filter(d => d.linkKey);
    assert.strictEqual(shared.length, 9);
    for (const d of shared) {
      const path = chart.ctx.linkD(d, {child: 0, parent: 0});
      assert.ok(!/C/.test(path), path);
      const [, x, y] = path.match(/^M[-\d.]+,[-\d.]+L([-\d.]+),([-\d.]+)/);
      assert.strictEqual(Number(orient === "vertical" ? x : y), 0, path);
    }
  }
  // A strict tree is routed the same way, a parent's links sharing a stem.
  const strict = rows.filter((d, i) => i !== 3 && i !== 4);
  const {chart} = layout({data: strict, linkStyle: "orthogonal"});
  const paths = chart.ctx.linksData.map(d => ({
    d,
    path: chart.ctx.linkD(d, {child: 0, parent: 0}),
  }));
  assert.ok(paths.every(({path}) => !/C/.test(path)));
  const fan = paths.filter(
    ({d}) => d.parent.data.division === "eng" && d.depth === 2,
  );
  assert.strictEqual(fan.length, 2);
  // Both reach the parent along its stem, at the same point.
  const end = ({d, path}) => {
    const [x, y] = path
      .match(/L([-\d.]+),([-\d.]+)$/)
      .slice(1)
      .map(Number);
    return [x + d.x, y + d.y];
  };
  assert.deepStrictEqual(end(fan[0]), end(fan[1]));
  // Routed links run through the labels on their stems, which take a halo.
  assert.strictEqual(chart.ctx.treeLabelHalo, true);
  for (const multiParent of [true, false])
    assert.strictEqual(
      layout({multiParent, linkStyle: "step"}).chart.ctx.treeLabelHalo,
      true,
    );
});

/** The path's points, its `M`/`L` commands' coordinates. */
const pathPoints = path =>
  [...path.matchAll(/[ML]([-\d.]+),([-\d.]+)/g)].map(m => [+m[1], +m[2]]);

it("Tree: linkStyle step routes on square corners", () => {
  const {chart} = layout({linkStyle: "step"});
  for (const d of chart.ctx.linksData) {
    const points = pathPoints(chart.ctx.linkD(d, {child: 0, parent: 0}));
    for (let k = 1; k < points.length; k++) {
      const [[x0, y0], [x1, y1]] = [points[k - 1], points[k]];
      assert.ok(Math.abs(x1 - x0) < 1e-6 || Math.abs(y1 - y0) < 1e-6);
    }
  }
  const rounded = layout({linkStyle: "orthogonal"}).chart;
  assert.ok(
    rounded.ctx.linksData.some(d => {
      const points = pathPoints(rounded.ctx.linkD(d, {child: 0, parent: 0}));
      return points.some(
        ([x, y], k) =>
          k > 0 &&
          Math.abs(x - points[k - 1][0]) > 1e-6 &&
          Math.abs(y - points[k - 1][1]) > 1e-6,
      );
    }),
    "orthogonal rounds its corners",
  );
});

it("Tree: linkStyle spline (the default) draws every link as an S-curve", () => {
  assert.strictEqual(new Tree().linkStyle(), "spline");
  for (const multiParent of [true, false])
    for (const orient of ["vertical", "horizontal"]) {
      const {chart} = layout({multiParent, orient});
      for (const d of chart.ctx.linksData) {
        const px = d.parent.x - d.x;
        const py = d.parent.y - d.y;
        const reach = {child: 4, parent: 6};
        const expected =
          orient === "vertical"
            ? `M0,-4C0,${(py + 2) / 2} ${px},${(py + 2) / 2} ${px},${py + 6}`
            : `M-4,0C${(px + 2) / 2},0 ${(px + 2) / 2},${py} ${px + 6},${py}`;
        assert.strictEqual(chart.ctx.linkD(d, reach), expected);
      }
      assert.strictEqual(chart.ctx.treeLabelHalo, false, "no halo");
    }
});

it("Tree: linkStyle straight draws a line to the parent's center", () => {
  for (const multiParent of [true, false]) {
    const {chart} = layout({multiParent, linkStyle: "straight"});
    for (const d of chart.ctx.linksData)
      assert.strictEqual(
        chart.ctx.linkD(d, {child: 3, parent: 4}),
        straightTreeLinkD(d, {child: 3, parent: 4}),
      );
    assert.strictEqual(chart.ctx.treeLabelHalo, false, "no halo");
  }
});

it("straightTreeLinkD: from the child toward the parent, cut at each end", () => {
  const d = {x: 100, y: 100, parent: {x: 130, y: 60}};
  // 50px long, along (0.6, -0.8).
  assert.strictEqual(
    straightTreeLinkD(d, {child: 10, parent: 5}),
    "M6,-8L27,-36",
  );
  assert.strictEqual(
    straightTreeLinkD(
      {x: 0, y: 0, parent: {x: 0, y: 0}},
      {child: 1, parent: 1},
    ),
    "M0,0L0,0",
  );
});

it("Tree: the radial orient ignores linkStyle", () => {
  const radial = style =>
    layout({orient: "radial", multiParent: false, linkStyle: style}).chart;
  const a = radial("spline");
  const b = radial("orthogonal");
  const d = a.ctx.linksData[0];
  assert.strictEqual(
    a.ctx.linkD(d, {child: 0, parent: 0}),
    b.ctx.linkD(b.ctx.linksData[0], {child: 0, parent: 0}),
  );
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
