/**
    Placing a layered graph's ordered layers across: each node pulled
    toward its neighbors in the layers beside it, its layer keeping its
    order with room between nodes, so edges run as straight as they can
    and the drawing stays compact.
*/

/**
    Positions for a row of items in a fixed order, as near their `wanted`
    positions as they can be (least squares, by `weights`) while each sits
    at least `gaps[k - 1]` after the one before it: isotonic regression by
    pooling adjacent violators.
    @param wanted Each item's wanted position.
    @param gaps The least room between each item and the next.
    @param weights How strongly each item keeps to its wanted position (1 by default).
*/
export function packInOrder(
  wanted: readonly number[],
  gaps: readonly number[],
  weights?: readonly number[],
): number[] {
  const offset: number[] = [];
  wanted.forEach((_, k) => offset.push(k ? offset[k - 1] + gaps[k - 1] : 0));
  const blocks: {sum: number; weight: number; count: number}[] = [];
  wanted.forEach((w, k) => {
    const weight = weights?.[k] ?? 1;
    blocks.push({sum: (w - offset[k]) * weight, weight, count: 1});
    while (blocks.length > 1) {
      const last = blocks[blocks.length - 1];
      const prev = blocks[blocks.length - 2];
      if (prev.sum / prev.weight <= last.sum / last.weight) break;
      prev.sum += last.sum;
      prev.weight += last.weight;
      prev.count += last.count;
      blocks.pop();
    }
  });
  const out: number[] = [];
  for (const b of blocks)
    for (let c = 0; c < b.count; c++)
      out.push(b.sum / b.weight + offset[out.length]);
  return out;
}

/** The least room between two neighbors in a layer: less beside a virtual node. */
export function layerGap(aVirtual: boolean, bVirtual: boolean): number {
  if (aVirtual && bVirtual) return 0.5;
  return aVirtual || bVirtual ? 0.75 : 1;
}

/**
    How strongly a segment pulls its ends into line: more for a segment of
    a long edge, most between two of its virtual nodes, so long edges run
    straight.
*/
export function segmentWeight(aVirtual: boolean, bVirtual: boolean): number {
  if (aVirtual && bVirtual) return 8;
  return aVirtual || bVirtual ? 2 : 1;
}

/**
    Each node's position across its layer: each layer starts packed and
    centered, then, `iterations` times down the layers and back up, each
    node moves to the weighted mean of its neighbors in the layers beside
    it (see `segmentWeight`), as near as its layer's order and gaps allow
    (see `packInOrder`, `layerGap`). The leftmost node sits at 0.
    @param layers Each layer's node ids, in order.
    @param segments The segments between neighboring layers.
    @param virtual The ids of the virtual nodes.
    @param iterations The rounds down and back up.
*/
export function layerCoordinates(
  layers: readonly string[][],
  segments: readonly [string, string][],
  virtual: ReadonlySet<string>,
  iterations = 12,
): Map<string, number> {
  const near = new Map<string, [string, number][]>();
  for (const [a, b] of segments) {
    const w = segmentWeight(virtual.has(a), virtual.has(b));
    if (!near.has(a)) near.set(a, []);
    if (!near.has(b)) near.set(b, []);
    near.get(a)!.push([b, w]);
    near.get(b)!.push([a, w]);
  }
  const gapsOf = (layer: readonly string[]) =>
    layer
      .slice(1)
      .map((id, k) => layerGap(virtual.has(layer[k]), virtual.has(id)));
  const x = new Map<string, number>();
  for (const layer of layers) {
    const packed = packInOrder(
      layer.map(() => 0),
      gapsOf(layer),
    );
    const middle = (packed[0] + packed[packed.length - 1]) / 2 || 0;
    layer.forEach((id, k) => x.set(id, packed[k] - middle));
  }
  const place = (layer: readonly string[]) => {
    const wanted = layer.map(id => {
      const list = near.get(id) ?? [];
      const weight = list.reduce((s, [, w]) => s + w, 0);
      return weight
        ? list.reduce((s, [n, w]) => s + x.get(n)! * w, 0) / weight
        : x.get(id)!;
    });
    const placed = packInOrder(wanted, gapsOf(layer));
    layer.forEach((id, k) => x.set(id, placed[k]));
  };
  for (let round = 0; round < iterations; round++) {
    for (let l = 0; l < layers.length; l++) place(layers[l]);
    for (let l = layers.length - 1; l >= 0; l--) place(layers[l]);
  }
  const left = Math.min(...x.values());
  if (Number.isFinite(left)) for (const [id, v] of x) x.set(id, v - left);
  return x;
}
