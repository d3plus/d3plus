/** A value in a vector `hierarchicalCluster` compares; a non-finite one is missing. */
export type ClusterValue = number | null | undefined;

/** How `vectorDistance` measures two vectors. */
export type ClusterDistance = "euclidean" | "manhattan";

/** How `hierarchicalCluster` measures the distance between two clusters. */
export type ClusterLinkage = "average" | "complete" | "single";

/**
    A node of the tree `hierarchicalCluster` builds: a leaf stands for the
    vector at `index`, and a branch for the merge of its two `children`.
*/
export interface ClusterNode {
  /** The leaf's vector index (leaves only). */
  index?: number;
  /** The two clusters merged (branches only). */
  children?: [ClusterNode, ClusterNode];
  /** The distance at which the children merged; 0 for a leaf. */
  height: number;
  /** How many leaves the node holds. */
  size: number;
}

/** Options for `hierarchicalCluster`. */
export interface HierarchicalClusterOptions {
  /** How two vectors are compared (see `vectorDistance`). Default `"euclidean"`. */
  distance?:
    ClusterDistance | ((a: ClusterValue[], b: ClusterValue[]) => number);
  /** How two clusters are compared. Default `"average"` (UPGMA). */
  linkage?: ClusterLinkage;
  /** Orders each branch's children so neighboring leaves are as close as they can be (see `optimalLeafOrder`). Default `true`. */
  optimal?: boolean;
  /** The most leaves `optimal` orders; a larger tree keeps its merge order. Default `OPTIMAL_LEAF_LIMIT`. */
  optimalLimit?: number;
}

/**
    The most leaves `hierarchicalCluster` orders optimally by default: the
    ordering takes time cubic in the leaves, so a larger tree keeps the
    order its merges give.
*/
export const OPTIMAL_LEAF_LIMIT = 300;

const isValue = (v: ClusterValue): v is number =>
  typeof v === "number" && Number.isFinite(v);

/**
    The distance between two vectors over the positions where both have a
    value, scaled up by the share of positions left out (as R's `dist`
    does), so vectors with gaps stay comparable to complete ones. NaN when
    no position has a value in both.
    @param a A vector.
    @param b Another vector.
    @param kind `"euclidean"` (default) or `"manhattan"`.
*/
export function vectorDistance(
  a: ClusterValue[],
  b: ClusterValue[],
  kind: ClusterDistance = "euclidean",
): number {
  const n = Math.max(a.length, b.length);
  let sum = 0;
  let used = 0;
  for (let k = 0; k < n; k++) {
    const x = a[k],
      y = b[k];
    if (!isValue(x) || !isValue(y)) continue;
    const diff = Math.abs(x - y);
    sum += kind === "manhattan" ? diff : diff * diff;
    used++;
  }
  if (!used) return NaN;
  const scaled = (sum * n) / used;
  return kind === "manhattan" ? scaled : Math.sqrt(scaled);
}

/**
    The pairwise distances between vectors, as rows of a symmetric matrix.
    A pair without a distance (no shared values) takes the largest distance
    found, or 0 when there is none.
    @param vectors The vectors.
    @param distance How two vectors are compared.
*/
export function distanceMatrix(
  vectors: ClusterValue[][],
  distance: HierarchicalClusterOptions["distance"] = "euclidean",
): number[][] {
  const n = vectors.length;
  const measure =
    typeof distance === "function"
      ? distance
      : (a: ClusterValue[], b: ClusterValue[]) =>
          vectorDistance(a, b, distance);
  const out = Array.from({length: n}, () => new Array<number>(n).fill(0));
  let largest = 0;
  const missing: [number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const d = measure(vectors[i], vectors[j]);
      if (Number.isFinite(d)) {
        out[i][j] = out[j][i] = d;
        if (d > largest) largest = d;
      } else missing.push([i, j]);
    }
  for (const [i, j] of missing) out[i][j] = out[j][i] = largest;
  return out;
}

/** The distance between merged cluster `a ∪ b` and cluster `k` (Lance–Williams). */
function linked(
  linkage: ClusterLinkage,
  dak: number,
  dbk: number,
  na: number,
  nb: number,
): number {
  if (linkage === "single") return Math.min(dak, dbk);
  if (linkage === "complete") return Math.max(dak, dbk);
  return (na * dak + nb * dbk) / (na + nb);
}

/**
    Agglomerative hierarchical clustering of `vectors`: starting from one
    cluster per vector, merges the two closest clusters until one is left,
    and returns that tree (null for no vectors). Ties merge the clusters
    that come first. With `optimal` (the default), each branch's children
    are ordered so that reading the leaves left to right keeps neighbors as
    close as possible (see `optimalLeafOrder`), for up to `optimalLimit`
    leaves.
    @param vectors The vectors to cluster; non-finite values are missing.
    @param options The distance, linkage, and leaf ordering.
*/
export default function hierarchicalCluster(
  vectors: ClusterValue[][],
  options: HierarchicalClusterOptions = {},
): ClusterNode | null {
  const n = vectors.length;
  if (!n) return null;
  const linkage = options.linkage ?? "average";
  const base = distanceMatrix(vectors, options.distance);
  const dist = base.map(row => row.slice());
  const nodes: (ClusterNode | null)[] = vectors.map((_, index) => ({
    index,
    height: 0,
    size: 1,
  }));
  for (let step = 1; step < n; step++) {
    let best = Infinity,
      a = -1,
      b = -1;
    for (let i = 0; i < n; i++) {
      if (!nodes[i]) continue;
      for (let j = i + 1; j < n; j++) {
        if (!nodes[j]) continue;
        if (dist[i][j] < best) {
          best = dist[i][j];
          a = i;
          b = j;
        }
      }
    }
    const left = nodes[a]!,
      right = nodes[b]!;
    for (let k = 0; k < n; k++) {
      if (!nodes[k] || k === a || k === b) continue;
      dist[a][k] = dist[k][a] = linked(
        linkage,
        dist[a][k],
        dist[b][k],
        left.size,
        right.size,
      );
    }
    nodes[a] = {
      children: [left, right],
      height: best,
      size: left.size + right.size,
    };
    nodes[b] = null;
  }
  const root = nodes.find(Boolean)!;
  const limit = options.optimalLimit ?? OPTIMAL_LEAF_LIMIT;
  return options.optimal === false || n > limit
    ? root
    : optimalLeafOrder(root, base);
}

