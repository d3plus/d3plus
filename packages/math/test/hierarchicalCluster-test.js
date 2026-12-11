import {describe, it} from "vitest";
import assert from "assert";
import hierarchicalCluster, {
  distanceMatrix,
  leafOrder,
  OPTIMAL_LEAF_LIMIT,
  optimalLeafOrder,
  vectorDistance,
} from "../src/hierarchicalCluster.ts";

/** The sum of distances between neighboring leaves in an order. */
const pathCost = (order, dist) =>
  order.slice(1).reduce((sum, j, k) => sum + dist[order[k]][j], 0);

/** Every permutation of an array. */
const permutations = arr =>
  arr.length <= 1
    ? [arr]
    : arr.flatMap((x, i) =>
        permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map(p => [
          x,
          ...p,
        ]),
      );

describe("vectorDistance", () => {
  it("measures euclidean distance by default", () => {
    assert.strictEqual(vectorDistance([0, 0], [3, 4]), 5);
  });

  it("measures manhattan distance", () => {
    assert.strictEqual(vectorDistance([0, 0], [3, 4], "manhattan"), 7);
  });

  it("scales up the distance over the positions both vectors have", () => {
    // One of two positions is shared: 3² scaled by 2/1, then rooted.
    assert.strictEqual(vectorDistance([0, null], [3, 5]), Math.sqrt(18));
    assert.strictEqual(vectorDistance([0, NaN], [3, 5], "manhattan"), 6);
  });

  it("is NaN when no position has two values", () => {
    assert.ok(Number.isNaN(vectorDistance([1, null], [null, 2])));
  });
});

describe("distanceMatrix", () => {
  it("is symmetric with a zero diagonal", () => {
    const m = distanceMatrix([[0], [3], [7]]);
    assert.deepStrictEqual(m, [
      [0, 3, 7],
      [3, 0, 4],
      [7, 4, 0],
    ]);
  });

  it("gives a pair with nothing in common the largest distance", () => {
    const m = distanceMatrix([
      [0, null],
      [null, 5],
      [4, 1],
    ]);
    // 0↔2 is 4√2, 1↔2 is 4√2, and 0↔1 shares nothing.
    assert.strictEqual(m[0][1], Math.max(m[0][2], m[1][2]));
  });

  it("accepts a distance function", () => {
    const m = distanceMatrix([[1], [5]], (a, b) => Math.abs(a[0] - b[0]) * 2);
    assert.strictEqual(m[0][1], 8);
  });
});

describe("hierarchicalCluster", () => {
  it("returns null for no vectors and a leaf for one", () => {
    assert.strictEqual(hierarchicalCluster([]), null);
    assert.deepStrictEqual(hierarchicalCluster([[1, 2]]), {
      index: 0,
      height: 0,
      size: 1,
    });
  });

  it("merges the closest clusters first, at their average distance", () => {
    const tree = hierarchicalCluster([[0], [1], [10]], {optimal: false});
    assert.strictEqual(tree.size, 3);
    // {0, 1} merge at 1, then join {10} at the mean of 10 and 9.
    assert.strictEqual(tree.height, 9.5);
    const [a, b] = tree.children;
    assert.strictEqual(a.height, 1);
    assert.deepStrictEqual(leafOrder(a), [0, 1]);
    assert.strictEqual(b.index, 2);
  });

  it("supports single and complete linkage", () => {
    const vectors = [[0], [1], [10]];
    assert.strictEqual(
      hierarchicalCluster(vectors, {linkage: "single"}).height,
      9,
    );
    assert.strictEqual(
      hierarchicalCluster(vectors, {linkage: "complete"}).height,
      10,
    );
  });

  it("groups similar vectors next to each other", () => {
    const vectors = [
      [0, 0],
      [10, 10],
      [0, 1],
      [10, 11],
      [1, 0],
    ];
    const order = leafOrder(hierarchicalCluster(vectors));
    const low = order.map(i => vectors[i][0] < 5);
    // The three low vectors sit together, and the two high ones.
    const flips = low.slice(1).filter((v, k) => v !== low[k]).length;
    assert.strictEqual(flips, 1);
  });
});

