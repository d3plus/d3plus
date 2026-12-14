/**
    Network's `layout: "hierarchical"`: the nodes in layers along the links'
    direction (see `layeredLayout`), the first layer at the side
    `layoutDirection` names, and each link routed like a flowchart's (see
    `routeLayeredEdges`): straight out of its source, across in the gaps
    between layers, and straight into its target.
*/

import type {Point} from "../features/polyline.js";
import {
  LAYER_DIRECTIONS,
  layeredLayout,
  orientLayerPoint,
} from "../features/layeredLayout.js";
import {routeLayeredEdges} from "../features/orthogonalRoutes.js";
import {makeStemDatum, sharedStretches, trimPieces} from "./stemHover.js";
import type {HalfBox, NetworkStem} from "./stemHover.js";
import type {LayerDirection, LayeredLayout} from "../features/layeredLayout.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {GraphLink, GraphNode} from "./graph.js";

/** The share of the room between neighboring nodes a node's radius may take. */
export const HIERARCHICAL_NODE_SHARE = 0.3;

/** The most a layer gap may stretch, in node spacings, to fill the chart. */
export const HIERARCHICAL_GAP_MAX = 6;

/** A `layoutDirection` value, or `"down"` for anything else. */
export function layoutDirectionOf(value: unknown): LayerDirection {
  return LAYER_DIRECTIONS.includes(value as LayerDirection)
    ? (value as LayerDirection)
    : "down";
}

/**
    The room between layers, in node spacings, that gives the layout the
    chart's shape: at least 1 and at most `HIERARCHICAL_GAP_MAX`.
    @param across The layout's extent across its layers.
    @param depth The number of layers.
    @param direction The layers' direction.
    @param width The chart's width.
    @param height The chart's height.
*/
export function hierarchicalLayerGap(
  across: number,
  depth: number,
  direction: LayerDirection,
  width: number,
  height: number,
): number {
  if (depth < 2 || !(width > 0) || !(height > 0)) return 1;
  const vertical = direction === "down" || direction === "up";
  const ratio = vertical ? height / width : width / height;
  const gap = (Math.max(across, 1) * ratio) / (depth - 1);
  return Math.min(HIERARCHICAL_GAP_MAX, Math.max(1, gap));
}

/**
    The layered layout of the nodes and the links between two distinct
    nodes. It depends only on the node ids and those links, so it is
    cached on `v.ctx` and reused by the size legend's estimate and the
    layout that follows it.
*/
function cachedLayout(
  v: VizInstance,
  nodes: readonly GraphNode[],
  links: readonly GraphLink[],
): LayeredLayout {
  const ids = nodes.map(n => n.id);
  const edges = links.map(l =>
    l.source && l.target
      ? {source: l.source.id, target: l.target.id}
      : {source: "", target: ""},
  );
  const key = `${ids.join("\u0000")}|${edges
    .map(e => `${e.source}>${e.target}`)
    .join("\u0000")}`;
  const cache = v.ctx.networkLayeredCache as
    {key: string; layout: LayeredLayout} | undefined;
  if (cache?.key === key) return cache.layout;
  const layout = layeredLayout(ids, edges);
  v.ctx.networkLayeredCache = {key, layout};
  return layout;
}

/**
    Gives every node an `fx`/`fy` in layout space, and returns each laid-out
    link's bends in the same space (fit to the chart along with the nodes):
    its source's center, a point in each layer it passes, and its target's
    center.
    @param v The Network.
    @param nodes The nodes.
    @param links The links.
    @param width The chart area's width.
    @param height The chart area's height.
*/
export function layoutHierarchicalNetwork(
  v: VizInstance,
  nodes: GraphNode[],
  links: GraphLink[],
  width: number,
  height: number,
): Map<GraphLink, Point[]> {
  const layout = cachedLayout(v, nodes, links);
  const direction = layoutDirectionOf(v.schema.layoutDirection);
  const gap = hierarchicalLayerGap(
    layout.width,
    layout.depth,
    direction,
    width,
    height,
  );
  for (const n of nodes) {
    const at = layout.nodes.get(n.id);
    if (!at) continue;
    [n.fx, n.fy] = orientLayerPoint(at, direction, gap);
  }
  const paths = new Map<GraphLink, Point[]>();
  links.forEach((l, k) => {
    const bends = layout.edges[k];
    if (!bends || !l.datum) return;
    paths.set(
      l,
      bends.map(p => orientLayerPoint(p, direction, gap)),
    );
  });
  return paths;
}

/** A node's box (see `trimPieces`). */
function nodeBox(n: GraphNode): HalfBox {
  const rect = n.shape === "Rect";
  return {
    x: n.x ?? 0,
    y: n.y ?? 0,
    dx: rect ? (n.width ?? n.r * 2) / 2 : n.r,
    dy: rect ? (n.height ?? n.r * 2) / 2 : n.r,
  };
}

/** How far a node reaches from its center along `axis`'s other axis. */
function nodeReach(n: GraphNode, axis: "x" | "y"): number {
  if (n.shape === "Rect")
    return ((axis === "x" ? n.height : n.width) ?? n.r * 2) / 2;
  return n.r;
}

/**
    Routes the drawn links among `bends` (see `routeLayeredEdges`), from
    their nodes' centers where they are drawn, and gives each its `points`,
    its label's place (`labelAt`), and the stems it shares (`stems`). The
    stretches several links share are kept on `v.ctx.networkStems`.
    @param v The Network.
    @param bends Each laid-out link's bends, in pixels.
    @param drawn The links drawn.
*/
export function routeHierarchicalLinks(
  v: VizInstance,
  bends: ReadonlyMap<GraphLink, Point[]>,
  drawn: readonly GraphLink[],
): void {
  const direction = layoutDirectionOf(v.schema.layoutDirection);
  const axis = direction === "down" || direction === "up" ? "x" : "y";
  const shown = new Set(drawn);
  const links = [...bends].filter(([l]) => shown.has(l));
  const routes = routeLayeredEdges(
    links.map(([l, points]) => ({
      points: [
        [l.source.x ?? 0, l.source.y ?? 0],
        ...points.slice(1, -1),
        [l.target.x ?? 0, l.target.y ?? 0],
      ],
      source: l.source.id,
      target: l.target.id,
      sourceReach: nodeReach(l.source, axis),
      targetReach: nodeReach(l.target, axis),
    })),
    axis,
  );
  links.forEach(([l], k) => {
    l.points = routes[k].points;
    l.labelAt = routes[k].label ?? undefined;
    l.stems = routes[k].stems;
  });
  v.ctx.networkStems = sharedStretches(routes.map(r => r.points)).map(
    ({edges, pieces}): NetworkStem => {
      const shared = edges.map(k => links[k][0]);
      const ends = new Set(shared.flatMap(l => [l.source, l.target]));
      return {
        datum: makeStemDatum(shared.flatMap(l => l.datum ?? [])),
        pieces: trimPieces(pieces, [...ends].map(nodeBox)),
        links: shared,
      };
    },
  );
}
