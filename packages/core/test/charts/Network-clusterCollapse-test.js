import assert from "node:assert";
import {it, vi} from "vitest";

import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../index.ts";
import {
  applyNetworkLayout,
  buildLinkGraph,
  linkNodeOf,
  nodeConnectionRows,
  openClusterNode,
  clickableClusterNames,
  hullClick,
  hullCluster,
  hullHighlight,
  hullHover,
  hullPath,
  openClusterHulls,
  closeClusters,
  closeOnZoom,
  COLLAPSE_MEMBER_LIMIT,
  COLLAPSE_ZOOM,
  collapseClusters,
  collapsedAriaLabel,
  collapsedCluster,
  collapsedHover,
  collapsedRadius,
  collapsedTooltipConfig,
  collapsedTooltipRows,
  collapsesClusters,
  collapseThreshold,
  dropChartEntries,
  isChartEntry,
  legendCollapsed,
  linkMeta,
  mergeClusterRows,
  openCluster,
  openClusters,
  runStages,
} from "../../internal.ts";

useJsdom();

/**
    Network's `clusterCollapse`: each cluster drawn as one node, its links
    rerouted and summed, opened by a click and closed by Back or by zooming
    back out.
*/

// Two groups of four (each fully linked) joined by two bridges, and a node
// with no links.
const groups = [
  ["a", "b", "c", "g"],
  ["d", "e", "f", "h"],
];
const links = [
  ...groups.flatMap(ids =>
    ids.flatMap((s, i) =>
      ids.slice(i + 1).map(t => ({source: s, target: t, w: 4})),
    ),
  ),
  {source: "c", target: "d", w: 2},
  {source: "b", target: "e", w: 3},
];
const nodes = [...groups.flat(), "lonely"].map((id, i) => ({
  id,
  name: id.toUpperCase(),
  value: i + 1,
}));

/** A Network laid out with `clusterCollapse`, and what it drew. */
function layout(config = {}, prepare = () => {}) {
  const chart = new Network().config({
    nodes,
    links,
    label: d => d.name,
    linkSize: d => d.w,
    clusterCollapse: true,
    height: 400,
    width: 600,
    ...config,
  });
  chart._preDraw();
  prepare(chart);
  chart._margin = {top: 0, right: 0, bottom: 0, left: 0};
  chart._padding = {top: 0, right: 0, bottom: 0, left: 0};
  const drawn = runStages({viz: chart}, [applyNetworkLayout]).shapeData;
  return {chart, drawn, links: chart.ctx.networkCtx.links};
}

/** The collapsed node standing for the cluster holding `id`. */
const holding = (drawn, id) =>
  drawn.find(n => collapsedCluster(n.data)?.cluster.ids.includes(id));

it("collapsedRadius: the members' area, at least the largest, at most their reach", () => {
  const members = [
    {x: 0, y: 0, r: 3},
    {x: 10, y: 0, r: 4},
  ];
  assert.strictEqual(collapsedRadius(members, [5, 0]), 5);
  // Members close together: no wider than they reach.
  const tight = [
    {x: 0, y: 0, r: 3},
    {x: 0.5, y: 0, r: 3},
  ];
  assert.strictEqual(collapsedRadius(tight, [0.25, 0]), 3.25);
  // Never smaller than the largest member.
  assert.strictEqual(collapsedRadius([{x: 0, y: 0, r: 6}], [0, 0]), 6);
  assert.strictEqual(collapsedRadius([], [0, 0]), 0);
});

it("mergeClusterRows: member ids kept as a list, other values merged", () => {
  const viz = new Network();
  const row = mergeClusterRows(
    viz,
    ["1", "2"],
    [
      {id: 1, value: 2, kind: "x"},
      {id: 2, value: 5, kind: "x"},
    ],
  );
  assert.deepStrictEqual(row, {id: [1, 2], value: 7, kind: "x"});
});

