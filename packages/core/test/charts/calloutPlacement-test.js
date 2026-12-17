import {it} from "vitest";
import assert from "assert";
import {scaleLinear} from "d3-scale";
import {useJsdom} from "~test/jsdom.js";
import {LinePlot} from "../../index.ts";
import {
  boxGap,
  CALLOUT_DIRECTIONS,
  CALLOUT_DISTANCES,
  calloutSpots,
  CURVE_DISTANCE,
  placeCallouts,
  spotBox,
} from "../../src/charts/features/calloutPlacement.ts";
import {
  connectorCurve,
  CURVE_BOW,
  curvedConnector,
} from "../../src/charts/features/calloutCurve.ts";
import {sceneObstacles} from "../../src/charts/features/annotationObstacles.ts";
import {
  calloutAutoPlaced,
  calloutRowLayout,
  calloutRowNodes,
  calloutRowScene,
  connectorCurves,
} from "../../src/charts/features/calloutScene.ts";
import {
  dropEmptyGroups,
  finishAnnotations,
  isDeferred,
  layoutDeferredAnnotations,
  placeholderGroup,
} from "../../src/charts/features/annotationDeferred.ts";

useJsdom();

// Callouts placed for you: the spots each tries, the costs that pick one,
// priority, keeping a spot across draws, the curved connector, and the
// obstacles read off a drawn scene.

const plot = {x0: 0, y0: 0, x1: 400, y1: 300};
const size = {width: 60, height: 20};
const none = {hard: [], labels: [], soft: [], segments: [], anchors: []};
const overlap = (a, b) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;
const inside = (b, p = plot) =>
  b.x >= p.x0 - 0.5 &&
  b.y >= p.y0 - 0.5 &&
  b.x + b.width <= p.x1 + 0.5 &&
  b.y + b.height <= p.y1 + 0.5;
const covers = (b, [x, y]) =>
  x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;

it("spotBox: the box's nearest side or corner sits `distance` from the anchor", () => {
  const up = spotBox([100, 100], size, -Math.PI / 2, 20);
  assert.deepStrictEqual(up, {x: 70, y: 60, width: 60, height: 20});
  const right = spotBox([100, 100], size, 0, 10);
  assert.deepStrictEqual(right, {x: 110, y: 90, width: 60, height: 20});
  const corner = spotBox([100, 100], size, -Math.PI / 4, 10);
  const d = 10 * Math.SQRT1_2;
  assert.ok(
    Math.abs(corner.x - (100 + d)) < 1e-9,
    "its corner on the diagonal",
  );
  assert.ok(Math.abs(corner.y + corner.height - (100 - d)) < 1e-9);
});

it("boxGap: the distance from a point to a box, 0 inside", () => {
  const box = {x: 10, y: 10, width: 20, height: 10};
  assert.strictEqual(boxGap(box, [15, 15]), 0);
  assert.strictEqual(boxGap(box, [40, 15]), 10);
  assert.strictEqual(boxGap(box, [33, 24]), 5);
});

it("calloutSpots: every direction near to far, moved inside the plot when clamped", () => {
  const all = calloutSpots([200, 150], size, plot);
  assert.strictEqual(
    all.length,
    CALLOUT_DIRECTIONS.length * CALLOUT_DISTANCES.length,
  );
  assert.deepStrictEqual(
    all.slice(0, CALLOUT_DISTANCES.length).map(s => s.box.y + s.box.height),
    CALLOUT_DISTANCES.map(d => 150 - d),
    "straight up first, nearest first",
  );
  // An anchor at the top: the spots above move down into the plot, and
  // those that would then cover the anchor are left out.
  const top = calloutSpots([200, 5], size, plot);
  assert.ok(
    top.every(s => inside(s.box)),
    "all inside the plot",
  );
  assert.ok(
    top.every(s => !covers(s.box, [200, 5])),
    "none over the anchor",
  );
  assert.ok(top.some(s => s.clamped));
  const loose = calloutSpots([200, 5], size, plot, false);
  assert.strictEqual(loose.length, all.length, "unclamped keeps every spot");
  assert.ok(loose.some(s => !inside(s.box)));
});

