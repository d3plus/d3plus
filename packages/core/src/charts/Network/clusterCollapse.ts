/**
    Network's `clusterCollapse`: each closed cluster (see `clusters.ts`)
    drawn as one node where its members sit, its links to the rest of the
    network rerouted to it, one per direction between two ends, with their
    `linkSize` values summed.
*/

import {merge} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";

import {
  buildLinkGraph,
  makeLinkDatum,
  publishLinkGraph,
  linkMeta,
  setLinkValue,
} from "../features/linkInteraction.js";
import type {LinkEnd} from "../features/linkInteraction.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {ClusterInfo, ClusterState} from "./clusters.js";
import {mergeClusterRows} from "./clusters.js";
import {graphLinkEnd, graphNodeId} from "./graph.js";
import type {GraphLink, GraphNode} from "./graph.js";

/** A cluster drawn as one node. */
export interface CollapsedCluster {
  cluster: ClusterInfo;
  /** The node it is drawn as. */
  node: GraphNode;
  /** Its drawn members, the largest first (or, unsized, the most linked). */
  members: GraphNode[];
}

/** The collapsed cluster each collapsed node's row stands for. */
const collapsedRows = new WeakMap<object, CollapsedCluster>();

/** The collapsed cluster a (possibly wrapped) row stands for, if any. */
export function collapsedCluster(d: unknown): CollapsedCluster | undefined {
  let row = d as DataPoint | undefined;
  while (row && !collapsedRows.has(row) && row.__d3plus__ && row.data)
    row = row.data as DataPoint;
  return row && typeof row === "object" ? collapsedRows.get(row) : undefined;
}

/**
    The open clusters, by their hub's id, each with the zoom scale at or
    below which zooming out closes it again (undefined when zooming
    doesn't).
*/
export function openClusters(
  viz: VizInstance,
): Map<string, number | undefined> {
  return ((viz.ctx.clusterOpen as Map<string, number | undefined>) ??=
    new Map());
}

/** Whether a chart draws its closed clusters as single nodes this draw. */
export function collapsesClusters(viz: VizInstance): boolean {
  const state = viz.ctx.clusterState as ClusterState | undefined;
  return (
    viz.schema.clusterCollapse === true &&
    !!state?.active &&
    (viz.schema.layout ?? "force") === "force" &&
    !viz._facetStep
  );
}

/**
    A collapsed node's radius: the area of its members together, at least
    the largest member's radius and at most the reach of the members from
    `center` (each member's own radius included).
    @param members The members' positions and radii.
    @param center Where the collapsed node sits.
*/
export function collapsedRadius(
  members: readonly {x?: number; y?: number; r?: number}[],
  center: [number, number],
): number {
  const radii = members.map(m => m.r ?? 0);
  const area = Math.sqrt(radii.reduce((s, r) => s + r * r, 0));
  const reach = Math.max(
    0,
    ...members.map(
      m =>
        Math.hypot((m.x ?? 0) - center[0], (m.y ?? 0) - center[1]) + (m.r ?? 0),
    ),
  );
  return Math.max(Math.max(0, ...radii), Math.min(area, reach));
}

/**
    Each node's number of links to other nodes, for ordering a collapsed
    cluster's members when the nodes aren't sized.
*/
function degrees(links: readonly GraphLink[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const l of links) {
    if (!l.source || !l.target || l.source === l.target) continue;
    for (const id of [l.source.id, l.target.id])
      out.set(id, (out.get(id) ?? 0) + 1);
  }
  return out;
}

/** The node a closed cluster is drawn as, at its members' mean position. */
function collapsedNode(
  viz: VizInstance,
  cluster: ClusterInfo,
  members: GraphNode[],
): GraphNode {
  const row = mergeClusterRows(
    viz,
    members.map(m => m.id),
    members.map(m => m.data),
  );
  const hub = members.find(m => m.id === cluster.hub) ?? members[0];
  const x = members.reduce((s, m) => s + (m.x ?? 0), 0) / members.length;
  const y = members.reduce((s, m) => s + (m.y ?? 0), 0) / members.length;
  const r = collapsedRadius(members, [x, y]);
  return {
    __d3plus__: true,
    data: row,
    node: row,
    i: hub.i,
    id: graphNodeId(viz, row, hub.i),
    fx: x,
    fy: y,
    x,
    y,
    r,
    width: r * 2,
    height: r * 2,
    shape: "Circle",
  };
}

