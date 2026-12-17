import assert from "node:assert";
import {it} from "vitest";

import {
  assignTracks,
  dropStraightPoints,
  freeStretch,
  groupRadius,
  jogsOverlap,
  layerStep,
  roundCorners,
  routeLayeredEdges,
  STEP_TRACK_CLEARANCE,
  STEP_TRACK_PITCH,
  straightenColumns,
  straightenSteps,
  straightRuns,
  trackCost,
  trackGroups,
  trackPositions,
} from "../../internal.ts";

/**
    Flowchart routes through a layered graph's layers: straight stems out
    of and into the nodes, jogs across in the gaps between layers on
    tracks that keep apart, shared stems for a node's fan-out and fan-in,
    and rounded corners.
*/

const end = (key, across, along, reach = 0) => ({key, across, along, reach});
const piece = (edge, lo, hi, index = 0) => ({edge, index, lo, hi});
const group = (lo, hi) => {
  const all = [...lo, ...hi];
  return {pieces: [], lo, hi, span: [Math.min(...all), Math.max(...all)]};
};
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const closePoint = (p, q, eps = 1e-6) =>
  close(p[0], q[0], eps) && close(p[1], q[1], eps);

it("trackGroups: a node's fan-out, else a node's fan-in, else on its own", () => {
  const P = end("n\u0000P", 0, 0);
  const Q = end("n\u0000Q", 20, 0);
  const R = end("n\u0000R", 60, 0);
  const A = end("n\u0000A", -10, 100);
  const B = end("n\u0000B", 10, 100);
  const C = end("n\u0000C", 70, 100);
  const groups = trackGroups([
    piece(0, P, A),
    piece(1, P, B),
    piece(2, Q, B),
    piece(3, R, C),
  ]);
  assert.strictEqual(groups.length, 3);
  const [fanOut, fanIn, alone] = groups;
  assert.deepStrictEqual(
    fanOut.pieces.map(p => p.edge),
    [0, 1],
  );
  assert.deepStrictEqual(fanOut.lo, [0]);
  assert.deepStrictEqual(fanOut.hi, [-10, 10]);
  assert.deepStrictEqual(fanOut.span, [-10, 10]);
  // Q's piece reaches B, which P's fan-out also reaches.
  assert.deepStrictEqual(
    fanIn.pieces.map(p => p.edge),
    [2],
  );
  assert.deepStrictEqual(fanIn.span, [10, 20]);
  assert.deepStrictEqual(alone.span, [60, 70]);
});

it("jogsOverlap: within the gap given", () => {
  const a = group([0], [10]);
  const b = group([12], [20]);
  assert.strictEqual(jogsOverlap(a, b, 1), false);
  assert.strictEqual(jogsOverlap(a, b, 3), true);
  assert.strictEqual(jogsOverlap(b, a, 3), true);
});

it("trackCost: the stems one group's jog crosses when it runs nearer lo", () => {
  const g = group([0], [20]);
  const h = group([10], [30]);
  // g first: its stem down at 20 crosses h's jog, h's stem up at 10 crosses g's.
  assert.strictEqual(trackCost(g, h), 2);
  assert.strictEqual(trackCost(h, g), 0);
  // A stem that meets the other group's own stem joins it.
  assert.strictEqual(trackCost(group([0], [20]), group([30], [20, 40])), 0);
});

it("assignTracks: overlapping jogs apart, in the order that crosses less", () => {
  const g = group([0], [20]);
  const h = group([10], [30]);
  const apart = group([100], [120]);
  const straight = group([200], [200]);
  const {tracks, count} = assignTracks([g, h, apart, straight], 1);
  assert.strictEqual(count, 2);
  assert.deepStrictEqual(tracks, [1, 0, 0, -1]);
  assert.deepStrictEqual(assignTracks([straight], 1), {
    tracks: [-1],
    count: 0,
  });
});

it("trackPositions: spread through the gap, clear of the nodes", () => {
  assert.deepStrictEqual(trackPositions(0, 100, 1), [50]);
  assert.deepStrictEqual(trackPositions(0, 100, 3), [25, 50, 75]);
  assert.deepStrictEqual(trackPositions(0, 100, 1, {lo: 10, hi: 30}), [40]);
  // Nodes that fill the gap: the whole gap.
  assert.deepStrictEqual(trackPositions(0, 100, 1, {lo: 60, hi: 60}), [50]);
  assert.deepStrictEqual(trackPositions(0, 100, 0), []);
});

