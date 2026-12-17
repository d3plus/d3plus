import assert from "node:assert";
import {it} from "vitest";

import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../index.ts";
import {
  alongLayer,
  applyNetworkLayout,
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
  routeHierarchicalLinks,
  runStages,
} from "../../internal.ts";

useJsdom();

/**
    Network's `layout: "hierarchical"`: nodes in layers along the links'
    direction, the first layer at the side `layoutDirection` names, links
    routed like a flowchart's through the layers between their ends.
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

it("layoutHierarchicalNetwork: layer positions, and bends for each link", () => {
  const chart = new Network().config({links, layout: "hierarchical"});
  chart._preDraw();
  const nodes = resolveGraphNodes(chart);
  const graph = resolveGraphLinks(chart, nodes);
  const paths = layoutHierarchicalNetwork(chart, nodes, graph, 400, 400);
  const at = Object.fromEntries(nodes.map(n => [n.id, [n.fx, n.fy]]));
  assert.ok(at.a[1] < at.b[1] && at.b[1] < at.c[1] && at.c[1] < at.d[1]);
  // Every link but the loop gets bends, from its source to its target,
  // one in each layer it passes.
  assert.strictEqual(paths.size, 5);
  for (const [l, points] of paths) {
    assert.deepStrictEqual(points[0], at[l.source.id]);
    assert.deepStrictEqual(points.at(-1), at[l.target.id]);
    const layers = Math.abs(at[l.target.id][1] - at[l.source.id][1]);
    const step = Math.abs(points[1][1] - points[0][1]);
    assert.ok(Math.abs(points.length - 1 - layers / step) < 1e-9);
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
  const ab = laid.find(l => l.source.id === "a" && l.target.id === "b");
  // A link between neighboring layers leaves and enters straight down, not
  // a bundle.
  const [p0, p1] = ab.points;
  const [q1, q0] = ab.points.slice(-2);
  assert.strictEqual(p1[0], p0[0]);
  assert.ok(p1[1] > p0[1]);
  assert.strictEqual(q1[0], q0[0]);
  assert.ok(q1[1] < q0[1]);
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
  placeLayeredNodes(chart, [], {width: 1, height: 1});
  assert.deepStrictEqual(state.positions, before);
});

it("routeHierarchicalLinks: routes from the nodes' centers, each run square", () => {
  for (const layoutDirection of ["down", "up", "right", "left"]) {
    const {byId, links: laid} = layout({
      layoutDirection,
      linkStyle: "orthogonal",
    });
    const vertical = layoutDirection === "down" || layoutDirection === "up";
    for (const l of laid.filter(l => l.points)) {
      const [s, t] = [byId[l.source.id], byId[l.target.id]];
      assert.deepStrictEqual(l.points[0], [s.x, s.y]);
      assert.deepStrictEqual(l.points.at(-1), [t.x, t.y]);
      // Out of the source and into the target along the layers.
      const across = vertical ? 0 : 1;
      assert.strictEqual(l.points[1][across], s[vertical ? "x" : "y"]);
      assert.strictEqual(l.points.at(-2)[across], t[vertical ? "x" : "y"]);
      assert.ok(l.stems.source.startsWith(`${l.source.id}\u0000`));
      assert.ok(l.labelAt && Number.isFinite(l.labelAt.x));
    }
  }
  // Only the drawn links are routed.
  const {chart, links: laid} = layout({linkStyle: "orthogonal"});
  const ab = laid.find(l => l.source.id === "a" && l.target.id === "b");
  const before = ab.points;
  const bends = new Map([
    [
      ab,
      [
        [0, 0],
        [0, 1],
      ],
    ],
  ]);
  routeHierarchicalLinks(chart, bends, []);
  assert.strictEqual(ab.points, before);
  routeHierarchicalLinks(chart, bends, [ab]);
  assert.notStrictEqual(ab.points, before);
  assert.deepStrictEqual(ab.points[0], [ab.source.x, ab.source.y]);
  assert.deepStrictEqual(ab.points.at(-1), [ab.target.x, ab.target.y]);
});

/** Whether a polyline turns only square, every segment along an axis. */
const square = points =>
  points
    .slice(1)
    .every(
      ([x, y], k) =>
        Math.abs(x - points[k][0]) < 1e-6 || Math.abs(y - points[k][1]) < 1e-6,
    );