it("collapsesClusters: only when asked, with force layout and active clusters", () => {
  assert.strictEqual(new Network().clusterCollapse(), false);
  assert.strictEqual(layout().chart.ctx.collapsedClusters.length, 2);
  assert.strictEqual(collapsesClusters(layout().chart), true);
  assert.strictEqual(
    collapsesClusters(layout({clusterCollapse: false}).chart),
    false,
  );
  assert.strictEqual(
    collapsesClusters(layout({layout: "circle"}).chart),
    false,
  );
  assert.strictEqual(
    collapsesClusters(layout({layout: "hierarchical"}).chart),
    false,
  );
  assert.strictEqual(collapsesClusters(layout({cluster: false}).chart), false);
  assert.strictEqual(
    collapseClusters(layout({clusterCollapse: false}).chart, [], []),
    undefined,
  );
});

it("collapseClusters: one node per cluster, links rerouted and summed", () => {
  const {chart, drawn, links: shown} = layout();
  assert.deepStrictEqual(drawn.map(n => n.id).sort(), [
    "a,b,c,g",
    "d,e,f,h",
    "lonely",
  ]);
  const left = holding(drawn, "a");
  const right = holding(drawn, "d");
  const {cluster, members} = collapsedCluster(left.data);
  assert.deepStrictEqual([...cluster.ids].sort(), ["a", "b", "c", "g"]);
  // Unsized, the most linked members come first.
  assert.deepStrictEqual(
    members
      .slice(0, 2)
      .map(m => m.id)
      .sort(),
    ["b", "c"],
  );
  assert.ok(left.r >= Math.max(...members.map(m => m.r)));
  assert.strictEqual(left.shape, "Circle");
  // The two bridges become one link, their sizes summed; links inside a
  // cluster are left out.
  assert.strictEqual(shown.length, 1);
  const [bridge] = shown;
  assert.strictEqual(bridge.source, left);
  assert.strictEqual(bridge.target, right);
  assert.strictEqual(linkMeta(bridge.datum).source.label, cluster.name);
  assert.strictEqual(linkMeta(bridge.datum).raw.w, 5);
  // The drawn graph is what hover and tooltips read.
  assert.deepStrictEqual(Object.keys(chart.ctx.nodeLookup).sort(), [
    "a,b,c,g",
    "d,e,f,h",
    "lonely",
  ]);
  assert.deepStrictEqual(
    chart.ctx.linkLookup[left.id].map(n => n.id),
    [right.id],
  );
});

it("collapseClusters: an open cluster draws its members, linked to the closed one", () => {
  const {drawn, links: shown} = layout({}, chart => {
    const hub = chart.ctx.clusterState.clusters.find(c =>
      c.ids.includes("a"),
    ).hub;
    openClusters(chart).set(hub, 1);
  });
  const ids = drawn.map(n => n.id).sort();
  assert.deepStrictEqual(ids, ["a", "b", "c", "d,e,f,h", "g", "lonely"]);
  const right = holding(drawn, "d");
  const bridges = shown.filter(l => l.target === right);
  assert.deepStrictEqual(bridges.map(l => l.source.id).sort(), ["b", "c"]);
  // The links inside the open cluster are drawn as they are.
  assert.strictEqual(shown.length, 6 + 2);
});

it("collapseThreshold: a share of the opening zoom, at least 1, or none", () => {
  const chart = new Network();
  assert.strictEqual(collapseThreshold(chart, 4), 4 * COLLAPSE_ZOOM);
  assert.strictEqual(collapseThreshold(chart, 1.5), 1);
  chart.clusterConfig({collapseZoom: 0.25});
  assert.strictEqual(collapseThreshold(chart, 8), 2);
  chart.clusterConfig({collapseZoom: 4});
  assert.strictEqual(collapseThreshold(chart, 8), 8 * COLLAPSE_ZOOM);
  chart.clusterConfig({collapseZoom: false});
  assert.strictEqual(collapseThreshold(chart, 8), undefined);
});

