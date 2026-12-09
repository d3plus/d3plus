import assert from "node:assert";
import {it} from "vitest";

import {
  assignLayers,
  barycenterOrder,
  breakCycles,
  countCrossings,
  layerCoordinates,
  layerCurvePoints,
  layeredLayout,
  layerGap,
  orderLayers,
  orientLayerPoint,
  packInOrder,
  segmentWeight,
  splitLongEdges,
  transposeLayers,
  weakComponents,
} from "../../internal.ts";

/**
    The layered (Sugiyama-style) layout's steps: cycle breaking, longest-path
    layers, virtual nodes for long edges, crossing reduction, coordinates,
    and the whole layout with its parts side by side.
*/

const e = (source, target) => ({source, target});
const close = (a, b, msg, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) < eps, `${msg}: ${a} vs ${b}`);

/** Whether the edges, with `reversed` turned around, have no cycle. */
function acyclic(ids, edges, reversed) {
  const layer = assignLayers(
    ids,
    edges.map((d, k) => (reversed[k] ? e(d.target, d.source) : d)),
  );
  return edges.every((d, k) => {
    if (d.source === d.target) return true;
    const [s, t] = reversed[k] ? [d.target, d.source] : [d.source, d.target];
    return layer.get(s) < layer.get(t);
  });
}

it("breakCycles: reverses the back edges of a cycle, starting at sources", () => {
  const ids = ["a", "b", "c", "d"];
  const edges = [e("a", "b"), e("b", "c"), e("c", "b"), e("c", "d")];
  const reversed = breakCycles(ids, edges);
  assert.deepStrictEqual(reversed, [false, false, true, false]);
  assert.ok(acyclic(ids, edges, reversed));
});

it("breakCycles: a graph that is all cycle still breaks, and loops never reverse", () => {
  const ids = ["a", "b", "c"];
  const edges = [e("a", "b"), e("b", "c"), e("c", "a"), e("b", "b")];
  const reversed = breakCycles(ids, edges);
  assert.strictEqual(reversed.filter(Boolean).length, 1);
  assert.strictEqual(reversed[3], false);
  assert.ok(acyclic(ids, edges, reversed));
});

it("breakCycles: an acyclic graph reverses nothing; unknown ends are skipped", () => {
  const ids = ["a", "b", "c"];
  const edges = [e("a", "b"), e("a", "c"), e("b", "c"), e("c", "zz")];
  assert.deepStrictEqual(breakCycles(ids, edges), [false, false, false, false]);
});

it("assignLayers: longest path from the sources", () => {
  const layer = assignLayers(
    ["a", "b", "c", "d"],
    [e("a", "b"), e("b", "c"), e("a", "c"), e("c", "d")],
  );
  assert.deepStrictEqual(Object.fromEntries(layer), {a: 0, b: 1, c: 2, d: 3});
});

it("assignLayers: a source sits just above the nearest node it points to", () => {
  const layer = assignLayers(
    ["a", "b", "c", "x", "lone"],
    [e("a", "b"), e("b", "c"), e("x", "c")],
  );
  assert.strictEqual(layer.get("x"), 1);
  assert.strictEqual(layer.get("a"), 0);
  assert.strictEqual(layer.get("lone"), 0);
});

it("splitLongEdges: a virtual node in each layer a long edge passes", () => {
  const ids = ["a", "b", "c", "d"];
  const layerOf = new Map([
    ["a", 0],
    ["b", 1],
    ["c", 2],
    ["d", 3],
  ]);
  const g = splitLongEdges(ids, layerOf, [
    e("a", "b"),
    e("a", "d"),
    e("c", "a"),
    e("b", "b"),
  ]);
  assert.strictEqual(g.layers.length, 4);
  assert.deepStrictEqual(g.chains[0], ["a", "b"]);
  assert.strictEqual(g.chains[1].length, 4);
  assert.strictEqual(g.chains[1][0], "a");
  assert.strictEqual(g.chains[1][3], "d");
  // An edge from below runs from its upper end.
  assert.deepStrictEqual(g.chains[2][0], "a");
  assert.strictEqual(g.chains[2].length, 3);
  assert.strictEqual(g.chains[3], null);
  assert.strictEqual(g.virtual.size, 3);
  // Every segment joins neighboring layers.
  const at = new Map();
  g.layers.forEach((l, k) => l.forEach(id => at.set(id, k)));
  for (const [s, t] of g.segments) assert.strictEqual(at.get(t), at.get(s) + 1);
});