it("placeCallouts: above the anchor when that is clear", () => {
  const [spot] = placeCallouts([{anchor: [200, 150], size}], none, plot);
  assert.deepStrictEqual(spot.box, {x: 170, y: 114, width: 60, height: 20});
  assert.strictEqual(spot.index, 0);
  assert.strictEqual(spot.curve, false);
});

it("placeCallouts: keeps clear of hard boxes and other anchors, and off the marks", () => {
  const above = {x: 150, y: 80, width: 100, height: 60};
  const [spot] = placeCallouts(
    [{anchor: [200, 150], size}],
    {...none, hard: [above], anchors: [[200, 190]]},
    plot,
  );
  assert.ok(!overlap(spot.box, above), "off the hard box");
  assert.ok(!covers(spot.box, [200, 190]), "off the other anchor");
  const soft = placeCallouts(
    [{anchor: [200, 150], size}],
    {...none, soft: [above]},
    plot,
  )[0];
  assert.ok(!overlap(soft.box, above), "off a mark when there is room");
  const label = placeCallouts(
    [{anchor: [200, 150], size}],
    {...none, labels: [{x: 190, y: 120, width: 20, height: 10}]},
    plot,
  )[0];
  assert.ok(!overlap(label.box, {x: 190, y: 120, width: 20, height: 10}));
});

it("placeCallouts: a line crossing the spot above pushes it elsewhere", () => {
  const line = {x1: 0, y1: 125, x2: 400, y2: 125, line: 0};
  const [spot] = placeCallouts(
    [{anchor: [200, 150], size}],
    {...none, segments: [line]},
    plot,
  );
  assert.ok(
    spot.box.y > 125 || spot.box.y + spot.box.height < 125,
    "the box doesn't straddle the line",
  );
});

it("placeCallouts: callouts keep clear of each other and of their anchors", () => {
  const requests = [100, 120, 140, 160].map(x => ({anchor: [x, 150], size}));
  const placed = placeCallouts(requests, none, plot);
  placed.forEach((a, i) => {
    assert.ok(a, `callout ${i} is placed`);
    assert.ok(inside(a.box));
    requests.forEach(r => assert.ok(!covers(a.box, r.anchor)));
    placed.slice(i + 1).forEach(b => assert.ok(!overlap(a.box, b.box)));
  });
});

it("placeCallouts: the highest priority is placed first; with no room the lowest is dropped", () => {
  const tiny = {x0: 0, y0: 0, x1: 90, y1: 70};
  const requests = [
    {anchor: [45, 35], size, priority: 0},
    {anchor: [46, 36], size, priority: 2},
    {anchor: [44, 34], size, priority: 1},
  ];
  const placed = placeCallouts(requests, none, tiny);
  assert.ok(placed[1], "the top priority is placed");
  assert.strictEqual(placed[0], null, "the lowest gives way");
  assert.deepStrictEqual(
    placeCallouts(requests, none, tiny),
    placed,
    "the same every time",
  );
});

it("placeCallouts: one with no priority is placed first; a prioritized one gives way", () => {
  const tiny = {x0: 0, y0: 0, x1: 90, y1: 70};
  const requests = [
    {anchor: [46, 36], size, priority: 9},
    {anchor: [45, 35], size, priority: 0},
    {anchor: [44, 34], size},
  ];
  const placed = placeCallouts(requests, none, tiny);
  assert.ok(placed[2], "the unset one claims its spot first");
  assert.ok(placed[0], "then the highest priority");
  assert.strictEqual(placed[1], null, "the lowest gives way");
  const alone = placeCallouts([requests[2]], none, tiny)[0];
  assert.deepStrictEqual(placed[2].box, alone.box, "as if placed alone");
});

