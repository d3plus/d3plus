/**
    The dendrograms a clustered Matrix (`rowSort` or `columnSort` set to
    `"cluster"`) draws in its margins: the row tree left of the row labels,
    the column tree above the column labels, each branch as tall as the
    distance at which its children merged, with the leaves lined up beside
    the labels (see Tree's `rootDistances`). Each branch has a wider
    transparent hit path, so hovering it lights its cluster (see
    `dendrogramHover.ts`).
*/

import type {DataPoint} from "@d3plus/data";
import type {ClusterNode} from "@d3plus/math";
import type {SceneNode} from "@d3plus/render";

import {backgroundInk} from "../viz/backgroundInk.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {rootDistances} from "../Tree/nodeHeight.js";
import type {MatrixAxis, MatrixOrder} from "./seriation.js";

/** `dendrogramConfig`: the dendrograms' depth and line style. */
export interface DendrogramConfig {
  /** How far the dendrogram reaches from the labels, in pixels. */
  size: number;
  /** The gap between the dendrogram's leaves and the labels, in pixels. */
  padding: number;
  /** The line color. Defaults to the chart's text color. */
  stroke?: string;
  /** The line width, in pixels. */
  strokeWidth: number;
  /** The line opacity. */
  strokeOpacity: number;
}

/** The `dendrogramConfig` defaults. */
export const DENDROGRAM_DEFAULTS: DendrogramConfig = {
  size: 60,
  padding: 4,
  strokeWidth: 1,
  strokeOpacity: 0.6,
};

/** The smallest stroke width a branch's hit path takes, in pixels. */
export const DENDROGRAM_HIT_WIDTH = 8;

/** A dendrogram branch the pointer can rest on: the cluster it lights. */
export interface DendrogramHover {
  /** The axis the tree orders. */
  axis: MatrixAxis;
  /** The axis values under the branch, as text. */
  members: Set<string>;
  /** The keys of the branch's path and the paths under it. */
  keys: Set<string>;
}

/** A Matrix with its dendrograms' hover state. */
export type DendrogramViz = VizInstance & {
  /** Each branch hit path's key, and what hovering it lights. */
  _dendrogramHits?: Map<string, DendrogramHover>;
  /** The branch the pointer rests on. */
  _dendrogramHover?: DendrogramHover;
  /** The hover predicate that branch set. */
  _dendrogramPredicate?: (d: DataPoint, i: number) => boolean;
};

/** A tree node with its depth, as `rootDistances` reads it. */
interface DepthNode {
  node: ClusterNode;
  depth: number;
  children?: DepthNode[];
}

/** One branch of a dendrogram: its children's ends and its own height, as shares. */
export interface Branch {
  /** Where along the axis each child sits, in pixels. */
  along: [number, number];
  /** How far from the outer edge each child sits, from 0 (the root) to 1 (the leaves). */
  across: [number, number];
  /** How far from the outer edge the branch sits. */
  at: number;
  /** The leaf indices under the branch, in drawing order. */
  leaves: number[];
  /** The indices (in the branch list) of the branch and every branch under it. */
  branches: number[];
}

/**
    The branches of a dendrogram, each after the branches under it: for
    each merge, where its two children sit along the axis (a leaf at its
    position, a branch midway between its children), how far each sits
    from the root, by merge height, and the leaves and branches under it.
    @param tree The clustering.
    @param position Each leaf's position along the axis, by its index.
*/
export function dendrogramBranches(
  tree: ClusterNode,
  position: (index: number) => number,
): Branch[] {
  const wrap = (node: ClusterNode, depth: number): DepthNode => ({
    node,
    depth,
    children: node.children?.map(c => wrap(c, depth + 1)),
  });
  const root = wrap(tree, 1);
  const all: DepthNode[] = [];
  const collect = (n: DepthNode) => {
    all.push(n);
    n.children?.forEach(collect);
  };
  collect(root);
  const heights = new Map(all.map(n => [n, n.node.height]));
  const share = rootDistances(all, heights);
  const out: Branch[] = [];
  type Placed = {along: number; leaves: number[]; branches: number[]};
  const place = (n: DepthNode): Placed => {
    if (!n.children) {
      const index = n.node.index!;
      return {along: position(index), leaves: [index], branches: []};
    }
    const [a, b] = n.children.map(place);
    const [ca, cb] = n.children;
    const branches = [...a.branches, ...b.branches, out.length];
    const leaves = [...a.leaves, ...b.leaves];
    out.push({
      along: [a.along, b.along],
      across: [share.get(ca) ?? 1, share.get(cb) ?? 1],
      at: share.get(n) ?? 0,
      leaves,
      branches,
    });
    return {along: (a.along + b.along) / 2, leaves, branches};
  };
  place(root);
  return out;
}