it("collapsedTooltipRows: node count, the top members, how many more, their size", () => {
  const {chart, drawn} = layout({size: "value"});
  const left = holding(drawn, "a");
  const rows = collapsedTooltipRows(chart, left.data);
  assert.deepStrictEqual(rows[0], ["Nodes", "4"]);
  // Sized, the largest members come first, each with its size.
  assert.match(rows[1][0], /G/);
  assert.strictEqual(rows[1][1], "4");
  assert.strictEqual(rows.length, 1 + COLLAPSE_MEMBER_LIMIT + 2);
  assert.match(rows[4][0], /\+1 more/);
  assert.deepStrictEqual(rows[5], ["value", "10"]);
  assert.deepStrictEqual(collapsedTooltipRows(chart, {id: "a"}), []);
  // Unsized: names only, and no total.
  const plain = layout();
  const unsized = collapsedTooltipRows(
    plain.chart,
    holding(plain.drawn, "a").data,
  );
  assert.strictEqual(unsized.length, 1 + COLLAPSE_MEMBER_LIMIT + 1);
  assert.strictEqual(unsized[1][1], "");
});

it("collapsedTooltipConfig: a collapsed node's rows before the rest", () => {
  const {chart, drawn} = layout();
  const config = collapsedTooltipConfig({tbody: () => [["x", "1"]]}, chart);
  const rows = config.tbody(holding(drawn, "a").data, 0);
  assert.deepStrictEqual(rows[0], ["Nodes", "4"]);
  assert.deepStrictEqual(rows.at(-1), ["x", "1"]);
  assert.deepStrictEqual(config.tbody({id: "lonely"}, 0), [["x", "1"]]);
});

it("collapsedAriaLabel: the cluster's name and how many nodes it holds", () => {
  const {chart, drawn} = layout();
  const left = holding(drawn, "a");
  const {name} = collapsedCluster(left.data).cluster;
  assert.strictEqual(collapsedAriaLabel(chart, left.data), `${name}, 4 nodes.`);
  assert.strictEqual(collapsedAriaLabel(chart, {id: "a"}), undefined);
  chart.locale("es-ES");
  assert.strictEqual(collapsedAriaLabel(chart, left.data), `${name}, 4 nodos.`);
});

it("legendCollapsed: a cluster's legend entry finds its collapsed node", () => {
  const {chart, drawn} = layout();
  const left = holding(drawn, "a");
  const entry = legendCollapsed(chart, left.data, left.i);
  assert.strictEqual(entry.node, left);
  assert.strictEqual(legendCollapsed(chart, {id: "lonely"}, 8), undefined);
});

it("collapsedHover: the pointer and 'Click to Expand' over a collapsed node", () => {
  const {chart, drawn} = layout();
  const footers = [];
  const tooltip = {
    data: () => [],
    footer: f => (footers.push(f), tooltip),
    render: () => tooltip,
  };
  chart._tooltipClass = tooltip;
  collapsedHover(chart, {id: "lonely"}, 8);
  assert.deepStrictEqual(footers, []);
  collapsedHover(chart, holding(drawn, "a").data, 0);
  assert.deepStrictEqual(footers, ["Click to Expand"]);
});

it("openCluster and closeClusters: open on click, a Back step closes it", () => {
  const {chart, drawn} = layout();
  const renders = [];
  chart.render = callback => (renders.push(callback), chart);
  assert.strictEqual(openCluster(chart, {id: "lonely"}), false);
  const left = holding(drawn, "a");
  const {hub} = collapsedCluster(left.data).cluster;
  assert.strictEqual(openCluster(chart, left.data), true);
  assert.ok(openClusters(chart).has(hub));
  assert.strictEqual(renders.length, 1);
  // Members grow out of the node they were drawn as.
  assert.ok(chart._pendingEnterOrigin.fw > 0);
  const [entry] = chart._history;
  assert.ok(isChartEntry(entry));
  assert.strictEqual(entry.key, `cluster:${hub}`);
  entry.undo();
  assert.ok(!openClusters(chart).has(hub));
  assert.deepStrictEqual(chart._history, []);
  assert.strictEqual(renders.length, 2);
  // Closing what isn't open does nothing.
  closeClusters(chart, [hub]);
  assert.strictEqual(renders.length, 2);
});

it("closeOnZoom: zooming out to a cluster's threshold closes it", () => {
  vi.useFakeTimers();
  try {
    const {chart} = layout();
    const closed = [];
    chart.render = () => (closed.push([...openClusters(chart).keys()]), chart);
    openClusters(chart).set("a", 2).set("d", undefined);
    // Zooming in, or out but not that far, leaves it open.
    assert.strictEqual(closeOnZoom(chart, 4), false);
    closeOnZoom(chart, 3);
    vi.runAllTimers();
    assert.deepStrictEqual(closed, []);
    closeOnZoom(chart, 2);
    vi.runAllTimers();
    // A cluster without a threshold stays open.
    assert.deepStrictEqual(closed, [["d"]]);
  } finally {
    vi.useRealTimers();
  }
});