it("placeCallouts: a spot that covers too much of the chart drops a callout with a priority", () => {
  const blanket = [];
  for (let x = 0; x < 400; x += 20)
    for (let y = 0; y < 300; y += 12)
      blanket.push({x, y, width: 16, height: 8});
  const [spot] = placeCallouts(
    [{anchor: [200, 150], size, priority: 0}],
    {...none, labels: blanket},
    plot,
  );
  assert.strictEqual(spot, null);
  const [drawn] = placeCallouts(
    [{anchor: [200, 150], size}],
    {...none, labels: blanket},
    plot,
  );
  assert.ok(drawn, "one with no priority is drawn anyway");
  assert.ok(inside(drawn.box));
});

it("placeCallouts: a callout with no priority is always drawn, breaking the fewest rules", () => {
  const tiny = {x0: 0, y0: 0, x1: 90, y1: 70};
  const requests = [
    {anchor: [45, 35], size},
    {anchor: [46, 36], size},
    {anchor: [44, 34], size},
  ];
  const placed = placeCallouts(requests, none, tiny);
  assert.ok(placed.every(Boolean), "none is dropped");
  // A hard box over every spot but one: the callout takes that one.
  const walls = [
    {x: 0, y: 0, width: 400, height: 120},
    {x: 0, y: 180, width: 400, height: 120},
    {x: 0, y: 120, width: 150, height: 60},
  ];
  const [spot] = placeCallouts(
    [{anchor: [200, 150], size}],
    {...none, hard: walls},
    plot,
  );
  assert.ok(spot.box.x >= 150 + 4, `clear of the walls (${spot.box.x})`);
});

it("placeCallouts: keeps the spot it held while it stays nearly as good", () => {
  const free = placeCallouts([{anchor: [200, 150], size}], none, plot)[0];
  const right = calloutSpots([200, 150], size, plot).find(
    s => s.direction === CALLOUT_DIRECTIONS.indexOf(0) && s.distance === 16,
  );
  const held = placeCallouts(
    [{anchor: [200, 150], size, previous: right.index}],
    none,
    plot,
  )[0];
  assert.notStrictEqual(free.index, right.index);
  assert.strictEqual(held.index, right.index, "the held spot wins a near tie");
  const blocked = placeCallouts(
    [{anchor: [200, 150], size, previous: right.index}],
    {...none, hard: [right.box]},
    plot,
  )[0];
  assert.notStrictEqual(blocked.index, right.index, "not once it is blocked");
});

it("placeCallouts: a box far from its anchor curves its connector", () => {
  // A wide box around the anchor (a reference label, say) keeps the
  // callout at least 40px away.
  const around = {x: 120, y: 110, width: 160, height: 80};
  const [spot] = placeCallouts(
    [{anchor: [200, 150], size}],
    {...none, hard: [around]},
    plot,
  );
  assert.ok(spot, "placed beyond it");
  assert.ok(!overlap(spot.box, around));
  assert.ok(boxGap(spot.box, [200, 150]) > CURVE_DISTANCE);
  assert.strictEqual(spot.curve, true);
});

it("connectorCurve: bows upward, or rightward for a vertical chord", () => {
  const [from, c1, c2, to] = connectorCurve([0, 0], [90, 0]);
  assert.deepStrictEqual(
    [from, to],
    [
      [0, 0],
      [90, 0],
    ],
  );
  assert.ok(c1[1] < 0 && c2[1] < 0, "above the chord");
  assert.ok(Math.abs(c1[1] + 90 * CURVE_BOW) < 1e-9);
  const back = connectorCurve([90, 0], [0, 0]);
  assert.ok(back[1][1] < 0, "upward whichever way it runs");
  const down = connectorCurve([0, 0], [0, 90]);
  assert.ok(down[1][0] > 0, "a vertical chord bows right");
  assert.strictEqual(connectorCurve([5, 5], [5.5, 5]), null, "ends meet");
});