/**
    The vector indices of a tree's leaves, read left to right.
    @param tree The tree (see `hierarchicalCluster`).
*/
export function leafOrder(tree: ClusterNode | null): number[] {
  const out: number[] = [];
  const walk = (node: ClusterNode) => {
    if (node.children) node.children.forEach(walk);
    else out.push(node.index!);
  };
  if (tree) walk(tree);
  return out;
}

/** A copy of a tree with every branch's children swapped, reversing its leaf order. */
function mirror(node: ClusterNode): ClusterNode {
  if (!node.children) return node;
  const [a, b] = node.children;
  return {...node, children: [mirror(b), mirror(a)]};
}

/** What one branch's ordering costs: the best cost for each pair of end leaves. */
interface Ends {
  leaves: number[];
  /** `cost.get(i)?.get(j)`: the least total neighbor distance of an order from leaf `i` to leaf `j`. */
  cost: Map<number, Map<number, number>>;
  /** For an order from `i` (left child) to `j` (right child): where the left part ends and the right begins. */
  via: Map<number, Map<number, [number, number]>>;
}

/** The end-to-end costs of every branch, from the leaves up (Bar-Joseph et al., 2001). */
function branchEnds(
  node: ClusterNode,
  dist: number[][],
  memo: Map<ClusterNode, Ends>,
): Ends {
  if (!node.children) {
    const i = node.index!;
    const ends: Ends = {
      leaves: [i],
      cost: new Map([[i, new Map([[i, 0]])]]),
      via: new Map(),
    };
    memo.set(node, ends);
    return ends;
  }
  const [left, right] = node.children.map(c => branchEnds(c, dist, memo));
  const cost = new Map<number, Map<number, number>>();
  const via = new Map<number, Map<number, [number, number]>>();
  const set = (i: number, j: number, c: number) => {
    if (!cost.has(i)) cost.set(i, new Map());
    cost.get(i)!.set(j, c);
  };
  for (const i of left.leaves) {
    // The best left-part end `k` for each right-part start `m`.
    const toStart = new Map<number, [number, number]>();
    const fromI = left.cost.get(i)!;
    for (const m of right.leaves) {
      let best = Infinity,
        bestK = i;
      for (const [k, c] of fromI) {
        const total = c + dist[k][m];
        if (total < best) {
          best = total;
          bestK = k;
        }
      }
      toStart.set(m, [best, bestK]);
    }
    const viaI = new Map<number, [number, number]>();
    for (const j of right.leaves) {
      let best = Infinity,
        bestM = j,
        bestK = i;
      for (const m of right.leaves) {
        const tail = right.cost.get(m)?.get(j);
        if (tail === undefined) continue;
        const [head, k] = toStart.get(m)!;
        if (head + tail < best) {
          best = head + tail;
          bestM = m;
          bestK = k;
        }
      }
      set(i, j, best);
      set(j, i, best);
      viaI.set(j, [bestK, bestM]);
    }
    via.set(i, viaI);
  }
  const ends: Ends = {leaves: [...left.leaves, ...right.leaves], cost, via};
  memo.set(node, ends);
  return ends;
}

/**
    A copy of `tree` with each branch's children swapped where that gives
    the leaf order with the least total distance between neighboring
    leaves, the optimal leaf ordering of Bar-Joseph, Gifford and Jaakkola
    (2001). The tree's merges and heights are unchanged.
    @param tree The tree.
    @param dist The distances between the leaves' vectors, by index.
*/
export function optimalLeafOrder(
  tree: ClusterNode,
  dist: number[][],
): ClusterNode {
  const memo = new Map<ClusterNode, Ends>();
  const top = branchEnds(tree, dist, memo);
  let best = Infinity,
    from = top.leaves[0],
    to = from;
  for (const [i, row] of top.cost)
    for (const [j, c] of row)
      if (c < best) {
        best = c;
        from = i;
        to = j;
      }
  const build = (node: ClusterNode, i: number, j: number): ClusterNode => {
    if (!node.children) return {...node};
    const [left, right] = node.children;
    const leftEnds = memo.get(left)!;
    if (!leftEnds.leaves.includes(i)) return mirror(build(node, j, i));
    const [k, m] = memo.get(node)!.via.get(i)!.get(j)!;
    return {...node, children: [build(left, i, k), build(right, m, j)]};
  };
  return build(tree, from, to);
}
