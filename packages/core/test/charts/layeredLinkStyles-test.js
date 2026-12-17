import assert from "node:assert";
import {it} from "vitest";

import {
  isRoutedStyle,
  layerSplinePoints,
  layerSplineSegments,
  LINK_STYLES,
  linkStyleOf,
  splineBends,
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
  // At least 8 samples a segment, more on one longer than 64px.
  assert.ok(points.length > 1 + 3 * 8);
  const short = layerSplinePoints(
    [
      [0, 0],
      [10, 40],
    ],
    "x",
    {},
    8,
  );
  assert.strictEqual(short.length, 1 + 8);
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

it("splineBends: only the bends that steer clear of a node", () => {
  const bends = [
    [0, 0],
    [0, 100],
    [0, 200],
    [0, 300],
    [100, 400],
  ];
  // Nothing in the way: one curve from end to end.
  assert.deepStrictEqual(splineBends(bends, "x", []), [
    [0, 0],
    [100, 400],
  ]);
  // A node where that curve runs keeps the bend nearest it.
  const kept = [
    [0, 0],
    [0, 200],
    [100, 400],
  ];
  const circle = {x: 50, y: 200, dx: 10, dy: 10, round: true};
  assert.deepStrictEqual(splineBends(bends, "x", [circle]), kept);
  const box = {x: 50, y: 200, dx: 30, dy: 4, round: false};
  assert.deepStrictEqual(splineBends(bends, "x", [box]), kept);
  // Running right, the layers spread across y.
  const right = bends.map(([x, y]) => [y, x]);
  assert.deepStrictEqual(
    splineBends(right, "y", [{...circle, x: 200, y: 50}]),
    kept.map(([x, y]) => [y, x]),
  );
  // A node beside the curve, past the margin, is no obstacle.
  assert.deepStrictEqual(
    splineBends(bends, "x", [{x: 100, y: 100, dx: 10, dy: 10, round: true}]),
    [
      [0, 0],
      [100, 400],
    ],
  );
  // A link between neighboring layers has no bends to leave out.
  assert.deepStrictEqual(
    splineBends(
      [
        [0, 0],
        [50, 100],
      ],
      "x",
      [circle],
    ),
    [
      [0, 0],
      [50, 100],
    ],
  );
});

it("splineBends: every bend kept when none clears the way", () => {
  const bends = [
    [0, 0],
    [0, 100],
    [0, 200],
    [0, 300],
  ];
  // Nodes over the whole straight line: no curve clears them.
  const wall = [100, 200].map(y => ({x: 0, y, dx: 5, dy: 5, round: true}));
  assert.deepStrictEqual(splineBends(bends, "x", wall), bends);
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
  // The S-curve between the outlines, its controls halfway between them:
  // its middle sample is midway between them.
  const curve = points.slice(1, -1);
  const middle = curve[(curve.length - 1) / 2];
  close(middle[1], 45);
  close(middle[0], 40);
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