it("curvedConnector: an arrowhead with its tip at the anchor, or a dot at the standoff", () => {
  const curve = connectorCurve([0, 0], [100, 0]);
  const arrow = curvedConnector(curve, {arrow: true, size: 6, strokeWidth: 1});
  assert.ok(arrow.d.startsWith("M0,0"));
  assert.ok(Math.hypot(arrow.arrow.tip[0] - 100, arrow.arrow.tip[1]) < 0.5);
  assert.ok(
    Math.abs(
      Math.hypot(
        arrow.arrow.tip[0] - arrow.arrow.base[0],
        arrow.arrow.tip[1] - arrow.arrow.base[1],
      ) - 6,
    ) < 0.5,
    "the head is 6px long",
  );
  const dot = curvedConnector(
    curve,
    {arrow: false, size: 6, strokeWidth: 1},
    10,
  );
  assert.strictEqual(dot.arrow, undefined);
  assert.ok(Math.hypot(dot.end[0] - 100, dot.end[1]) > 9, "stops short");
});

it("sceneObstacles: labels, marks, and lines from the marks; text and boxes from the annotations", () => {
  const marks = [
    {
      type: "group",
      key: "g",
      transform: {x: 10, y: 20},
      children: [
        {
          type: "rect",
          key: "bar",
          x: 0,
          y: 0,
          width: 10,
          height: 30,
          datum: {},
        },
        {type: "rect", key: "bar::hit", x: 0, y: 0, width: 99, height: 99},
        {type: "circle", key: "dot", cx: 50, cy: 50, r: 5, datum: {}},
        {
          type: "path",
          key: "series",
          d: "M0,0L100,0",
          paint: {fill: "none", stroke: "red"},
        },
        {
          type: "text",
          key: "lbl",
          x: 0,
          y: 0,
          lines: [{text: "A", x: 0, y: 0, width: 8}],
          font: {size: 10, anchor: "start", baseline: "hanging"},
          transform: {x: 5, y: 5},
        },
      ],
    },
  ];
  const chrome = [
    {type: "rect", key: "c-0-box", x: 1, y: 2, width: 3, height: 4},
    {type: "rect", key: "c-band", x: 0, y: 0, width: 400, height: 300},
    {
      type: "line",
      key: "c-line",
      points: [
        [0, 5],
        [50, 5],
      ],
      curve: "linear",
    },
  ];
  const out = sceneObstacles(marks, chrome);
  assert.deepStrictEqual(out.soft[0], {x: 10, y: 20, width: 10, height: 30});
  assert.deepStrictEqual(out.soft[1], {x: 55, y: 65, width: 10, height: 10});
  assert.strictEqual(out.soft.length, 2, "the hit area is skipped");
  assert.strictEqual(out.labels.length, 1, "the data label");
  assert.deepStrictEqual(out.labels[0], {x: 15, y: 25, width: 8, height: 10});
  assert.deepStrictEqual(out.hard, [{x: 1, y: 2, width: 3, height: 4}]);
  const lines = new Set(out.segments.map(s => s.line));
  assert.strictEqual(lines.size, 2, "the series and the annotation's line");
  assert.ok(out.segments.some(s => s.y1 === 20 && s.y2 === 20));
});

const frame = () => ({
  plot: {x0: 0, y0: 0, x1: 400, y1: 300},
  axes: {
    x: {scale: scaleLinear().domain([0, 100]).range([0, 400])},
    y: {scale: scaleLinear().domain([0, 100]).range([300, 0])},
  },
});

it("calloutAutoPlaced: neither the annotation nor the row sets dx or dy", () => {
  assert.strictEqual(calloutAutoPlaced({shape: "Callout"}, {}), true);
  assert.strictEqual(calloutAutoPlaced({shape: "Callout", dx: 0}, {}), false);
  assert.strictEqual(calloutAutoPlaced({shape: "Callout"}, {dy: 10}), false);
  assert.strictEqual(
    calloutAutoPlaced({shape: "Callout", dy: () => 4}, {}),
    false,
  );
});