it("trackPositions: a pitch packs them about the middle, while they fit", () => {
  assert.deepStrictEqual(
    trackPositions(0, 100, 3, {lo: 10, hi: 10}, 10),
    [40, 50, 60],
  );
  assert.deepStrictEqual(trackPositions(0, 100, 2, undefined, 10), [45, 55]);
  // Too many to fit 10 apart in the 20px left: spread through it.
  assert.deepStrictEqual(
    trackPositions(0, 40, 3, {lo: 10, hi: 10}, 10),
    [15, 20, 25],
  );
});

it("groupRadius: no more than half a jog, or than the stems leave room for", () => {
  const P = end("n\u0000P", 50, 0, 10);
  const g = {
    pieces: [
      piece(0, P, end("n\u0000A", 40, 100, 10)),
      piece(1, P, end("n\u0000B", 90, 100, 10)),
    ],
  };
  assert.strictEqual(groupRadius(g, 50, 8), 5);
  assert.strictEqual(groupRadius(g, 50, 4), 4);
  // A real node keeps half its stem straight; a virtual node doesn't.
  const wide = {pieces: [piece(0, P, end("n\u0000A", 0, 100, 10))]};
  assert.strictEqual(groupRadius(wide, 20, 50), 5);
  const virtual = {
    pieces: [
      piece(0, end("v\u00000\u00001", 50, 0), end("v\u00000\u00002", 0, 100)),
    ],
  };
  assert.strictEqual(groupRadius(virtual, 20, 50), 20);
  // A straight piece doesn't limit it.
  const straight = {pieces: [piece(0, P, end("n\u0000A", 50, 100, 10))]};
  assert.strictEqual(groupRadius(straight, 50, 8), 8);
});

it("roundCorners: a quarter circle at each square corner", () => {
  const out = roundCorners(
    [
      [0, 0],
      [0, 10],
      [10, 10],
    ],
    [0, 4, 0],
    2,
  );
  assert.strictEqual(out.length, 5);
  assert.deepStrictEqual(out[0], [0, 0]);
  assert.ok(closePoint(out[1], [0, 6]));
  assert.ok(closePoint(out[2], [4 - 4 * Math.SQRT1_2, 6 + 4 * Math.SQRT1_2]));
  assert.ok(closePoint(out[3], [4, 10]));
  assert.deepStrictEqual(out[4], [10, 10]);
  // Every arc point is the radius from the arc's center.
  for (const p of out.slice(1, 4))
    assert.ok(close(Math.hypot(p[0] - 4, p[1] - 6), 4));
  // A radius past an end segment's length is cut to it.
  const big = roundCorners(
    [
      [0, 0],
      [0, 10],
      [10, 10],
    ],
    [0, 20, 0],
    2,
  );
  assert.ok(closePoint(big[1], [0, 0]));
  // A corner that isn't square, or has no radius, stays sharp.
  const slant = [
    [0, 0],
    [0, 10],
    [10, 20],
  ];
  assert.deepStrictEqual(roundCorners(slant, [0, 4, 0]), slant);
  assert.deepStrictEqual(roundCorners(slant.slice(0, 1), [0]), [[0, 0]]);
});

it("dropStraightPoints: drops points along a line and repeats", () => {
  const {points, radii} = dropStraightPoints(
    [
      [0, 0],
      [0, 5],
      [0, 10],
      [5, 10],
      [5, 10],
    ],
    [0, 0, 3, 3, 0],
  );
  assert.deepStrictEqual(points, [
    [0, 0],
    [0, 10],
    [5, 10],
  ]);
  assert.deepStrictEqual(radii, [0, 3, 3]);
});

it("straightenColumns: small steps between virtual nodes run straight", () => {
  assert.deepStrictEqual(
    straightenColumns(
      [
        [0, 0],
        [3, 1],
        [4, 2],
        [30, 3],
        [32, 4],
        [50, 5],
      ],
      8,
    ),
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [30, 3],
      [30, 4],
      [50, 5],
    ],
  );
  // Virtual nodes just off the target's column take it.
  assert.deepStrictEqual(
    straightenColumns(
      [
        [0, 0],
        [20, 1],
        [46, 2],
        [50, 3],
      ],
      8,
    ),
    [
      [0, 0],
      [20, 1],
      [50, 2],
      [50, 3],
    ],
  );
  // The ends never move.
  const two = [
    [0, 0],
    [3, 1],
  ];
  assert.deepStrictEqual(straightenColumns(two, 8), two);
});