it("countCrossings: counts the crossing segment pairs between layers", () => {
  const segments = [
    ["a", "d"],
    ["b", "c"],
  ];
  assert.strictEqual(
    countCrossings(
      [
        ["a", "b"],
        ["c", "d"],
      ],
      segments,
    ),
    1,
  );
  assert.strictEqual(
    countCrossings(
      [
        ["a", "b"],
        ["d", "c"],
      ],
      segments,
    ),
    0,
  );
  // Segments sharing an end don't cross.
  assert.strictEqual(
    countCrossings(
      [["a"], ["c", "d"]],
      [
        ["a", "c"],
        ["a", "d"],
      ],
    ),
    0,
  );
});

it("barycenterOrder: sorts by neighbors' mean position, keeping the rest", () => {
  const fixed = new Map([
    ["p", 0],
    ["q", 1],
    ["r", 2],
  ]);
  const near = new Map([
    ["x", ["r"]],
    ["y", ["p"]],
    ["z", ["p", "r"]],
  ]);
  assert.deepStrictEqual(barycenterOrder(["x", "y", "z"], near, fixed), [
    "y",
    "z",
    "x",
  ]);
});

it("transposeLayers: swaps neighbors that cross", () => {
  const layers = [
    ["a", "b"],
    ["c", "d"],
  ];
  const segments = [
    ["a", "d"],
    ["b", "c"],
  ];
  transposeLayers(layers, segments);
  assert.strictEqual(countCrossings(layers, segments), 0);
});

it("orderLayers: removes the crossings a planar graph needs none of", () => {
  const layers = [
    ["a", "b", "c"],
    ["x", "y", "z"],
    ["p", "q", "r"],
  ];
  const segments = [
    ["a", "z"],
    ["b", "y"],
    ["c", "x"],
    ["x", "r"],
    ["y", "q"],
    ["z", "p"],
  ];
  assert.ok(countCrossings(layers, segments) > 0);
  const ordered = orderLayers(layers, segments);
  assert.strictEqual(countCrossings(ordered, segments), 0);
  // Every node is kept.
  assert.deepStrictEqual(ordered.flat().sort(), layers.flat().sort());
});

it("packInOrder: keeps the order and gaps, nearest the wanted positions", () => {
  assert.deepStrictEqual(packInOrder([0, 5, 10], [1, 1]), [0, 5, 10]);
  const pooled = packInOrder([0, 0, 0], [1, 1]);
  assert.deepStrictEqual(pooled, [-1, 0, 1]);
  const crossed = packInOrder([3, 1], [1]);
  close(crossed[0], 1.5, "first");
  close(crossed[1], 2.5, "second");
  const weighted = packInOrder([0, 0], [2], [3, 1]);
  close(weighted[1] - weighted[0], 2, "gap");
  close(weighted[0], -0.5, "the heavier item moves less");
});

it("layerGap and segmentWeight: virtual nodes sit closer and pull straighter", () => {
  assert.strictEqual(layerGap(false, false), 1);
  assert.ok(layerGap(true, false) < 1);
  assert.ok(layerGap(true, true) < layerGap(true, false));
  assert.strictEqual(segmentWeight(false, false), 1);
  assert.ok(segmentWeight(true, true) > segmentWeight(true, false));
});

it("layerCoordinates: a parent sits centered over its children", () => {
  const layers = [["r"], ["a", "b", "c"]];
  const segments = [
    ["r", "a"],
    ["r", "b"],
    ["r", "c"],
  ];
  const x = layerCoordinates(layers, segments, new Set());
  close(x.get("a"), 0, "leftmost at 0");
  close(x.get("b") - x.get("a"), 1, "gap");
  close(x.get("c") - x.get("b"), 1, "gap");
  close(x.get("r"), x.get("b"), "centered");
});

it("layerCoordinates: a long edge's virtual nodes line up", () => {
  const layers = [["a"], ["b", "v1"], ["c", "v2"], ["d"]];
  const segments = [
    ["a", "b"],
    ["b", "c"],
    ["c", "d"],
    ["a", "v1"],
    ["v1", "v2"],
    ["v2", "d"],
  ];
  const x = layerCoordinates(layers, segments, new Set(["v1", "v2"]));
  close(x.get("v1"), x.get("v2"), "nearly straight", 0.1);
  assert.ok(x.get("v1") - x.get("b") >= layerGap(false, true) - 1e-9);
});