it("calloutRowLayout: the anchor, text, and box size; null off the plot or unlabeled", () => {
  const viz = new LinePlot();
  const row = {d: {x: 50, y: 50, label: "Hi"}, i: 0, key: "k"};
  const layout = calloutRowLayout(viz, {shape: "Callout"}, frame(), row);
  assert.deepStrictEqual(layout.anchor, [200, 150]);
  assert.deepStrictEqual(layout.block.lines, ["Hi"]);
  assert.strictEqual(layout.size.width, layout.block.width + 12);
  assert.strictEqual(
    calloutRowLayout(viz, {shape: "Callout"}, frame(), {
      ...row,
      d: {x: 500, y: 50, label: "Hi"},
    }),
    null,
  );
  assert.strictEqual(
    calloutRowLayout(viz, {shape: "Callout"}, frame(), {
      ...row,
      d: {x: 5, y: 5},
    }),
    null,
  );
});

/** Every node of a list and the groups inside it. */
const flat = nodes =>
  nodes.flatMap(n => (n.type === "group" ? [n, ...flat(n.children)] : [n]));

it("calloutRowScene: a straight connector, or a curved one, from the box to the anchor", () => {
  const viz = new LinePlot();
  const row = {d: {x: 50, y: 50, label: "Hi"}, i: 0, key: "k"};
  const layout = calloutRowLayout(viz, {shape: "Callout"}, frame(), row);
  const box = {x: 300, y: 20, width: 40, height: 20};
  const straight = calloutRowScene(viz, layout, frame().plot, box);
  assert.deepStrictEqual(
    flat(straight).map(n => n.key),
    ["k-connector", "k-marker", "k-callout-card", "k-box", "k-label"],
  );
  const curved = calloutRowScene(viz, layout, frame().plot, box, true);
  assert.deepStrictEqual(
    flat(curved).map(n => n.key),
    ["k-connector-curve", "k-marker", "k-callout-card", "k-box", "k-label"],
  );
  assert.strictEqual(curved[0].type, "path");
  assert.ok(curved[0].d.includes("C"), "a cubic curve");
  // A fixed callout sits at its dx/dy offset, as before.
  const fixed = calloutRowNodes(viz, {shape: "Callout", dy: -40}, frame(), row);
  const rect = flat(fixed).find(n => n.key === "k-box");
  assert.strictEqual(rect.y + rect.height / 2, 110);
});

it("connectorCurves: true always, false never, auto when placed far away", () => {
  const pick = value => key => (key === "connectorCurve" ? value : undefined);
  assert.strictEqual(connectorCurves(pick(undefined), true), true);
  assert.strictEqual(connectorCurves(pick("auto"), false), false);
  assert.strictEqual(connectorCurves(pick(true), false), true);
  assert.strictEqual(connectorCurves(pick(false), true), false);
});

it("calloutRowNodes: a fixed callout curves its connector with connectorCurve: true", () => {
  const viz = new LinePlot();
  const row = {d: {x: 50, y: 50, label: "Hi"}, i: 0, key: "k"};
  const keys = annotation =>
    calloutRowNodes(viz, annotation, frame(), row).map(n => n.key);
  assert.ok(keys({shape: "Callout", dx: 60, dy: -60}).includes("k-connector"));
  assert.ok(
    keys({shape: "Callout", dx: 60, dy: -60, connectorCurve: true}).includes(
      "k-connector-curve",
    ),
  );
  // Too close to bow: straight.
  assert.ok(
    keys({shape: "Callout", dx: 0, dy: 0, connectorCurve: true}).every(
      k => k !== "k-connector-curve",
    ),
  );
});

it("isDeferred: enclosures, and callouts with a row placed for you", () => {
  assert.strictEqual(isDeferred({shape: "Enclose"}), true);
  assert.strictEqual(isDeferred({shape: "Callout", data: [{x: 1}]}), true);
  assert.strictEqual(
    isDeferred({shape: "Callout", data: [{x: 1}], dx: 10}),
    false,
  );
  assert.strictEqual(
    isDeferred({shape: "Callout", data: [{x: 1, dy: 5}, {x: 2}]}),
    true,
    "one of its rows is placed for you",
  );
  assert.strictEqual(isDeferred({shape: "ReferenceLine", y: 1}), false);
  assert.strictEqual(isDeferred({shape: "Bracket"}), false);
});

