/**
    A Tree whose data isn't a strict tree: a `groupBy` value that sits under
    more than one parent at its level (the same `id` in rows with different
    `parent` values, for `groupBy: ["parent", "id"]`) is one node with a
    link to each parent, and the nodes are laid out in layers, one per
    level, by the layered layout Network's `"hierarchical"` layout uses.
*/

import {merge} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";

import {stampDepth} from "../features/depthKey.js";
import {layeredLayout} from "../features/layeredLayout.js";
import {AGGREGATE_INDEX, rowIndex} from "../features/rowIndex.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {nodeId} from "./keys.js";

/** A laid-out Tree node, as far as its shared parents need. */
export interface DagNode {
  data?: DataPoint;
  depth?: number;
  i?: number;
  row?: number;
  /** The data rows under the node (see `buildTreeData`). */
  rows?: DataPoint[];
  x?: number;
  y?: number;
  parent?: DagNode;
  children?: DagNode[];
  __d3plus__?: true;
}

/** One link of the merged graph: a parent and its child. */
export interface DagLink<T> {
  parent: T;
  child: T;
  /** The link's scene key part: the parent's id and the child's. */
  key: string;
}

/** A node's identity across the tree: its depth and its id at that depth. */
export function dagKey(viz: VizInstance, d: DagNode): string {
  return `${d.depth ?? 1}\u0000${nodeId(viz, d, d.i ?? 0)}`;
}

/**
    Whether any node's id sits under more than one parent at its depth,
    so the drawn tree repeats it (see `dagKey`).
*/
export function hasSharedNodes(
  viz: VizInstance,
  nodes: readonly DagNode[],
): boolean {
  const seen = new Set<string>();
  for (const d of nodes) {
    const key = dagKey(viz, d);
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

/**
    The drawn tree's repeats merged into one node each (the first of them,
    in place), its rows merged through `aggs` (each row once), with a link
    to every parent the repeats had. Each node's `children` lists its
    children once, and `parent` stays its first parent.
    @param viz The Tree.
    @param nodes The drawn nodes, from `buildTreeData`.
*/
export function mergeSharedNodes<T extends DagNode>(
  viz: VizInstance,
  nodes: readonly T[],
): {nodes: T[]; links: DagLink<T>[]} {
  const groups = new Map<string, T[]>();
  for (const d of nodes) {
    const key = dagKey(viz, d);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(d);
  }
  const merged = new Map<T, T>();
  const out: T[] = [];
  for (const members of groups.values()) {
    const node = members[0];
    const rows = [...new Set(members.flatMap(m => m.rows ?? []))];
    if (members.length > 1 && rows.length) {
      node.data =
        rows.length === 1
          ? {...rows[0]}
          : (merge(
              rows,
              viz.schema.aggs as Parameters<typeof merge>[1],
            ) as DataPoint);
      node.row =
        rows.length === 1
          ? rowIndex(viz._filteredData, rows[0])
          : AGGREGATE_INDEX;
      node.rows = rows;
      stampDepth(node.data, node.depth ?? 1);
    }
    for (const m of members) merged.set(m, node);
    node.children = [];
    out.push(node);
  }
  const links: DagLink<T>[] = [];
  const linked = new Set<string>();
  for (const d of nodes) {
    const parent = d.parent && merged.get(d.parent as T);
    if (!parent) continue;
    const child = merged.get(d)!;
    const key = `${nodeId(viz, parent, parent.i ?? 0)}-${nodeId(viz, child, child.i ?? 0)}`;
    if (linked.has(key)) continue;
    linked.add(key);
    links.push({parent, child, key});
    parent.children!.push(child);
  }
  for (const d of out) {
    if (!d.children!.length) d.children = undefined;
    const first = d.parent && merged.get(d.parent as T);
    if (first) d.parent = first;
  }
  return {nodes: out, links};
}

/**
    Places merged nodes in layers, one per depth (see `layeredLayout`):
    `x` across `[0, width]`, half a spacing in from each edge as d3's tree
    layout leaves, and `y` by depth across `[0, height]`, the deepest at
    `height`. Returns the nodes by depth, then left to right, each `i` its
    place in that order.
    @param nodes The merged nodes (see `mergeSharedNodes`).
    @param links Their links.
    @param width The extent across the layers.
    @param height The extent along them.
*/
export function layoutSharedNodes<T extends DagNode>(
  viz: VizInstance,
  nodes: readonly T[],
  links: readonly DagLink<T>[],
  width: number,
  height: number,
): T[] {
  const keyOf = new Map(nodes.map(d => [d, dagKey(viz, d)]));
  const ids = nodes.map(d => keyOf.get(d)!);
  const layers = new Map(nodes.map(d => [keyOf.get(d)!, (d.depth ?? 1) - 1]));
  const layout = layeredLayout(
    ids,
    links.map(l => ({
      source: keyOf.get(l.parent)!,
      target: keyOf.get(l.child)!,
    })),
    layers,
  );
  const deepest = Math.max(1, ...nodes.map(d => d.depth ?? 1));
  for (const d of nodes) {
    const [across] = layout.nodes.get(keyOf.get(d)!)!;
    d.x = ((across + 0.5) / (layout.width + 1)) * width;
    d.y = ((d.depth ?? 1) / deepest) * height;
  }
  const sorted = [...nodes].sort(
    (a, b) => (a.depth ?? 1) - (b.depth ?? 1) || (a.x ?? 0) - (b.x ?? 0),
  );
  sorted.forEach((d, i) => (d.i = i));
  return sorted;
}
