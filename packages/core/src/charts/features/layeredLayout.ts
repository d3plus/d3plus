/**
    A layered (Sugiyama-style) layout of a directed graph: cycles broken
    (see `breakCycles`), layers by longest path (see `assignLayers`), long
    edges split by virtual nodes (see `splitLongEdges`), the layers ordered
    to cross fewer edges (see `orderLayers`), and each node placed across
    its layer (see `layerCoordinates`). Each connected part of the graph is
    laid out on its own, the parts side by side.
*/

import {assignLayers, breakCycles, splitLongEdges} from "./layeredGraph.js";
import type {LayeredEdge} from "./layeredGraph.js";
import {layerCoordinates} from "./layeredCoords.js";
import {orderLayers} from "./layeredOrder.js";

/** A point in layer space: `[across, layer]`. */
export type LayerPoint = [number, number];

/** Which way the layers run: the first layer at the top, bottom, left, or right. */
export type LayerDirection = "down" | "up" | "right" | "left";

/** The directions `layoutDirection` takes. */
export const LAYER_DIRECTIONS: readonly LayerDirection[] = [
  "down",
  "up",
  "right",
  "left",
];

/** A laid-out layered graph, in layer space (see `LayerPoint`). */
export interface LayeredLayout {
  /** Each node's position. */
  nodes: Map<string, LayerPoint>;
  /**
      Each edge's bends, from its source to its target, through its virtual
      nodes; null for an edge from a node to itself or to an unknown node,
      or one whose ends share a layer.
  */
  edges: (LayerPoint[] | null)[];
  /** Which edges were turned around to break a cycle. */
  reversed: boolean[];
  /** The layout's extent across the layers. */
  width: number;
  /** The number of layers. */
  depth: number;
}

/** The room between two parts of the graph laid side by side. */
const PART_GAP = 1.5;

/**
    The graph's weakly connected parts, each a list of node ids in `ids`
    order, ordered by their first node.
    @param ids The node ids.
    @param edges The edges.
*/
export function weakComponents(
  ids: readonly string[],
  edges: readonly LayeredEdge[],
): string[][] {
  const root = new Map(ids.map(id => [id, id]));
  const find = (id: string): string => {
    let r = id;
    while (root.get(r) !== r) r = root.get(r)!;
    root.set(id, r);
    return r;
  };
  for (const e of edges) {
    if (!root.has(e.source) || !root.has(e.target)) continue;
    const a = find(e.source);
    const b = find(e.target);
    if (a !== b) root.set(b, a);
  }
  const parts = new Map<string, string[]>();
  for (const id of ids) {
    const r = find(id);
    if (!parts.has(r)) parts.set(r, []);
    parts.get(r)!.push(id);
  }
  return [...parts.values()];
}

/** One connected part laid out at its own origin, and its width. */
function layoutPart(
  ids: string[],
  edges: readonly LayeredEdge[],
  fixed?: ReadonlyMap<string, number>,
) {
  const reversed = fixed ? edges.map(() => false) : breakCycles(ids, edges);
  const acyclic = edges.map((e, k) =>
    reversed[k] ? {source: e.target, target: e.source} : e,
  );
  const layerOf = fixed ?? assignLayers(ids, acyclic);
  const graph = splitLongEdges(ids, layerOf, acyclic);
  const layers = orderLayers(graph.layers, graph.segments);
  const x = layerCoordinates(layers, graph.segments, graph.virtual);
  const at = (id: string): LayerPoint => [x.get(id)!, layerOf.get(id) ?? 0];
  const layerAt = new Map<string, number>();
  layers.forEach((l, k) => l.forEach(id => layerAt.set(id, k)));
  return {
    x,
    width: Math.max(0, ...x.values()),
    layerOf,
    reversed,
    chains: graph.chains.map(chain =>
      chain
        ? chain.map(id => [x.get(id)!, layerAt.get(id)!] as LayerPoint)
        : null,
    ),
    at,
  };
}