/**
    A branch's elbow path, from its first child out to the branch and back
    in to its second child, in the axis's coordinates: rows run down `y`
    with the tree left of `x0`, columns run along `x` with the tree above
    `y0`.
    @param branch The branch.
    @param axis The axis the tree orders.
    @param origin Where the tree's outer edge (the root's side) sits.
    @param size How far the tree reaches to its leaves.
*/
export function branchPath(
  branch: Branch,
  axis: MatrixAxis,
  origin: number,
  size: number,
): string {
  const across = (share: number) => +(origin + share * size).toFixed(2);
  const [a, b] = branch.along.map(v => +v.toFixed(2));
  const [ca, cb] = branch.across.map(across);
  const at = across(branch.at);
  return axis === "row"
    ? `M${ca},${a}H${at}V${b}H${cb}`
    : `M${a},${ca}V${at}H${b}V${cb}`;
}

/**
    The `dendrogramConfig` a chart draws with, over the defaults.
    @param viz The chart.
*/
export function dendrogramConfig(viz: VizInstance): DendrogramConfig {
  return {
    ...DENDROGRAM_DEFAULTS,
    ...((viz.schema.dendrogramConfig as Partial<DendrogramConfig>) ?? {}),
  };
}

/**
    Whether a Matrix draws the dendrogram for `axis`: it is sorted by
    `"cluster"` into more than one value, and `dendrogram` is `true` or names
    the axis.
    @param viz The chart.
    @param axis The axis.
    @param order The axis's order.
*/
export function showsDendrogram(
  viz: VizInstance,
  axis: MatrixAxis,
  order: MatrixOrder | undefined,
): boolean {
  const setting = viz.schema.dendrogram as boolean | MatrixAxis | undefined;
  if (setting === false || (setting !== true && setting !== axis)) return false;
  return Boolean(order?.tree?.children);
}

/**
    The room a Matrix's dendrogram for `axis` claims beside its labels: its
    `size` and `padding`, or 0 when it draws none.
    @param viz The chart.
    @param axis The axis.
    @param order The axis's order.
*/
export function dendrogramRoom(
  viz: VizInstance,
  axis: MatrixAxis,
  order: MatrixOrder | undefined,
): number {
  if (!showsDendrogram(viz, axis, order)) return 0;
  const {size, padding} = dendrogramConfig(viz);
  return Math.max(0, size) + Math.max(0, padding);
}

/**
    The scene group of a Matrix's dendrogram for `axis`: one elbow path per
    merge, out of reach of the pointer and keyboard, each with a wider
    transparent hit path (its key ending in `::hit`) that the chart's
    `_dendrogramHits` maps to the cluster it lights.
    @param viz The chart.
    @param axis The axis.
    @param order The axis's order (with its tree).
    @param position Each value's center along the axis, in pixels.
    @param origin Where the tree's outer edge sits.
*/
export function dendrogramNode(
  viz: VizInstance,
  axis: MatrixAxis,
  order: MatrixOrder,
  position: (value: unknown) => number,
  origin: number,
): SceneNode | null {
  if (!order.tree || !order.input) return null;
  const config = dendrogramConfig(viz);
  const input = order.input;
  const branches = dendrogramBranches(order.tree, k => position(input[k]));
  const hits = ((viz as DendrogramViz)._dendrogramHits ??= new Map());
  const keyOf = (k: number) => `matrix-${axis}-dendrogram-${k}`;
  const children = branches.flatMap((branch, k): SceneNode[] => {
    const d = branchPath(branch, axis, origin, Math.max(0, config.size));
    hits.set(`${keyOf(k)}::hit`, {
      axis,
      members: new Set(branch.leaves.map(index => `${input[index]}`)),
      keys: new Set(branch.branches.map(keyOf)),
    });
    const line: SceneNode = {
      type: "path",
      key: keyOf(k),
      d,
      interactive: false,
      paint: {
        fill: "none",
        stroke: config.stroke ?? backgroundInk(viz),
        strokeWidth: config.strokeWidth,
        strokeOpacity: config.strokeOpacity,
      },
    };
    const width = Math.max(DENDROGRAM_HIT_WIDTH, config.strokeWidth + 6);
    const hit: SceneNode = {
      type: "path",
      key: `${keyOf(k)}::hit`,
      d,
      paint: {fill: "none", stroke: "transparent", strokeWidth: width},
    };
    return [line, hit];
  });
  return {type: "group", key: `matrix-${axis}-dendrogram`, children};
}

/**
    A Matrix's dendrogram scene groups: the row tree from the chart's left
    margin, the column tree from the top of its chart area, each for an
    axis given its clustered order.
    @param viz The chart.
    @param at The orders drawn, and each axis's value centers.
*/
export function matrixDendrograms(
  viz: VizInstance,
  at: {
    row?: MatrixOrder;
    column?: MatrixOrder;
    rowAt: (value: unknown) => number;
    columnAt: (value: unknown) => number;
  },
): SceneNode[] {
  const out: SceneNode[] = [];
  (viz as DendrogramViz)._dendrogramHits = undefined;
  (viz as DendrogramViz)._dendrogramHover = undefined;
  if (at.row) {
    const node = dendrogramNode(viz, "row", at.row, at.rowAt, viz._margin.left);
    if (node) out.push(node);
  }
  if (at.column) {
    const node = dendrogramNode(viz, "column", at.column, at.columnAt, 0);
    if (node) out.push(node);
  }
  return out;
}
