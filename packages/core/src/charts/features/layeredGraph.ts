/**
    The first steps of a layered (Sugiyama-style) graph layout: the cycles
    broken by reversing edges, each node given a layer, and every edge that
    spans more than one layer split by virtual nodes, so each segment joins
    neighboring layers.
*/

/** A directed edge between two node ids. */
export interface LayeredEdge {
  source: string;
  target: string;
}

/** A layered graph, before its layers are ordered. */
export interface LayeredGraph {
  /** Each layer's node ids (virtual nodes included), first layer first. */
  layers: string[][];
  /** The segments between neighboring layers, upper end first. */
  segments: [string, string][];
  /**
      Each edge's run through the layers, upper end first, or null for an
      edge that joins no two layers (its ends share one, or one is unknown).
  */
  chains: (string[] | null)[];
  /** The ids of the virtual nodes. */
  virtual: Set<string>;
}

/** Whether an edge joins two distinct known nodes. */
const joins = (e: LayeredEdge, known: {has(id: string): boolean}) =>
  e.source !== e.target && known.has(e.source) && known.has(e.target);

/**
    Which edges to reverse so the graph has no cycles: the back edges of a
    depth-first search that starts at the nodes no edge points to (in
    order), then at any node not yet reached, following each node's edges
    in order. An edge from a node to itself, or to an unknown node, is
    never reversed.
    @param ids The node ids.
    @param edges The edges.
*/
export function breakCycles(
  ids: readonly string[],
  edges: readonly LayeredEdge[],
): boolean[] {
  const out = new Map<string, number[]>(ids.map(id => [id, []]));
  const pointedTo = new Set<string>();
  edges.forEach((e, k) => {
    if (!joins(e, out)) return;
    out.get(e.source)!.push(k);
    pointedTo.add(e.target);
  });
  const reversed = edges.map(() => false);
  // 1: on the search's path, 2: done.
  const state = new Map<string, 1 | 2>();
  const starts = [
    ...ids.filter(id => !pointedTo.has(id)),
    ...ids.filter(id => pointedTo.has(id)),
  ];
  for (const start of starts) {
    if (state.has(start)) continue;
    const stack: [string, number][] = [[start, 0]];
    state.set(start, 1);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const list = out.get(top[0])!;
      if (top[1] < list.length) {
        const k = list[top[1]++];
        const next = edges[k].target;
        const seen = state.get(next);
        if (seen === 1) reversed[k] = true;
        else if (!seen) {
          state.set(next, 1);
          stack.push([next, 0]);
        }
      } else {
        state.set(top[0], 2);
        stack.pop();
      }
    }
  }
  return reversed;
}

/**
    Each node's layer in an acyclic graph, by longest path: a node no edge
    points to sits in layer 0, and any other one layer below the deepest
    node pointing to it. Then each node no edge points to moves down to sit
    just above the nearest node it points to, so its edges stay short.
    @param ids The node ids.
    @param edges The edges, with no cycles (see `breakCycles`).
*/
export function assignLayers(
  ids: readonly string[],
  edges: readonly LayeredEdge[],
): Map<string, number> {
  const known = new Set(ids);
  const succ = new Map<string, string[]>(ids.map(id => [id, []]));
  const pred = new Map<string, string[]>(ids.map(id => [id, []]));
  for (const e of edges) {
    if (!joins(e, known)) continue;
    succ.get(e.source)!.push(e.target);
    pred.get(e.target)!.push(e.source);
  }
  const waiting = new Map(ids.map(id => [id, pred.get(id)!.length]));
  const order = ids.filter(id => !waiting.get(id));
  for (let k = 0; k < order.length; k++)
    for (const next of succ.get(order[k])!) {
      const left = waiting.get(next)! - 1;
      waiting.set(next, left);
      if (!left) order.push(next);
    }
  const layer = new Map<string, number>();
  for (const id of order)
    layer.set(
      id,
      pred.get(id)!.reduce((m, p) => Math.max(m, (layer.get(p) ?? 0) + 1), 0),
    );
  // A node left on a cycle (the edges weren't acyclic) sits in layer 0.
  for (const id of ids) if (!layer.has(id)) layer.set(id, 0);
  for (const id of ids) {
    const below = succ.get(id)!;
    if (pred.get(id)!.length || !below.length) continue;
    layer.set(id, Math.min(...below.map(s => layer.get(s)!)) - 1);
  }
  return layer;
}

/** The id of the `k`th virtual node on edge `edge`. */
const virtualId = (edge: number, k: number) => `\u0000${edge}:${k}`;

/**
    Splits each edge that spans more than one layer with a virtual node in
    every layer it passes, so every segment joins neighboring layers. Each
    layer lists its nodes in `ids` order, then its virtual nodes in edge
    order. An edge whose source sits below its target runs from its target.
    @param ids The node ids.
    @param layerOf Each node's layer.
    @param edges The edges.
*/
export function splitLongEdges(
  ids: readonly string[],
  layerOf: ReadonlyMap<string, number>,
  edges: readonly LayeredEdge[],
): LayeredGraph {
  const depth = Math.max(-1, ...ids.map(id => layerOf.get(id) ?? 0)) + 1;
  const layers: string[][] = Array.from({length: depth}, () => []);
  for (const id of ids) layers[layerOf.get(id) ?? 0].push(id);
  const segments: [string, string][] = [];
  const virtual = new Set<string>();
  const known = new Set(ids);
  const chains = edges.map((e, k) => {
    if (!joins(e, known)) return null;
    const [upper, lower] =
      layerOf.get(e.source)! <= layerOf.get(e.target)!
        ? [e.source, e.target]
        : [e.target, e.source];
    const from = layerOf.get(upper)!;
    const to = layerOf.get(lower)!;
    if (from === to) return null;
    const chain = [upper];
    for (let l = from + 1; l < to; l++) {
      const v = virtualId(k, l);
      virtual.add(v);
      layers[l].push(v);
      chain.push(v);
    }
    chain.push(lower);
    for (let s = 1; s < chain.length; s++)
      segments.push([chain[s - 1], chain[s]]);
    return chain;
  });
  return {layers, segments, chains, virtual};
}