it("weakComponents: groups nodes joined in either direction", () => {
  assert.deepStrictEqual(
    weakComponents(["a", "b", "c", "d", "e"], [e("b", "a"), e("c", "d")]),
    [["a", "b"], ["c", "d"], ["e"]],
  );
});

it("layeredLayout: layers, reversed cycle edges, and bends through virtual nodes", () => {
  const ids = ["a", "b", "c", "d"];
  const edges = [
    e("a", "b"),
    e("b", "c"),
    e("c", "d"),
    e("a", "d"),
    e("d", "b"),
    e("c", "c"),
  ];
  const out = layeredLayout(ids, edges);
  const layer = id => out.nodes.get(id)[1];
  assert.deepStrictEqual(
    ids.map(layer),
    [0, 1, 2, 3],
    "layers by longest path",
  );
  assert.strictEqual(out.depth, 4);
  assert.deepStrictEqual(out.reversed, [
    false,
    false,
    false,
    false,
    true,
    false,
  ]);
  // The long edge bends through a virtual node in each layer between.
  assert.strictEqual(out.edges[3].length, 4);
  // Every edge runs from its source to its target, reversed ones included.
  assert.deepStrictEqual(out.edges[3][0], out.nodes.get("a"));
  assert.deepStrictEqual(out.edges[3][3], out.nodes.get("d"));
  assert.deepStrictEqual(out.edges[4][0], out.nodes.get("d"));
  assert.deepStrictEqual(out.edges[4].at(-1), out.nodes.get("b"));
  assert.strictEqual(out.edges[5], null, "a loop has no bends");
});

it("layeredLayout: parts side by side, lone nodes in rows after the last layer", () => {
  const out = layeredLayout(
    ["a", "b", "c", "d", "x", "y"],
    [e("a", "b"), e("c", "d")],
  );
  const [ax] = out.nodes.get("a");
  const [cx] = out.nodes.get("c");
  assert.ok(cx - ax >= 1.5, "the second part sits beside the first");
  assert.strictEqual(out.nodes.get("x")[1], 2, "after the last layer");
  assert.strictEqual(out.nodes.get("y")[1], 2);
  assert.ok(out.nodes.get("y")[0] > out.nodes.get("x")[0]);
});

it("layeredLayout: given layers are kept, and an upward edge runs up", () => {
  const layers = new Map([
    ["r", 0],
    ["s", 0],
    ["x", 1],
    ["lone", 0],
  ]);
  const out = layeredLayout(
    ["r", "s", "x", "lone"],
    [e("r", "x"), e("s", "x"), e("x", "r")],
    layers,
  );
  assert.strictEqual(out.nodes.get("lone")[1], 0, "no rows for lone nodes");
  assert.deepStrictEqual(out.reversed, [false, false, false]);
  const [rx] = out.nodes.get("r");
  const [sx] = out.nodes.get("s");
  close(out.nodes.get("x")[0], (rx + sx) / 2, "shared child centered");
  assert.deepStrictEqual(out.edges[2][0], out.nodes.get("x"));
});

it("orientLayerPoint: maps layer space for each direction", () => {
  assert.deepStrictEqual(orientLayerPoint([2, 3], "down", 2), [2, 6]);
  assert.deepStrictEqual(orientLayerPoint([2, 3], "up", 2), [2, -6]);
  assert.deepStrictEqual(orientLayerPoint([2, 3], "right", 2), [6, 2]);
  assert.deepStrictEqual(orientLayerPoint([2, 3], "left", 2), [-6, 2]);
});

it("layerCurvePoints: passes through each bend, leaving along the layers", () => {
  const bends = [
    [0, 0],
    [2, 1],
    [2, 2],
  ];
  const curve = layerCurvePoints(bends, 4);
  assert.strictEqual(curve.length, 9);
  assert.deepStrictEqual(curve[0], [0, 0]);
  assert.deepStrictEqual(curve[4], [2, 1]);
  assert.deepStrictEqual(curve[8], [2, 2]);
  // It leaves its first bend along the layer axis.
  const [x, l] = layerCurvePoints(bends, 100)[1];
  assert.ok(x < l / 10);
  assert.deepStrictEqual(layerCurvePoints([[1, 1]]), [[1, 1]]);
});