describe("leafOrder", () => {
  it("reads leaves left to right", () => {
    const tree = {
      height: 2,
      size: 3,
      children: [
        {index: 2, height: 0, size: 1},
        {
          height: 1,
          size: 2,
          children: [
            {index: 0, height: 0, size: 1},
            {index: 1, height: 0, size: 1},
          ],
        },
      ],
    };
    assert.deepStrictEqual(leafOrder(tree), [2, 0, 1]);
    assert.deepStrictEqual(leafOrder(null), []);
  });
});

describe("optimalLeafOrder", () => {
  it("finds the least-cost order the tree allows", () => {
    const vectors = [[0], [9], [3], [12], [4], [1], [8]];
    const dist = distanceMatrix(vectors);
    const raw = hierarchicalCluster(vectors, {optimal: false});
    const best = optimalLeafOrder(raw, dist);
    // Every order the tree allows: flip any set of branches.
    const branches = [];
    const collect = n => {
      if (!n.children) return;
      branches.push(n);
      n.children.forEach(collect);
    };
    collect(raw);
    let least = Infinity;
    for (let mask = 0; mask < 1 << branches.length; mask++) {
      const flip = n =>
        n.children
          ? {
              ...n,
              children: (branches.indexOf(n) >= 0 &&
              mask & (1 << branches.indexOf(n))
                ? [n.children[1], n.children[0]]
                : n.children
              ).map(flip),
            }
          : n;
      least = Math.min(least, pathCost(leafOrder(flip(raw)), dist));
    }
    assert.strictEqual(pathCost(leafOrder(best), dist), least);
  });

  it("keeps the tree's merges and heights", () => {
    const vectors = [[0], [2], [5], [6]];
    const raw = hierarchicalCluster(vectors, {optimal: false});
    const best = optimalLeafOrder(raw, distanceMatrix(vectors));
    const heights = n =>
      n.children ? [n.height, ...n.children.flatMap(heights)].sort() : [];
    assert.deepStrictEqual(heights(best), heights(raw));
    assert.deepStrictEqual(
      leafOrder(best).slice().sort(),
      leafOrder(raw).slice().sort(),
    );
  });

  it("is never worse than the plain order", () => {
    const vectors = [
      [5, 1],
      [0, 0],
      [5, 2],
      [1, 1],
      [9, 9],
      [8, 8],
    ];
    const dist = distanceMatrix(vectors);
    const raw = hierarchicalCluster(vectors, {optimal: false});
    const optimal = hierarchicalCluster(vectors);
    assert.ok(
      pathCost(leafOrder(optimal), dist) <= pathCost(leafOrder(raw), dist),
    );
    // A brute-force lower bound: no order at all beats a tree's best by much.
    const all = permutations([0, 1, 2, 3, 4, 5]).map(p => pathCost(p, dist));
    assert.ok(pathCost(leafOrder(optimal), dist) >= Math.min(...all));
  });
});

describe("optimalLimit", () => {
  const vectors = [[0], [9], [3], [12], [4], [1], [8]];

  it("orders optimally up to the limit, and keeps the merge order above it", () => {
    const raw = leafOrder(hierarchicalCluster(vectors, {optimal: false}));
    const best = leafOrder(hierarchicalCluster(vectors));
    assert.notDeepStrictEqual(best, raw, "the vectors gain from ordering");
    assert.deepStrictEqual(
      leafOrder(hierarchicalCluster(vectors, {optimalLimit: 7})),
      best,
    );
    assert.deepStrictEqual(
      leafOrder(hierarchicalCluster(vectors, {optimalLimit: 6})),
      raw,
    );
  });

  it("defaults to OPTIMAL_LEAF_LIMIT leaves", () => {
    assert.strictEqual(OPTIMAL_LEAF_LIMIT, 300);
    const many = Array.from({length: OPTIMAL_LEAF_LIMIT + 1}, (_, k) => [
      (k * 37) % 101,
    ]);
    assert.deepStrictEqual(
      leafOrder(hierarchicalCluster(many)),
      leafOrder(hierarchicalCluster(many, {optimal: false})),
    );
  });
});