it("straightRuns: between the corners, clear of the nodes", () => {
  const runs = straightRuns(
    [
      [0, 0],
      [0, 10],
      [10, 10],
    ],
    [0, 4, 0],
    {sourceReach: 2, targetReach: 3},
  );
  assert.deepStrictEqual(runs, [
    {from: [0, 2], to: [0, 6]},
    {from: [4, 10], to: [7, 10]},
  ]);
  // A run the nodes cover, or one off the axes, is left out.
  assert.deepStrictEqual(
    straightRuns(
      [
        [0, 0],
        [0, 4],
      ],
      [0, 0],
      {sourceReach: 2, targetReach: 2},
    ),
    [],
  );
  assert.deepStrictEqual(
    straightRuns(
      [
        [0, 0],
        [3, 4],
      ],
      [0, 0],
      {},
    ),
    [],
  );
});

it("freeStretch: the longest stretch no other run lies along", () => {
  const run = {from: [0, 0], to: [0, 10]};
  const others = [
    {from: [0, 2], to: [0, 4]},
    {from: [5, 0], to: [5, 10]},
    {from: [0, 6], to: [1, 6]},
  ];
  assert.deepStrictEqual(freeStretch(run, others), {from: [0, 4], to: [0, 10]});
  // Running the other way.
  assert.deepStrictEqual(freeStretch({from: [0, 10], to: [0, 0]}, others), {
    from: [0, 10],
    to: [0, 4],
  });
  assert.strictEqual(freeStretch(run, [{from: [0, -1], to: [0, 11]}]), null);
  assert.deepStrictEqual(freeStretch(run, []), run);
});

it("routeLayeredEdges: a fan-out shares its stem, then splits in the gap", () => {
  const P = [50, 0];
  const routes = routeLayeredEdges(
    [
      {
        points: [P, [0, 100]],
        source: "P",
        target: "A",
        sourceReach: 10,
        targetReach: 10,
      },
      {
        points: [P, [100, 100]],
        source: "P",
        target: "B",
        sourceReach: 10,
        targetReach: 10,
      },
    ],
    "x",
  );
  const [a, b] = routes;
  for (const r of routes) {
    assert.deepStrictEqual(r.points[0], P);
    // Straight out of P to the first corner, 15 (0.15 of the gap) short of
    // the jog at 50.
    assert.deepStrictEqual(r.points[1], [50, 35]);
    // Every point squares to the route's runs or lies on a corner's arc.
    for (const [x, y] of r.points)
      assert.ok(x === 50 || x === r.points.at(-1)[0] || (y >= 35 && y <= 65));
  }
  assert.deepStrictEqual(a.points.at(-1), [0, 100]);
  assert.deepStrictEqual(a.points.at(-2), [0, 65]);
  assert.deepStrictEqual(b.points.at(-1), [100, 100]);
  assert.strictEqual(a.stems.source, b.stems.source);
  assert.strictEqual(a.stems.source, "P\u0000+");
  assert.strictEqual(a.stems.target, "A\u0000-");
  // Each label sits on the longest stretch the other edge doesn't share:
  // P→A's drop into A (65 to 90), longer than its jog (35 to 15).
  assert.ok(close(a.label.x, 0) && close(a.label.y, 77.5));
  assert.ok(close(a.label.angle, Math.PI / 2));
});

it("straightenSteps: steps under 15% of the layer step, and under 8px, taken out", () => {
  const bends = [
    [0, 0],
    [50, 40],
    [55, 80],
    [50, 120],
  ];
  // 15% of 40 is 6: the 5px steps go.
  assert.deepStrictEqual(straightenSteps(bends), [
    [0, 0],
    [50, 40],
    [50, 80],
    [50, 120],
  ]);
  // With wide layers, no more than 8px.
  const wide = [
    [0, 0],
    [50, 100],
    [59, 200],
    [59, 300],
  ];
  assert.deepStrictEqual(straightenSteps(wide), wide);
  assert.deepStrictEqual(straightenSteps(wide, 0.5), wide);
  assert.deepStrictEqual(straightenSteps(bends, 0), bends);
});