it("placeholderGroup and dropEmptyGroups: empty annotation groups leave the scene", () => {
  const a = placeholderGroup("annotation-front-0");
  const b = placeholderGroup("annotation-front-1");
  b.children.push({type: "rect", key: "r", x: 0, y: 0, width: 1, height: 1});
  const other = {type: "group", key: "plot", children: []};
  const nodes = [a, other, b];
  dropEmptyGroups(nodes);
  assert.deepStrictEqual(nodes, [other, b]);
  assert.strictEqual(a.interactive, false);
});

it("layoutDeferredAnnotations: fills each callout's group, placed clear of the marks, inert", () => {
  const viz = new LinePlot();
  const annotation = {
    shape: "Callout",
    data: [
      {x: 50, y: 50, label: "Placed"},
      {x: 20, y: 20, label: "Fixed", dx: 30, dy: 0},
    ],
  };
  const job = {
    annotation,
    key: "annotation-front-0",
    body: placeholderGroup("annotation-front-0"),
    labels: placeholderGroup("annotation-front-0-labels"),
  };
  const mark = {
    type: "rect",
    key: "bar",
    x: 150,
    y: 100,
    width: 100,
    height: 48,
    datum: {},
  };
  layoutDeferredAnnotations(viz, [job], {
    marks: [mark],
    chrome: [],
    frame: frame(),
  });
  const keys = flat(job.body.children).map(n => n.key);
  assert.ok(keys.includes("annotation-front-0-0-box"));
  assert.ok(keys.includes("annotation-front-0-1-box"));
  const placed = flat(job.body.children).find(
    n => n.key === "annotation-front-0-0-box",
  );
  const shared =
    Math.max(
      0,
      Math.min(placed.x + placed.width, 250) - Math.max(placed.x, 150),
    ) *
    Math.max(
      0,
      Math.min(placed.y + placed.height, 148) - Math.max(placed.y, 100),
    );
  assert.ok(
    shared < (placed.width * placed.height) / 4,
    "mostly clear of the mark above its anchor",
  );
  const fixed = flat(job.body.children).find(
    n => n.key === "annotation-front-0-1-box",
  );
  assert.strictEqual(fixed.x + fixed.width / 2, 110, "dx keeps its spot");
  assert.ok(flat(job.body.children).every(n => n.interactive === false));
  // Drawn again, it keeps the same spot.
  const again = {...job, body: placeholderGroup("annotation-front-0")};
  layoutDeferredAnnotations(viz, [again], {
    marks: [mark],
    chrome: [],
    frame: frame(),
  });
  const same = flat(again.body.children).find(
    n => n.key === "annotation-front-0-0-box",
  );
  assert.deepStrictEqual([same.x, same.y], [placed.x, placed.y]);
});

it("finishAnnotations: the front annotations, then the deferred ones placed clear of them", () => {
  const viz = new LinePlot();
  const chrome = {
    type: "rect",
    key: "annotation-front-1-box",
    x: 160,
    y: 80,
    width: 80,
    height: 66,
  };
  const job = {
    annotation: {shape: "Callout", data: [{x: 50, y: 50, label: "Placed"}]},
    key: "annotation-front-0",
    body: placeholderGroup("annotation-front-0"),
    labels: placeholderGroup("annotation-front-0-labels"),
  };
  const out = finishAnnotations(
    viz,
    {front: [chrome], deferred: [job], deferredFront: [job.body]},
    {marks: [], frame: frame()},
  );
  assert.deepStrictEqual(out, [chrome, job.body]);
  const placed = flat(job.body.children).find(
    n => n.key === "annotation-front-0-0-box",
  );
  assert.ok(placed, "the callout is drawn");
  assert.ok(!overlap(placed, chrome), "clear of the front annotation's box");
});
