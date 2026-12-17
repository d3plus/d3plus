import assert from "node:assert";
import {it} from "vitest";

import {
  isRoutedStyle,
  layerSplinePoints,
  layerSplineSegments,
  LINK_STYLES,
  linkStyleOf,
  straightLinkPoints,
} from "../../internal.ts";

/**
    How a layered layout's links are drawn (`linkStyle`): a smooth spline
    through each link's bends, or straight segments between them.
*/

const close = (a, b, message) =>
  assert.ok(Math.abs(a - b) < 1e-9, message ?? `${a} ≈ ${b}`);

/** The cross product of `b - a` and `c - b`: 0 when the three are in line. */
const cross = (a, b, c) =>
  (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

it("linkStyleOf: one of the four styles, else spline", () => {
  assert.deepStrictEqual(LINK_STYLES, [
    "spline",
    "orthogonal",
    "step",
    "straight",
  ]);
  for (const style of LINK_STYLES)
    assert.strictEqual(linkStyleOf(style), style);
  assert.strictEqual(linkStyleOf("wavy"), "spline");
  assert.strictEqual(linkStyleOf(undefined), "spline");
});

it("isRoutedStyle: only orthogonal and step are routed", () => {
  assert.deepStrictEqual(LINK_STYLES.filter(isRoutedStyle), [
    "orthogonal",
    "step",
  ]);
});

it("layerSplineSegments: between neighboring layers, a tree's S-curve", () => {
  // Layers running down: control points halfway, square to the layers.
  assert.deepStrictEqual(
    layerSplineSegments(
      [
        [0, 0],
        [80, 100],
      ],
      "x",
    ),
    [
      [
        [0, 0],
        [0, 50],
        [80, 50],
        [80, 100],
      ],
    ],
  );
  // Layers running right.
  assert.deepStrictEqual(
    layerSplineSegments(
      [
        [0, 0],
        [100, 80],
      ],
      "y",
    ),
    [
      [
        [0, 0],
        [50, 0],
        [50, 80],
        [100, 80],
      ],
    ],
  );
  // Running back up, the controls still sit square to the layers.
  const [[, c1, c2]] = layerSplineSegments(
    [
      [0, 100],
      [40, 0],
    ],
    "x",
  );
  assert.deepStrictEqual(
    [c1, c2],
    [
      [0, 50],
      [40, 50],
    ],
  );
  assert.deepStrictEqual(layerSplineSegments([[0, 0]], "x"), []);
});

it("layerSplineSegments: through several layers, one smooth curve", () => {
  const bends = [
    [0, 0],
    [40, 100],
    [80, 200],
    [120, 300],
  ];
  const segments = layerSplineSegments(bends, "x");
  assert.strictEqual(segments.length, 3);
  // Square to the layers at each end.
  assert.strictEqual(segments[0][1][0], 0);
  assert.strictEqual(segments[2][2][0], 120);
  segments.forEach((s, k) => {
    assert.deepStrictEqual(s[0], bends[k]);
    assert.deepStrictEqual(s[3], bends[k + 1]);
  });
  // At each bend between, the curve runs on in one direction, and doesn't
  // straighten to the layers' direction: it keeps the slope of its bends.
  for (const k of [1, 2]) {
    const before = segments[k - 1][2];
    const after = segments[k][1];
    close(cross(before, bends[k], after), 0, `bend ${k} is smooth`);
    const slope = (after[0] - bends[k][0]) / (after[1] - bends[k][1]);
    close(slope, 0.4, `bend ${k} keeps its slope`);
  }
});

it("layerSplineSegments: square only where the curve turns back", () => {
  const segments = layerSplineSegments(
    [
      [0, 0],
      [60, 100],
      [0, 200],
    ],
    "x",
  );
  // The bend is the curve's farthest point across: it runs square there.
  assert.strictEqual(segments[0][2][0], 60);
  assert.strictEqual(segments[1][1][0], 60);
  // A bend in line with a straight run before it starts its turn there.
  const run = layerSplineSegments(
    [
      [0, 0],
      [0, 100],
      [0, 200],
      [90, 300],
    ],
    "x",
  );
  assert.ok(
    run[0].every(([x]) => x === 0),
    "the straight run stays straight",
  );
  assert.strictEqual(run[1][2][0], 0);
});

it("layerSplineSegments: a stretch along one layer is a straight segment", () => {
  const [flat] = layerSplineSegments(
    [
      [0, 50],
      [80, 50],
    ],
    "x",
  );
  assert.deepStrictEqual(flat, [
    [0, 50],
    [0, 50],
    [80, 50],
    [80, 50],
  ]);
});

it("layerSplinePoints: sampled, never swinging past its bends", () => {
  const bends = [
    [0, 0],
    [10, 100],
    [100, 200],
    [110, 300],
  ];
  const points = layerSplinePoints(bends, "x", {}, 8);
  assert.strictEqual(points.length, 1 + 3 * 8);
  assert.deepStrictEqual(points[0], [0, 0]);
  close(points.at(-1)[0], 110);
  close(points.at(-1)[1], 300);
  // Monotone: across, it only moves one way, as its bends do.
  for (let k = 1; k < points.length; k++) {
    assert.ok(points[k][0] >= points[k - 1][0] - 1e-9);
    assert.ok(points[k][1] > points[k - 1][1]);
  }
  assert.deepStrictEqual(layerSplinePoints([[3, 4]], "x"), [[3, 4]]);
});

it("layerSplinePoints: small steps between bends straightened, as a route's are", () => {
  // Steps 5px across in 100px layers (under 8px) are taken out: the link
  // sweeps from its source to the column it runs in, and on into its
  // target, square to the layers at each end.
  const bends = [
    [0, 0],
    [100, 100],
    [105, 200],
    [100, 300],
    [96, 400],
    [40, 500],
  ];
  const points = layerSplinePoints(bends, "x", {}, 6);
  const middle = points.slice(6, 6 * 4 + 1);
  assert.ok(
    middle.every(([x]) => Math.abs(x - 100) < 1e-9),
    JSON.stringify(middle),
  );
  // Across, it moves one way out of its source, then one way into its
  // target: no bump between.
  const xs = points.map(([x]) => x);
  const peak = xs.indexOf(Math.max(...xs));
  for (let k = 1; k <= peak; k++) assert.ok(xs[k] >= xs[k - 1] - 1e-9);
  for (let k = peak + 1; k < xs.length; k++)
    assert.ok(xs[k] <= xs[k - 1] + 1e-9);
  // Wider steps stay.
  const wide = layerSplinePoints(
    [
      [0, 0],
      [0, 100],
      [20, 200],
    ],
    "x",
    {},
    4,
  );
  close(wide.at(-1)[0], 20);
  assert.ok(wide.slice(1, 4).every(([x]) => x === 0));
});

it("layerSplinePoints: from each node's outline, a stub to its center", () => {
  const points = layerSplinePoints(
    [
      [0, 0],
      [80, 100],
    ],
    "x",
    {source: 10, target: 20},
    4,
  );
  // The center, the outline, the curve, the outline, the center.
  assert.deepStrictEqual(points[0], [0, 0]);
  assert.deepStrictEqual(points[1], [0, 10]);
  assert.deepStrictEqual(points.at(-2), [80, 80]);
  assert.deepStrictEqual(points.at(-1), [80, 100]);
  assert.strictEqual(points.length, 2 + 1 + 4);
  // The S-curve between the outlines, its controls halfway between them.
  close(points[3][1], 45);
  close(points[3][0], 40);
  // A reach longer than the gap stops 45% of the way, and running left,
  // the stubs run along x.
  const left = layerSplinePoints(
    [
      [100, 0],
      [0, 40],
    ],
    "y",
    {source: 80},
    2,
  );
  assert.deepStrictEqual(left[1], [55, 0]);
  assert.deepStrictEqual(left.at(-1), [0, 40]);
});

it("straightLinkPoints: straight from bend to bend, in-line bends left out", () => {
  assert.deepStrictEqual(
    straightLinkPoints([
      [0, 0],
      [80, 100],
    ]),
    [
      [0, 0],
      [80, 100],
    ],
  );
  assert.deepStrictEqual(
    straightLinkPoints([
      [0, 0],
      [10, 100],
      [20, 200],
      [80, 300],
    ]),
    [
      [0, 0],
      [20, 200],
      [80, 300],
    ],
  );
  const bends = [
    [0, 0],
    [5, 5],
  ];
  const out = straightLinkPoints(bends);
  out[0][0] = 9;
  assert.strictEqual(bends[0][0], 0, "the bends are left as they were");
});
