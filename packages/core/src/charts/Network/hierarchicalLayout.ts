/**
    Network's `layout: "hierarchical"`: the nodes in layers along the links'
    direction (see `layeredLayout`), the first layer at the side
    `layoutDirection` names, and each link a smooth curve from its source
    to its target that runs through the layers between them.
*/

import type {Point} from "../features/polyline.js";
import {
  LAYER_DIRECTIONS,
  layerCurvePoints,
  layeredLayout,
  orientLayerPoint,
} from "../features/layeredLayout.js";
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
    link's path, from its source's center to its target's, in the same
    space (fit to the chart along with the nodes).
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
    const curve = layerCurvePoints(bends.map(([x, layer]) => [x, layer * gap]));
    paths.set(
      l,
      curve.map(p => orientLayerPoint(p, direction)),
    );
  });
  return paths;
}