it("isChartEntry and dropChartEntries: a chart's own Back steps", () => {
  const chart = new Network();
  const step = {kind: "chart", key: "cluster:a", undo: () => {}};
  chart._history = [{kind: "legend", hidden: [], solo: []}, step];
  assert.strictEqual(isChartEntry(step), true);
  assert.strictEqual(isChartEntry(chart._history[0]), false);
  dropChartEntries(chart, "cluster:b");
  assert.strictEqual(chart._history.length, 2);
  dropChartEntries(chart, "cluster:a");
  assert.deepStrictEqual(chart._history, [
    {kind: "legend", hidden: [], solo: []},
  ]);
});

/** A Network with the cluster holding "a" open, laid out, and its hub. */
function opened() {
  let hub;
  const result = layout({}, chart => {
    hub = chart.ctx.clusterState.clusters.find(c => c.ids.includes("a")).hub;
    openClusters(chart).set(hub, 1);
  });
  return {...result, hub};
}

it("hullPath: a closed outline around circles, past their edges", () => {
  const d = hullPath(
    [
      {x: 0, y: 0, r: 5},
      {x: 40, y: 0, r: 5},
    ],
    10,
  );
  assert.match(d, /^M.*Z$/);
  const xs = d
    .match(/-?\d+(\.\d+)?/g)
    .map(Number)
    .filter((_, k) => k % 2 === 0);
  assert.ok(Math.min(...xs) <= -14 && Math.max(...xs) >= 54);
  assert.strictEqual(hullPath([], 10), undefined);
});

it("openClusterHulls: a hull under each open cluster, reporting its cluster", () => {
  const {chart, drawn, hub} = opened();
  const hulls = openClusterHulls(chart, drawn);
  assert.strictEqual(hulls.length, 1);
  const [hull] = hulls;
  assert.match(hull.key, /^network-cluster-hull-\d+$/);
  assert.strictEqual(hull.interactionGroup, "cluster");
  assert.strictEqual(hullCluster(hull.datum), hub);
  const {name} = chart.ctx.clusterState.clusters.find(c => c.hub === hub);
  assert.strictEqual(hull.aria.label, `Collapse ${name}`);
  assert.strictEqual(hull.paint.fill, hull.paint.stroke, "its cluster's color");
  // The same row across draws.
  assert.strictEqual(openClusterHulls(chart, drawn)[0].datum, hull.datum);
  // None while nothing is open, or clusters don't collapse.
  assert.deepStrictEqual(openClusterHulls(layout().chart, drawn), []);
  assert.strictEqual(hullCluster({cluster: name}), undefined);
});

it("clickableClusterNames: an open cluster's name reports its hull row", () => {
  const {chart, hub} = opened();
  const state = chart.ctx.clusterState;
  const open = state.clusters.find(c => c.hub === hub);
  const closed = state.clusters.find(c => c.hub !== hub);
  const text = index => ({
    type: "text",
    key: `network-cluster-label-${index}_0`,
    interactive: false,
    lines: [],
  });
  const scene = [
    {type: "group", key: "g", children: [text(open.index)]},
    text(closed.index),
  ];
  const [group, other] = clickableClusterNames(chart, scene);
  const name = group.children[0];
  assert.strictEqual(name.interactive, true);
  assert.strictEqual(hullCluster(name.datum), hub);
  assert.strictEqual(other.interactive, false);
  assert.strictEqual(clickableClusterNames(layout().chart, scene), scene);
});