/** A link end, named after its cluster when it is a collapsed node. */
const linkEnd = (n: GraphNode): LinkEnd => {
  const collapsed = collapsedRows.get(n.data);
  return collapsed
    ? {...graphLinkEnd(n), label: collapsed.cluster.name}
    : graphLinkEnd(n);
};

/**
    The links with each end in a closed cluster moved to its collapsed
    node: links inside one are left out, and the links running the same
    way between two ends become one, its row merged through `aggs` and its
    size their sizes summed.
*/
function rerouteLinks(
  viz: VizInstance,
  links: readonly GraphLink[],
  owner: ReadonlyMap<string, GraphNode>,
): GraphLink[] {
  const out: (GraphLink | GraphLink[])[] = [];
  const groups = new Map<string, GraphLink[]>();
  for (const l of links) {
    const s = l.source && (owner.get(l.source.id) ?? l.source);
    const t = l.target && (owner.get(l.target.id) ?? l.target);
    if (!l.datum || (s === l.source && t === l.target)) {
      out.push(l);
      continue;
    }
    if (s === t) continue;
    const key = `${s.id}\u0000${t.id}`;
    if (!groups.has(key)) {
      groups.set(key, []);
      out.push(groups.get(key)!);
    }
    groups.get(key)!.push(l);
  }
  const aggs = (viz.schema.aggs ?? {}) as Parameters<typeof merge>[1];
  return out.map(entry => {
    if (!Array.isArray(entry)) return entry;
    const first = entry[0];
    const source = owner.get(first.source.id) ?? first.source;
    const target = owner.get(first.target.id) ?? first.target;
    const raw = merge(
      entry.map(l => linkMeta(l.datum)!.raw),
      aggs,
    ) as DataPoint;
    const datum = makeLinkDatum(
      raw,
      linkEnd(source),
      linkEnd(target),
      linkMeta(first.datum)!.index,
    );
    // Each link's `linkSize` value (its drawn size may be a stroke width).
    const size = entry.reduce(
      (s, l) => s + (Number(linkMeta(l.datum)?.value ?? l.size) || 0),
      0,
    );
    setLinkValue(datum, size);
    return {source, target, size, datum};
  });
}

/**
    A cluster drawn as one node (see `collapsedNode`), its members ordered
    largest first (or, unsized, most linked first by `degree`), and known
    by its node's row from then on (see `collapsedCluster`).
*/
function collapseCluster(
  viz: VizInstance,
  cluster: ClusterInfo,
  members: GraphNode[],
  degree: ReadonlyMap<string, number>,
): CollapsedCluster {
  const node = collapsedNode(viz, cluster, members);
  const sized = typeof viz._size === "function";
  const rank = (m: GraphNode) => (sized ? m.r : (degree.get(m.id) ?? 0));
  const ordered = members
    .map((m, k) => ({m, k}))
    .sort((a, b) => rank(b.m) - rank(a.m) || a.k - b.k)
    .map(({m}) => m);
  const entry = {cluster, node, members: ordered};
  collapsedRows.set(node.data, entry);
  return entry;
}