it("linkStyle: spline by default, each link curved on its own", () => {
  assert.strictEqual(new Network().linkStyle(), "spline");
  for (const layoutDirection of ["down", "right"]) {
    const vertical = layoutDirection === "down";
    const {chart, byId, links: laid} = layout({layoutDirection});
    assert.strictEqual(chart.ctx.networkStems, undefined);
    for (const l of laid.filter(l => l.points)) {
      const [s, t] = [byId[l.source.id], byId[l.target.id]];
      assert.deepStrictEqual(l.points[0], [s.x, s.y]);
      assert.deepStrictEqual(l.points.at(-1), [t.x, t.y]);
      assert.strictEqual(l.stems, undefined);
      assert.strictEqual(l.labelAt, undefined);
      // It leaves and meets its nodes square to their layers, then curves.
      const across = vertical ? 0 : 1;
      assert.strictEqual(l.points[1][across], s[vertical ? "x" : "y"]);
      assert.strictEqual(l.points.at(-2)[across], t[vertical ? "x" : "y"]);
      if (s[vertical ? "x" : "y"] !== t[vertical ? "x" : "y"])
        assert.ok(!square(l.points), `${l.source.id}-${l.target.id} curves`);
    }
  }
});

it("linkStyle: a spline sweeps past the bends no node needs", () => {
  const node = (id, x, y) => ({id, x, y, r: 5, shape: "Circle"});
  const [a, d] = [node("a", 0, 0), node("d", 100, 300)];
  const ad = {source: a, target: d};
  const bends = new Map([
    [
      ad,
      [
        [0, 0],
        [50, 100],
        [50, 200],
        [100, 300],
      ],
    ],
  ]);
  const v = {schema: {layoutDirection: "down", linkStyle: "spline"}, ctx: {}};
  const away = (points, n) =>
    Math.min(...points.map(([x, y]) => Math.hypot(x - n.x, y - n.y)));
  // Nothing in the way: one curve, through its middle.
  routeHierarchicalLinks(v, bends, [ad], [a, d]);
  assert.ok(away(ad.points, {x: 50, y: 150}) < 5, JSON.stringify(ad.points));
  // A node in the next layer, where that curve crosses it: the curve
  // keeps the bend that steers around it.
  const x = {...node("x", 20, 100), r: 10};
  assert.ok(away(ad.points, x) < x.r);
  routeHierarchicalLinks(v, bends, [ad], [a, d, x]);
  assert.ok(away(ad.points, x) >= x.r, JSON.stringify(ad.points));
  assert.ok(away(ad.points, {x: 50, y: 100}) < 1e-9);
  // Straight links keep every bend.
  v.schema.linkStyle = "straight";
  routeHierarchicalLinks(v, bends, [ad], [a, d]);
  assert.deepStrictEqual(ad.points, bends.get(ad));
});

it("linkStyle: straight, step, and orthogonal", () => {
  const {byId, links: straight} = layout({linkStyle: "straight"});
  const ab = straight.find(l => l.source.id === "a" && l.target.id === "b");
  // Neighboring layers: one straight line, center to center.
  assert.deepStrictEqual(ab.points, [
    [byId.a.x, byId.a.y],
    [byId.b.x, byId.b.y],
  ]);
  assert.ok(straight.every(l => !l.stems && !l.labelAt));
  // step: square corners, sharing stems; orthogonal rounds them.
  const step = layout({linkStyle: "step"});
  const round = layout({linkStyle: "orthogonal"});
  for (const l of step.links.filter(l => l.points)) {
    assert.ok(square(l.points), JSON.stringify(l.points));
    assert.ok(l.stems && l.labelAt);
  }
  assert.ok(round.links.some(l => l.points && !square(l.points)));
  assert.ok(step.chart.ctx.networkStems.length > 0);
  // An unknown style is a spline.
  const odd = layout({linkStyle: "wavy"});
  const oddAb = odd.links.find(l => l.source.id === "a" && l.target.id === "b");
  assert.ok(oddAb.points.length > 10 && !oddAb.stems);
});

it("linkStyle: ignored by the force and circle layouts", () => {
  for (const kind of ["force", "circle"])
    for (const linkStyle of ["spline", "orthogonal", "straight"]) {
      const {links: laid} = layout({layout: kind, linkStyle});
      const ab = laid.find(l => l.source.id === "a" && l.target.id === "b");
      assert.ok(!ab.stems && !ab.labelAt, `${kind} ${linkStyle}`);
      if (kind === "force") assert.strictEqual(ab.points, undefined);
    }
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