it("routeLayeredEdges: square corners, not rounded", () => {
  const P = [50, 0];
  const edges = [
    {points: [P, [0, 100]], source: "P", target: "A", sourceReach: 10},
    {points: [P, [100, 100]], source: "P", target: "B", sourceReach: 10},
  ];
  const rounded = routeLayeredEdges(edges, "x");
  const square = routeLayeredEdges(edges, "x", undefined, true);
  // Down to the jog at 55 (halfway from P's outline to the targets), across, and down into the target.
  assert.deepStrictEqual(square[0].points, [P, [50, 55], [0, 55], [0, 100]]);
  assert.deepStrictEqual(square[1].points, [
    P,
    [50, 55],
    [100, 55],
    [100, 100],
  ]);
  assert.ok(rounded[0].points.length > square[0].points.length);
  assert.deepStrictEqual(square[0].stems, rounded[0].stems);
  // The label sits on its longest free run, the jog, which runs the
  // whole way to each square corner (50 long, past the 45 long drop).
  assert.ok(close(square[0].label.x, 25) && close(square[0].label.y, 55));
});

it("routeLayeredEdges: square routes pack their tracks closer", () => {
  const edges = [
    {
      points: [
        [0, 0],
        [100, 100],
      ],
      source: "a",
      target: "b",
    },
    {
      points: [
        [10, 0],
        [110, 100],
      ],
      source: "c",
      target: "d",
    },
  ];
  // Where each route runs across the gap.
  const jogs = routes =>
    routes.map(({points}) => {
      const k = points.findIndex(
        (p, i) => i && points[i + 1] && p[1] === points[i + 1][1],
      );
      return points[k][1];
    });
  // Rounded: spread through the gap, a third of it apart.
  const rounded = jogs(routeLayeredEdges(edges, "x"));
  assert.ok(close(rounded[0], 200 / 3) && close(rounded[1], 100 / 3));
  // Square: STEP_TRACK_PITCH apart about the middle.
  assert.deepStrictEqual(jogs(routeLayeredEdges(edges, "x", undefined, true)), [
    50 + STEP_TRACK_PITCH / 2,
    50 - STEP_TRACK_PITCH / 2,
  ]);
  // Jogs further apart than STEP_TRACK_CLEARANCE share a track when square,
  // though a rounded route keeps twice its corner radius between them.
  const apart = [
    {
      points: [
        [0, 0],
        [40, 100],
      ],
      source: "a",
      target: "b",
    },
    {
      points: [
        [40 + STEP_TRACK_CLEARANCE + 1, 0],
        [100, 100],
      ],
      source: "c",
      target: "d",
    },
  ];
  const [p, q] = jogs(routeLayeredEdges(apart, "x", undefined, true));
  assert.strictEqual(p, q);
  const [r, s] = jogs(routeLayeredEdges(apart, "x"));
  assert.notStrictEqual(r, s);
});

it("routeLayeredEdges: a fan-in joins one stem into its node", () => {
  const routes = routeLayeredEdges(
    [
      {
        points: [
          [0, 0],
          [50, 100],
        ],
        source: "A",
        target: "C",
      },
      {
        points: [
          [100, 0],
          [50, 100],
        ],
        source: "B",
        target: "C",
      },
    ],
    "x",
  );
  assert.strictEqual(routes[0].stems.target, routes[1].stems.target);
  const jog = r => r.points.find(p => p[0] > 0 && p[0] < 50 && p[1] === 50);
  assert.ok(jog(routes[0]), "A's jog at the middle of the gap");
  assert.deepStrictEqual(routes[0].points.at(-2), [50, 65]);
  assert.deepStrictEqual(routes[1].points.at(-2), [50, 65]);
});

it("routeLayeredEdges: overlapping jogs take different tracks", () => {
  const [pq, rs] = routeLayeredEdges(
    [
      {
        points: [
          [0, 0],
          [60, 90],
        ],
        source: "P",
        target: "Q",
      },
      {
        points: [
          [40, 0],
          [100, 90],
        ],
        source: "R",
        target: "S",
      },
    ],
    "x",
  );
  const jogsAt = (r, [x0, x1], level) =>
    r.points.some(([x, y]) => x > x0 && x < x1 && close(y, level));
  // R→S nearer the top, so neither stem crosses the other's jog.
  assert.ok(jogsAt(pq, [0, 60], 60), JSON.stringify(pq.points));
  assert.ok(jogsAt(rs, [40, 100], 30), JSON.stringify(rs.points));
});