it("hullHover and hullClick: the pointer over a hull, and a click closes it", () => {
  const {chart, drawn, hub} = opened();
  const [hull] = openClusterHulls(chart, drawn);
  let cleared = 0;
  const shown = [];
  const footers = [];
  const tooltip = {
    data: () => [],
    footer: f => (footers.push(f), tooltip),
    render: () => tooltip,
  };
  chart._tooltipClass = tooltip;
  const show = (row, i) => shown.push([row, i]);
  assert.strictEqual(
    hullHover(chart, {id: "a"}, () => cleared++, show),
    false,
  );
  assert.strictEqual(
    hullHover(chart, hull.datum, () => cleared++, show),
    true,
  );
  assert.strictEqual(cleared, 1);
  const highlights = [];
  hullHover(chart, hull.datum, h => highlights.push(h), show);
  assert.strictEqual(typeof highlights[0], "function", "the cluster lit");
  shown.length = 0;
  footers.length = 0;
  hullHover(chart, hull.datum, () => cleared++, show);
  // The tooltip of the node it closes into, with "Click to Collapse".
  assert.strictEqual(shown.length, 1);
  assert.strictEqual(collapsedCluster(shown[0][0]).cluster.hub, hub);
  assert.deepStrictEqual(footers, ["Click to Collapse"]);
  chart.render = () => chart;
  chart._history = [{kind: "chart", key: `cluster:${hub}`, undo: () => {}}];
  assert.strictEqual(hullClick(chart, {id: "a"}), false);
  let released = 0;
  assert.strictEqual(
    hullClick(chart, hull.datum, () => released++),
    true,
  );
  assert.strictEqual(released, 1, "its highlight let go first");
  assert.ok(!openClusters(chart).has(hub));
  assert.deepStrictEqual(chart._history, []);
  // Its members shrink back into the node it closes into.
  assert.strictEqual(typeof chart._pendingExitInto, "function");
});

it("openClusterNode: an open cluster as the node it closes into, with its connections", () => {
  const {chart, hub} = opened();
  const node = openClusterNode(chart, hub);
  const {cluster, members} = collapsedCluster(node.data);
  assert.strictEqual(cluster.hub, hub);
  assert.deepStrictEqual(members.map(m => m.id).sort(), ["a", "b", "c", "g"]);
  // Kept until the chart is laid out again.
  assert.strictEqual(openClusterNode(chart, hub), node);
  // Its tooltip counts its one link, to the other cluster.
  const rows = nodeConnectionRows(chart, node.data);
  assert.deepStrictEqual(rows[0], ["Degree", "1"]);
  // The chart's own nodes still read the drawn graph.
  assert.strictEqual(linkNodeOf(chart, chart.ctx.nodeLookup.a.data).id, "a");
  assert.strictEqual(
    linkNodeOf(chart, chart.ctx.nodeLookup.a.data).graph,
    chart.ctx.linkGraph,
  );
  assert.strictEqual(openClusterNode(chart, "nope"), undefined);
});

it("buildLinkGraph: claims only the nodes it is told to, and the links when asked", () => {
  const chart = new Network();
  const a = {id: "a", label: "a", data: {id: "a"}};
  const b = {id: "b", label: "b", data: {id: "b"}};
  const drawn = buildLinkGraph(chart, [], [a, b]);
  const aside = buildLinkGraph(chart, [], [a, b], [b], false);
  assert.strictEqual(linkNodeOf(chart, a.data).graph, drawn);
  assert.strictEqual(linkNodeOf(chart, b.data).graph, aside);
  assert.notStrictEqual(chart.ctx.linkGraph, aside);
});

it("hullHighlight: the cluster's members, the links between them, its hull", () => {
  const {chart, drawn, hub} = opened();
  const node = openClusterNode(chart, hub);
  const lit = hullHighlight(chart, hub, node.data, node.i);
  const [hull] = openClusterHulls(chart, drawn);
  const row = id => chart.ctx.nodeLookup[id].data;
  assert.strictEqual(lit(row("a"), 0), true);
  assert.strictEqual(lit(row("lonely"), 0), false);
  assert.strictEqual(lit(hull.datum, 0), true);
  const links = chart.ctx.networkCtx.links;
  const inside = links.find(l => l.source.id === "a" && l.target.id === "b");
  const bridge = links.find(l => l.target.id === "d,e,f,h");
  assert.strictEqual(lit(inside.datum, 0), true);
  assert.strictEqual(lit(bridge.datum, 0), false);
  // Another cluster's hull row isn't lit.
  assert.strictEqual(lit({cluster: "x"}, 0), false);
});
