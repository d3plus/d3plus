import assert from "node:assert";
import {it} from "vitest";

import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../index.ts";
import {
  alongLayer,
  applyNetworkLayout,
  bendPath,
  layerAxis,
  networkLive,
  nudgeNetworkNode,
  placeLayeredNodes,
  unpinNetworkNode,
  HIERARCHICAL_GAP_MAX,
  hierarchicalLayerGap,
  layoutDirectionOf,
  layoutHierarchicalNetwork,
  resolveGraphLinks,
  resolveGraphNodes,
  runStages,
} from "../../internal.ts";

useJsdom();

/**
    Network's `layout: "hierarchical"`: nodes in layers along the links'
    direction, the first layer at the side `layoutDirection` names, links
    curving through the layers between their ends.
*/

const links = [
  {source: "a", target: "b"},
  {source: "b", target: "c"},
  {source: "c", target: "d"},
  {source: "a", target: "d"},
  {source: "d", target: "b"},
  {source: "c", target: "c"},
];

/** A hierarchical Network laid out, with its laid-out nodes and links. */
function layout(config = {}) {
  const chart = new Network().config({
    links,
    layout: "hierarchical",
    height: 400,
    width: 600,
    ...config,
  });
  chart._preDraw();
  chart._margin = {top: 0, right: 0, bottom: 0, left: 0};
  chart._padding = {top: 0, right: 0, bottom: 0, left: 0};
  const laid = runStages({viz: chart}, [applyNetworkLayout]).shapeData;
  return {
    chart,
    byId: Object.fromEntries(laid.map(n => [n.id, n])),
    links: chart.ctx.networkCtx.links,
  };
}

it("layoutDirectionOf: one of the four directions, else down", () => {
  assert.strictEqual(layoutDirectionOf("left"), "left");
  assert.strictEqual(layoutDirectionOf("up"), "up");
  assert.strictEqual(layoutDirectionOf("sideways"), "down");
  assert.strictEqual(layoutDirectionOf(undefined), "down");
});

it("hierarchicalLayerGap: gives the layout the chart's shape, within bounds", () => {
  // 4 across, 3 layers, a square chart: 2 spacings per layer.
  assert.strictEqual(hierarchicalLayerGap(4, 3, "down", 500, 500), 2);
  // Running right, the chart's width spreads the layers.
  assert.strictEqual(hierarchicalLayerGap(4, 3, "right", 1000, 500), 4);
  assert.strictEqual(hierarchicalLayerGap(0, 9, "down", 800, 400), 1);
  assert.strictEqual(
    hierarchicalLayerGap(40, 2, "down", 400, 800),
    HIERARCHICAL_GAP_MAX,
  );
  assert.strictEqual(hierarchicalLayerGap(4, 1, "down", 500, 500), 1);
});

it("layoutHierarchicalNetwork: layer positions, and a path for each link", () => {
  const chart = new Network().config({links, layout: "hierarchical"});
  chart._preDraw();
  const nodes = resolveGraphNodes(chart);
  const graph = resolveGraphLinks(chart, nodes);
  const paths = layoutHierarchicalNetwork(chart, nodes, graph, 400, 400);
  const at = Object.fromEntries(nodes.map(n => [n.id, [n.fx, n.fy]]));
  assert.ok(at.a[1] < at.b[1] && at.b[1] < at.c[1] && at.c[1] < at.d[1]);
  // Every link but the loop gets a path, from its source to its target.
  assert.strictEqual(paths.size, 5);
  for (const [l, points] of paths) {
    assert.deepStrictEqual(points[0], at[l.source.id]);
    assert.deepStrictEqual(points.at(-1), at[l.target.id]);
  }
  // The cached layout is reused.
  const cached = chart.ctx.networkLayeredCache.layout;
  layoutHierarchicalNetwork(chart, nodes, graph, 400, 400);
  assert.strictEqual(chart.ctx.networkLayeredCache.layout, cached);
});

it("applyNetworkLayout: layers run down the chart, links follow them", () => {
  const {byId, links: laid} = layout();
  assert.ok(byId.a.y < byId.b.y && byId.b.y < byId.c.y);
  assert.ok(byId.c.y < byId.d.y);
  for (const n of Object.values(byId)) {
    assert.ok(n.x - n.r >= 0 && n.x + n.r <= 600, `${n.id} inside`);
    assert.ok(n.y - n.r >= 0 && n.y + n.r <= 400, `${n.id} inside`);
  }
  const long = laid.find(l => l.source.id === "a" && l.target.id === "d");
  assert.ok(long.points.length > 2, "the long link curves through layers");
  assert.deepStrictEqual(long.points[0], [byId.a.x, byId.a.y]);
  assert.deepStrictEqual(long.points.at(-1), [byId.d.x, byId.d.y]);
  // The link closing the cycle runs back up, from d to b.
  const back = laid.find(l => l.source.id === "d" && l.target.id === "b");
  assert.ok(back.points[0][1] > back.points.at(-1)[1]);
  // A loop stays a loop.
  const loop = laid.find(l => l.source.id === "c" && l.target.id === "c");
  assert.ok(loop.loop && !loop.points);
});