it("routeLayeredEdges: a long edge runs straight through its layers", () => {
  const [long] = routeLayeredEdges(
    [
      {
        points: [
          [0, 0],
          [2, 100],
          [1, 200],
          [0, 300],
        ],
        source: "P",
        target: "T",
      },
    ],
    "x",
  );
  assert.deepStrictEqual(long.points, [
    [0, 0],
    [0, 300],
  ]);
  assert.ok(close(long.label.y, 150) && close(long.label.angle, Math.PI / 2));
});

it("routeLayeredEdges: layers running across the chart, and upward edges", () => {
  const [right] = routeLayeredEdges(
    [
      {
        points: [
          [0, 50],
          [100, 0],
        ],
        source: "P",
        target: "A",
      },
    ],
    "y",
  );
  assert.deepStrictEqual(right.points[0], [0, 50]);
  assert.deepStrictEqual(right.points[1], [35, 50]);
  assert.deepStrictEqual(right.points.at(-2), [65, 0]);
  assert.deepStrictEqual(right.points.at(-1), [100, 0]);
  // An edge that runs back up reaches its target from below.
  const [up] = routeLayeredEdges(
    [
      {
        points: [
          [0, 100],
          [50, 0],
        ],
        source: "P",
        target: "A",
      },
    ],
    "x",
  );
  assert.strictEqual(up.stems.source, "P\u0000-");
  assert.strictEqual(up.stems.target, "A\u0000+");
  assert.deepStrictEqual(up.points[1], [0, 65]);
});

it("layerStep: the closest two bends come along the layers", () => {
  assert.strictEqual(
    layerStep([
      [0, 0],
      [5, 80],
      [5, 160],
      [9, 360],
    ]),
    80,
  );
  assert.strictEqual(layerStep([[0, 0]]), 0);
});

it("routeLayeredEdges: corners and track clearance scale with the gap", () => {
  const route = gap =>
    routeLayeredEdges(
      [
        {
          points: [
            [100, 0],
            [0, gap],
          ],
          source: "P",
          target: "A",
        },
      ],
      "x",
    )[0].points;
  // A corner 0.15 of the gap across: 9 in a 60px gap, 15 in a 100px one…
  assert.deepStrictEqual(route(60)[1], [100, 21]);
  assert.deepStrictEqual(route(100)[1], [100, 35]);
  // …and no more than 16, however wide the gap.
  assert.deepStrictEqual(route(200)[1], [100, 84]);
  assert.deepStrictEqual(route(400)[1], [100, 184]);
  // A smaller share rounds tighter.
  const tight = routeLayeredEdges(
    [
      {
        points: [
          [100, 0],
          [0, 100],
        ],
        source: "P",
        target: "A",
      },
    ],
    "x",
    0.05,
  )[0].points;
  assert.deepStrictEqual(tight[1], [100, 45]);
  // Jogs within twice the radius of each other take separate tracks.
  const near = (gap, from) =>
    routeLayeredEdges(
      [
        {
          points: [
            [0, 0],
            [40, gap],
          ],
          source: "P",
          target: "Q",
        },
        {
          points: [
            [from, 0],
            [from + 40, gap],
          ],
          source: "R",
          target: "S",
        },
      ],
      "x",
    ).map(r => {
      const k = r.points.findIndex(
        (p, j) =>
          j && p[1] === r.points[j - 1][1] && p[0] !== r.points[j - 1][0],
      );
      return r.points[k][1];
    });
  // 100px gap: radius 15, clearance 30, so jogs 25 apart separate…
  const [a, b] = near(100, 65);
  assert.notStrictEqual(a, b);
  // …and jogs 35 apart share a track.
  const [c, d] = near(100, 75);
  assert.strictEqual(c, d);
  // 400px gap: radius 16 (capped), clearance 32, so jogs 35 apart share…
  const [e, f] = near(400, 75);
  assert.strictEqual(e, f);
  // …and jogs 30 apart don't.
  const [g, h] = near(400, 70);
  assert.notStrictEqual(g, h);
});