/**
    Lays a directed graph out in layers (see the module's notes). Without
    `layers`, nodes with no edges sit in rows after the last layer, as wide
    as the rest of the graph. With `layers`, every node keeps its given
    layer and no edge is reversed: an edge whose source sits below its
    target runs up from it.
    @param ids The node ids.
    @param edges The edges, `source` to `target`.
    @param layers Each node's layer, when the layers are set.
*/
export function layeredLayout(
  ids: readonly string[],
  edges: readonly LayeredEdge[],
  layers?: ReadonlyMap<string, number>,
): LayeredLayout {
  const linked = new Set(
    edges.flatMap(e => (e.source !== e.target ? [e.source, e.target] : [])),
  );
  const lone = layers ? [] : ids.filter(id => !linked.has(id));
  const parts = weakComponents(
    ids.filter(id => layers || linked.has(id)),
    edges,
  );
  const nodes = new Map<string, LayerPoint>();
  const out: (LayerPoint[] | null)[] = edges.map(() => null);
  const reversed = edges.map(() => false);
  let left = 0;
  let depth = 0;
  for (const part of parts) {
    const own = new Set(part);
    const index = edges.flatMap((e, k) => (own.has(e.source) ? [k] : []));
    const laid = layoutPart(
      part,
      index.map(k => edges[k]),
      layers,
    );
    for (const id of part) {
      const [x, layer] = laid.at(id);
      nodes.set(id, [x + left, layer]);
      depth = Math.max(depth, layer + 1);
    }
    index.forEach((k, j) => {
      reversed[k] = laid.reversed[j];
      const chain = laid.chains[j];
      if (!chain) return;
      const shifted = chain.map(([x, l]) => [x + left, l] as LayerPoint);
      const e = edges[k];
      const fromSource = shifted[0][1] === nodes.get(e.source)![1];
      out[k] = fromSource ? shifted : shifted.reverse();
    });
    left += laid.width + PART_GAP;
  }
  const width = Math.max(0, left - PART_GAP);
  placeLoneNodes(lone, nodes, width, depth);
  return {
    nodes,
    edges: out,
    reversed,
    width: Math.max(width, ...[...nodes.values()].map(p => p[0])),
    depth: Math.max(depth, ...[...nodes.values()].map(p => p[1] + 1)),
  };
}

/** Places nodes with no edges in rows after the last layer, centered under the rest. */
function placeLoneNodes(
  lone: readonly string[],
  nodes: Map<string, LayerPoint>,
  width: number,
  depth: number,
): void {
  if (!lone.length) return;
  const columns = Math.max(
    Math.ceil(Math.sqrt(lone.length)),
    Math.floor(width) + 1,
  );
  lone.forEach((id, k) => {
    const row = Math.floor(k / columns);
    const inRow = Math.min(columns, lone.length - row * columns);
    nodes.set(id, [width / 2 + ((k % columns) - (inRow - 1) / 2), depth + row]);
  });
}

/**
    A layer-space point in chart space: across the layers on x (`"down"`,
    `"up"`) or y (`"right"`, `"left"`), and each layer `gap` further from
    the first in the layers' direction.
*/
export function orientLayerPoint(
  [across, layer]: LayerPoint,
  direction: LayerDirection,
  gap = 1,
): [number, number] {
  const along = layer * gap;
  if (direction === "up") return [across, -along];
  if (direction === "right") return [along, across];
  if (direction === "left") return [-along, across];
  return [across, along];
}

/**
    An edge's bends as a smooth curve, sampled `samples` times between each
    pair of bends: an S-curve whose ends both run along the layers'
    direction, so a long edge flows through its bends and leaves and meets
    its nodes square to their layers.
    @param bends The edge's bends in layer space, `layer` already scaled.
    @param samples The points sampled between each pair of bends.
*/
export function layerCurvePoints(
  bends: readonly LayerPoint[],
  samples = 12,
): LayerPoint[] {
  if (bends.length < 2) return bends.map(p => [...p] as LayerPoint);
  const out: LayerPoint[] = [[...bends[0]] as LayerPoint];
  for (let k = 1; k < bends.length; k++) {
    const [x0, l0] = bends[k - 1];
    const [x1, l1] = bends[k];
    const mid = (l0 + l1) / 2;
    for (let s = 1; s <= samples; s++) {
      const t = s / samples;
      const u = 1 - t;
      const b0 = u * u * u;
      const b1 = 3 * u * u * t;
      const b2 = 3 * u * t * t;
      const b3 = t * t * t;
      out.push([
        b0 * x0 + b1 * x0 + b2 * x1 + b3 * x1,
        b0 * l0 + b1 * mid + b2 * mid + b3 * l1,
      ]);
    }
  }
  return out;
}