it("applyNetworkLayout: each layoutDirection turns the layers", () => {
  const right = layout({layoutDirection: "right"}).byId;
  assert.ok(right.a.x < right.b.x && right.c.x < right.d.x);
  const left = layout({layoutDirection: "left"}).byId;
  assert.ok(left.a.x > left.b.x && left.c.x > left.d.x);
  const up = layout({layoutDirection: "up"}).byId;
  assert.ok(up.a.y > up.b.y && up.c.y > up.d.y);
});

it("applyNetworkLayout: linkBundle is ignored, nodes smaller than their spacing", () => {
  const {byId, links: laid} = layout({linkBundle: true});
  const straight = laid.find(l => l.source.id === "a" && l.target.id === "b");
  // A link between neighboring layers is an S-curve, not a bundle.
  assert.strictEqual(straight.points.length, 13);
  const gap = Math.abs(byId.a.y - byId.b.y);
  assert.ok(byId.a.r < gap / 2);
});

it("layerAxis: across the layers' direction, only in this layout", () => {
  const axis = config => layerAxis(new Network().config(config));
  assert.strictEqual(axis({layout: "hierarchical"}), "x");
  assert.strictEqual(
    axis({layout: "hierarchical", layoutDirection: "up"}),
    "x",
  );
  assert.strictEqual(
    axis({layout: "hierarchical", layoutDirection: "left"}),
    "y",
  );
  assert.strictEqual(axis({layout: "force"}), undefined);
});

it("alongLayer: keeps the coordinate off the axis", () => {
  const from = {x: 1, y: 2};
  const to = {x: 10, y: 20};
  assert.deepStrictEqual(alongLayer(to, from, "x"), {x: 10, y: 2});
  assert.deepStrictEqual(alongLayer(to, from, "y"), {x: 1, y: 20});
  assert.strictEqual(alongLayer(to, from, undefined), to);
});

it("bendPath: one end moves, the other stays, the middle in between", () => {
  const path = () => [
    [0, 0],
    [0, 5],
    [0, 10],
  ];
  const start = path();
  bendPath(start, [4, 0], true);
  assert.deepStrictEqual(start, [
    [4, 0],
    [2, 5],
    [0, 10],
  ]);
  const end = path();
  bendPath(end, [4, 0], false);
  assert.deepStrictEqual(end, [
    [0, 0],
    [2, 5],
    [4, 10],
  ]);
  const still = path();
  bendPath(still, [0, 0], true);
  assert.deepStrictEqual(still, path());
});

it("placeLayeredNodes: a dropped node on its layer, its links following", () => {
  const first = layout();
  const b = first.byId.b;
  const state = networkLive(first.chart);
  assert.strictEqual(state.positions.get("b").x, b.x);
  assert.deepStrictEqual(state.laid.get("b"), {x: b.x, y: b.y});
  // Dropped 40px right and 30px down: only the move along the layer counts.
  state.pinned.set("b", {x: b.x + 40, y: b.y + 30});
  const chart = first.chart;
  const laid = runStages({viz: chart}, [applyNetworkLayout]).shapeData;
  const moved = laid.find(n => n.id === "b");
  assert.strictEqual(moved.x, b.x + 40);
  assert.strictEqual(moved.y, b.y);
  const ab = chart.ctx.networkCtx.links.find(
    l => l.source.id === "a" && l.target.id === "b",
  );
  assert.deepStrictEqual(ab.points.at(-1), [moved.x, moved.y]);
  assert.deepStrictEqual(ab.points[0], [first.byId.a.x, first.byId.a.y]);
  // Kept inside the chart.
  state.pinned.set("b", {x: 9999, y: b.y});
  const far = runStages({viz: chart}, [applyNetworkLayout]).shapeData;
  const edge = far.find(n => n.id === "b");
  assert.strictEqual(edge.x, 600 - edge.r);
  // Not in small multiples.
  chart._facetStep = "panel";
  const before = new Map(state.positions);
  placeLayeredNodes(chart, [], new Map(), {width: 1, height: 1});
  assert.deepStrictEqual(state.positions, before);
});

it("nudgeNetworkNode and unpinNetworkNode: along the layer, then home", () => {
  const {chart, byId} = layout({layoutDirection: "right"});
  chart._sceneRenderer = undefined;
  const b = byId.b;
  assert.ok(nudgeNetworkNode(chart, "b", [10, 10]));
  const state = networkLive(chart);
  assert.deepStrictEqual(state.pinned.get("b"), {x: b.x, y: b.y + 10});
  // Straight across the layers, it doesn't move.
  assert.strictEqual(nudgeNetworkNode(chart, "b", [10, 0]), false);
  assert.ok(unpinNetworkNode(chart, "b"));
  assert.deepStrictEqual(state.positions.get("b"), {x: b.x, y: b.y});
});