/**
    An open cluster as the node it would close into, for its hull's
    tooltip: at its drawn members' mean position, its connections those of
    the drawn graph with it closed (rerouted as `collapseClusters` does,
    and known to its tooltip only). Kept until the chart is laid out again.
    Undefined when it has fewer than two drawn members.
    @param hub The id of the cluster's hub.
*/
export function openClusterNode(
  viz: VizInstance,
  hub: string,
): GraphNode | undefined {
  const state = viz.ctx.clusterState as ClusterState | undefined;
  const drawn = viz.ctx.networkCtx as
    {links: GraphLink[]; nodeGroups: [string, GraphNode[]][]} | undefined;
  const cluster = state?.clusters.find(c => c.hub === hub);
  if (!cluster || !drawn) return undefined;
  const cache = viz.ctx.openClusterNodes as
    {of: unknown; nodes: Map<string, GraphNode | undefined>} | undefined;
  if (cache?.of === drawn && cache.nodes.has(hub)) return cache.nodes.get(hub);
  const nodes = drawn.nodeGroups.flatMap(([, list]) => list);
  const own = new Set(cluster.ids);
  const members = nodes.filter(n => own.has(n.id));
  let node: GraphNode | undefined;
  if (members.length > 1) {
    node = collapseCluster(viz, cluster, members, degrees(drawn.links)).node;
    const owner = new Map(members.map(m => [m.id, node!]));
    const links = rerouteLinks(viz, drawn.links, owner);
    buildLinkGraph(
      viz,
      links.flatMap(l => (l.datum ? [l.datum] : [])),
      [...nodes.filter(n => !own.has(n.id)), node].map(linkEnd),
      [linkEnd(node)],
      false,
    );
  }
  const nodesByHub =
    cache?.of === drawn
      ? cache.nodes
      : new Map<string, GraphNode | undefined>();
  nodesByHub.set(hub, node);
  viz.ctx.openClusterNodes = {of: drawn, nodes: nodesByHub};
  return node;
}

/**
    The nodes and links drawn while clusters collapse (see
    `collapsesClusters`): each closed cluster of two or more drawn members
    becomes one node (see `collapsedNode`, `collapsedRadius`), drawn in
    its first member's turn, its links rerouted (see `rerouteLinks`). Publishes the
    drawn graph for tooltips and hover, and the collapsed clusters on
    `viz.ctx.collapsedClusters`. Undefined when nothing collapses.
*/
export function collapseClusters(
  viz: VizInstance,
  nodes: GraphNode[],
  links: GraphLink[],
): {nodes: GraphNode[]; links: GraphLink[]} | undefined {
  viz.ctx.collapsedClusters = [];
  if (!collapsesClusters(viz)) return undefined;
  const state = viz.ctx.clusterState as ClusterState;
  const open = openClusters(viz);
  const byId = new Map(nodes.map(n => [n.id, n]));
  const degree = degrees(links);
  const owner = new Map<string, GraphNode>();
  const collapsed: CollapsedCluster[] = [];
  for (const cluster of state.clusters) {
    if (open.has(cluster.hub)) continue;
    const members = cluster.ids.flatMap(id => byId.get(id) ?? []);
    if (members.length < 2) continue;
    const entry = collapseCluster(viz, cluster, members, degree);
    collapsed.push(entry);
    for (const m of members) owner.set(m.id, entry.node);
  }
  if (!collapsed.length) return undefined;
  viz.ctx.collapsedClusters = collapsed;
  const placed = new Set<GraphNode>();
  const shown = nodes.flatMap(n => {
    const node = owner.get(n.id);
    if (!node) return [n];
    if (placed.has(node)) return [];
    placed.add(node);
    return [node];
  });
  const drawn = rerouteLinks(viz, links, owner);
  publishDrawnGraph(viz, shown, drawn);
  return {nodes: shown, links: drawn};
}

/**
    Points the chart's node and link lookups, and its link graph, at the
    drawn nodes and links.
*/
function publishDrawnGraph(
  viz: VizInstance,
  nodes: GraphNode[],
  links: GraphLink[],
): void {
  viz.ctx.nodeLookup = Object.fromEntries(nodes.map(n => [n.id, n]));
  const neighbors: Record<string, GraphNode[]> = {};
  for (const l of links) {
    if (!l.source || !l.target || l.source === l.target) continue;
    (neighbors[l.source.id] ??= []).push(l.target);
    (neighbors[l.target.id] ??= []).push(l.source);
  }
  viz.ctx.linkLookup = neighbors;
  publishLinkGraph(
    viz,
    links.flatMap(l => (l.datum ? [l.datum] : [])),
    nodes.map(linkEnd),
  );
}
