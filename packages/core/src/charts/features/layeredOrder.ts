/**
    Ordering a layered graph's layers to keep its edges from crossing:
    barycenter sweeps down and up the layers, each followed by swaps of
    neighbors that cross fewer edges, keeping the order with the fewest
    crossings found.
*/

/** Each node's index in its layer. */
function positions(layers: readonly string[][]): Map<string, number> {
  const out = new Map<string, number>();
  for (const layer of layers) layer.forEach((id, k) => out.set(id, k));
  return out;
}

/** Each node's layer index. */
function layerIndex(layers: readonly string[][]): Map<string, number> {
  const out = new Map<string, number>();
  layers.forEach((layer, l) => layer.forEach(id => out.set(id, l)));
  return out;
}

/** The inversions in a list of numbers: pairs out of ascending order. */
function inversions(values: number[]): number {
  const size = Math.max(0, ...values) + 1;
  const tree = new Array<number>(size + 1).fill(0);
  let count = 0;
  for (let k = values.length - 1; k >= 0; k--) {
    // Values already seen (to the right) that are smaller.
    for (let i = values[k]; i > 0; i -= i & -i) count += tree[i];
    for (let i = values[k] + 1; i <= size; i += i & -i) tree[i]++;
  }
  return count;
}

/**
    How many pairs of segments cross between neighboring layers, with each
    layer in its listed order.
    @param layers Each layer's node ids, in order.
    @param segments The segments between neighboring layers, upper end first.
*/
export function countCrossings(
  layers: readonly string[][],
  segments: readonly [string, string][],
): number {
  const pos = positions(layers);
  const level = layerIndex(layers);
  const between = layers.map(() => [] as [number, number][]);
  for (const [a, b] of segments) {
    const la = level.get(a);
    if (la === undefined || level.get(b) !== la + 1) continue;
    between[la].push([pos.get(a)!, pos.get(b)!]);
  }
  return between.reduce((sum, pairs) => {
    pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    return sum + inversions(pairs.map(p => p[1]));
  }, 0);
}

/** Each node's neighbors in the layer above and in the layer below. */
function neighbors(segments: readonly [string, string][]) {
  const above = new Map<string, string[]>();
  const below = new Map<string, string[]>();
  for (const [a, b] of segments) {
    if (!below.has(a)) below.set(a, []);
    below.get(a)!.push(b);
    if (!above.has(b)) above.set(b, []);
    above.get(b)!.push(a);
  }
  return {above, below};
}

/**
    A layer sorted by the mean position of each node's neighbors in a
    fixed layer. A node with no neighbors there keeps its own position;
    ties keep their order.
*/
export function barycenterOrder(
  layer: readonly string[],
  near: ReadonlyMap<string, readonly string[]>,
  fixed: ReadonlyMap<string, number>,
): string[] {
  const value = layer.map((id, k) => {
    const list = (near.get(id) ?? []).filter(n => fixed.has(n));
    return list.length
      ? list.reduce((s, n) => s + fixed.get(n)!, 0) / list.length
      : k;
  });
  return layer
    .map((id, k) => ({id, k, v: value[k]}))
    .sort((a, b) => a.v - b.v || a.k - b.k)
    .map(d => d.id);
}

/** Crossings among segments from `u` and `v` to one other layer, with `u` left of `v`. */
function pairCrossings(
  u: readonly string[],
  v: readonly string[],
  pos: ReadonlyMap<string, number>,
): number {
  let count = 0;
  for (const a of u) for (const b of v) if (pos.get(a)! > pos.get(b)!) count++;
  return count;
}

/**
    Swaps neighbors in each layer while a swap crosses fewer segments with
    the layers on either side, up to `passes` times over the layers.
*/
export function transposeLayers(
  layers: string[][],
  segments: readonly [string, string][],
  passes = 4,
): string[][] {
  const {above, below} = neighbors(segments);
  const pos = positions(layers);
  const cost = (u: string, v: string) =>
    pairCrossings(above.get(u) ?? [], above.get(v) ?? [], pos) +
    pairCrossings(below.get(u) ?? [], below.get(v) ?? [], pos);
  for (let pass = 0; pass < passes; pass++) {
    let improved = false;
    for (const layer of layers)
      for (let k = 0; k + 1 < layer.length; k++) {
        const [u, v] = [layer[k], layer[k + 1]];
        if (cost(v, u) >= cost(u, v)) continue;
        layer[k] = v;
        layer[k + 1] = u;
        pos.set(v, k);
        pos.set(u, k + 1);
        improved = true;
      }
    if (!improved) break;
  }
  return layers;
}

/**
    The layers reordered to cross fewer segments: up to `sweeps` rounds of
    a barycenter sweep down the layers and one back up (see
    `barycenterOrder`), each followed by `transposeLayers`, keeping the
    order with the fewest crossings. Stops early once none cross, or after
    a few rounds that find no better order.
    @param layers Each layer's node ids, in their starting order.
    @param segments The segments between neighboring layers, upper end first.
    @param sweeps The most rounds.
*/
export function orderLayers(
  layers: readonly string[][],
  segments: readonly [string, string][],
  sweeps = 12,
): string[][] {
  const {above, below} = neighbors(segments);
  let current = layers.map(l => [...l]);
  let best = current.map(l => [...l]);
  let fewest = countCrossings(best, segments);
  let stale = 0;
  for (let round = 0; round < sweeps && fewest > 0 && stale < 3; round++) {
    for (let l = 1; l < current.length; l++)
      current[l] = barycenterOrder(
        current[l],
        above,
        positions([current[l - 1]]),
      );
    for (let l = current.length - 2; l >= 0; l--)
      current[l] = barycenterOrder(
        current[l],
        below,
        positions([current[l + 1]]),
      );
    current = transposeLayers(current, segments);
    const crossings = countCrossings(current, segments);
    if (crossings < fewest) {
      fewest = crossings;
      best = current.map(l => [...l]);
      stale = 0;
    } else stale++;
  }
  return best;
}
