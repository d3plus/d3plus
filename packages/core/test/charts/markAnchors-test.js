import {it} from "vitest";
import assert from "assert";
import {polygonContains} from "d3-polygon";
import {useJsdom} from "~test/jsdom.js";
import {Treemap} from "../../index.ts";
import {
  filterAnchorRows,
  idAnchored,
  interiorPoint,
  markAnchor,
  markAnchorIndex,
  markIds,
  markRow,
  alongX,
  pickedMark,
  subpathRings,
  withRowChanges,
} from "../../src/charts/features/markAnchors.ts";
import {
  anchorJobs,
  isDeferred,
  placeholderGroup,
} from "../../src/charts/features/annotationDeferred.ts";
import {anchorPoint} from "../../src/charts/features/annotationFrame.ts";

useJsdom();

// Where callouts that name their marks by `id` anchor: the drawn marks, by id.

const near = (a, b, msg, tol = 0.5) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

/** A chart whose rows' ids are their `id` key, and labels their `name`. */
const chart = () => {
  const viz = new Treemap();
  viz._id = d => d.id;
  viz._drawLabel = d => d.name ?? `${d.id}`;
  return viz;
};

const wrap = (row, i = 0) => ({__d3plus__: true, data: row, i, id: row.id});

it("markRow: a drawn datum's row and index, wrapped or bare", () => {
  const row = {id: "a"};
  assert.deepStrictEqual(markRow(wrap(row, 3)), {row, i: 3});
  assert.deepStrictEqual(markRow(row), {row, i: 0});
});

it("markIds: the row's id, then the datum's own when it differs", () => {
  const viz = chart();
  assert.deepStrictEqual(markIds(viz, wrap({id: "a"})), ["a"]);
  assert.deepStrictEqual(markIds(viz, {id: 4, feature: {}}), ["4"]);
  viz._id = () => "row";
  assert.deepStrictEqual(markIds(viz, {id: "own"}), ["row", "own"]);
  viz._id = () => {
    throw new Error("no id");
  };
  assert.deepStrictEqual(markIds(viz, {id: "own"}), ["own"]);
});

it("subpathRings: one ring per subpath, curves traced", () => {
  const rings = subpathRings("M0,0L10,0L10,10ZM20,20L30,20L30,30Z");
  assert.strictEqual(rings.length, 2);
  assert.deepStrictEqual(rings[1][0], [20, 20]);
  const arc = subpathRings("M0,0A10,10 0 0 1 20,0Z", 2);
  assert.strictEqual(arc.length, 1);
  assert.ok(arc[0].length > 5, "an arc is traced into points");
  assert.deepStrictEqual(subpathRings("M0,0L1,1"), [], "a line is no ring");
  assert.deepStrictEqual(subpathRings(null), [], "a path with no d");
});

it("interiorPoint: the centroid, or a point inside a shape it falls outside", () => {
  const square = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  assert.deepStrictEqual(interiorPoint(square), [5, 5]);
  // A "C": its centroid falls in the gap.
  const c = [
    [0, 0],
    [30, 0],
    [30, 5],
    [5, 5],
    [5, 25],
    [30, 25],
    [30, 30],
    [0, 30],
  ];
  const p = interiorPoint(c);
  assert.ok(polygonContains(c, p), `inside the C: ${p}`);
});

it("markAnchorIndex: circles, rects, paths and series points by id, through transforms", () => {
  const viz = chart();
  const nodes = [
    {
      type: "group",
      key: "g",
      transform: {x: 100, y: 10},
      children: [
        {type: "circle", key: "c", cx: 5, cy: 5, r: 4, datum: wrap({id: "a"})},
        {
          type: "circle",
          key: "c::hit",
          cx: 0,
          cy: 0,
          r: 40,
          datum: wrap({id: "z"}),
        },
        {
          type: "rect",
          key: "r",
          x: 0,
          y: 0,
          width: 20,
          height: 10,
          datum: wrap({id: "b"}),
        },
        {
          type: "text",
          key: "t",
          x: 0,
          y: 0,
          lines: [],
          font: {},
          datum: wrap({id: "t"}),
        },
      ],
    },
    {
      type: "path",
      key: "p",
      d: "M0,0L10,0L10,10L0,10Z",
      transform: {x: 0, y: 0, scale: 2},
      datum: {id: "m", feature: {}},
    },
    {
      type: "line",
      key: "l",
      points: [],
      interactionPoints: [
        {x: 0, y: 0, datum: wrap({id: "s"}, 0)},
        {x: 10, y: 0, datum: wrap({id: "s"}, 1)},
      ],
    },
  ];
  const index = markAnchorIndex(viz, nodes, [{x: 0, y: 100}]);
  assert.deepStrictEqual(index.get("a")[0].point, [105, 115]);
  assert.strictEqual(index.get("a")[0].r, 4);
  assert.deepStrictEqual(index.get("b")[0].point, [110, 115]);
  assert.strictEqual(index.get("b")[0].r, 0);
  assert.ok(!index.has("z"), "::hit copies are skipped");
  assert.ok(!index.has("t"), "text is skipped");
  const m = index.get("m")[0].point;
  near(m[0], 10, "a path's middle, scaled");
  near(m[1], 110, "a path's middle, scaled and moved");
  assert.strictEqual(index.get("s").length, 2, "a line's points");
});

it("markAnchor: the one mark, or of several the last drawn, or the rightmost along x", () => {
  const index = new Map([
    ["a", [{point: [1, 2], r: 0}]],
    [
      "s",
      [
        {point: [0, 0], r: 0},
        {point: [10, 0], r: 0},
        {point: [9, 0], r: 0},
      ],
    ],
    [
      "tie",
      [
        {point: [5, 0], r: 0},
        {point: [5, 7], r: 0},
      ],
    ],
  ]);
  assert.deepStrictEqual(markAnchor(index, "a").point, [1, 2]);
  assert.deepStrictEqual(markAnchor(index, "s").point, [9, 0], "last drawn");
  assert.deepStrictEqual(
    markAnchor(index, "s", true).point,
    [10, 0],
    "rightmost",
  );
  assert.deepStrictEqual(
    markAnchor(index, "tie", true).point,
    [5, 7],
    "the latest drawn of a tie",
  );
  assert.strictEqual(markAnchor(index, "nope"), null);
});

it("alongX: a Plot whose discrete axis is x", () => {
  assert.strictEqual(alongX({_discrete: "x"}), true);
  assert.strictEqual(alongX({_discrete: "y"}), false);
  assert.strictEqual(alongX({}), false);
});

it("idAnchored: an id and no x/x2/y/y2", () => {
  assert.strictEqual(idAnchored({id: "a"}), true);
  assert.strictEqual(idAnchored({id: 0}), true);
  assert.strictEqual(idAnchored({id: "a", x: 1}), false);
  assert.strictEqual(idAnchored({id: "a", y2: 1}), false);
  assert.strictEqual(idAnchored({x: 1, y: 1}), false);
  assert.strictEqual(idAnchored({id: null}), false);
});

it("filterAnchorRows: a row per matching mark, labeled unless the callout is", () => {
  const viz = chart();
  const index = new Map([
    ["a", [{point: [0, 0], r: 0, row: {id: "a", v: 5, name: "Ay"}, i: 0}]],
    ["b", [{point: [0, 0], r: 0, row: {id: "b", v: 1}, i: 1}]],
    ["c", [{point: [0, 0], r: 0, row: {id: "c", v: 9}, i: 2}]],
  ]);
  const rows = filterAnchorRows(viz, d => d.v > 2, index);
  assert.deepStrictEqual(
    rows.map(r => [r.id, r.label, r.data.v]),
    [
      ["a", "Ay", 5],
      ["c", "c", 9],
    ],
  );
  const own = filterAnchorRows(viz, d => d.v > 2, index, true);
  assert.ok(own.every(r => !("label" in r)));
});

it("isDeferred: callouts naming marks by id or filter wait for the marks", () => {
  assert.strictEqual(
    isDeferred({shape: "Callout", data: [{id: "a", dx: 10}]}),
    true,
  );
  assert.strictEqual(isDeferred({shape: "Callout", filter: () => true}), true);
  assert.strictEqual(
    isDeferred({shape: "Callout", data: [{x: 1, y: 1, dx: 10}]}),
    false,
  );
});

it("anchorJobs: adds filter rows, an edge standoff for circles, and finds marks by id", () => {
  const viz = chart();
  const marks = [
    {
      type: "circle",
      key: "c",
      cx: 50,
      cy: 50,
      r: 10,
      datum: wrap({id: "a", v: 3}),
    },
    {
      type: "rect",
      key: "r",
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      datum: wrap({id: "b", v: 0}),
    },
  ];
  const job = annotation => ({
    annotation,
    key: "k",
    body: placeholderGroup("k"),
    labels: placeholderGroup("k-labels"),
  });
  const jobs = [
    job({shape: "Callout", data: [{id: "a", label: "A"}]}),
    job({shape: "Callout", filter: d => d.v > 0}),
    job({shape: "Callout", standoff: 2, data: [{id: "a", label: "A"}]}),
    job({shape: "Enclose", ids: ["a"]}),
  ];
  const frame = anchorJobs(viz, jobs, {
    marks,
    frame: {plot: {x0: 0, y0: 0, x1: 100, y1: 100}, axes: {}},
  });
  assert.strictEqual(jobs[0].annotation.data[0].standoff, 10);
  assert.deepStrictEqual(
    jobs[1].annotation.data.map(d => [d.id, d.standoff]),
    [["a", 10]],
  );
  assert.strictEqual(
    jobs[2].annotation.data[0].standoff,
    undefined,
    "the callout's own standoff stands",
  );
  assert.strictEqual(jobs[3].annotation.ids[0], "a", "enclosures untouched");
  assert.deepStrictEqual(frame.anchorOf("a"), [50, 50]);
  assert.deepStrictEqual(frame.anchorOf("b"), [5, 5]);
  assert.strictEqual(frame.anchorOf("x"), null);
  assert.deepStrictEqual(anchorPoint(frame, {id: "b"}), [5, 5]);
  assert.ok(anchorPoint(frame, {id: "x"}).every(Number.isNaN));
});

it("filterAnchorRows / pickedMark: one row per id, at the first of its rows the filter keeps", () => {
  const viz = chart();
  const p = (x, k) => ({point: [x, 0], r: 0, row: {id: "s", x}, i: k});
  const points = [p(0, 0), p(9, 1), p(10, 2)];
  const calls = [];
  const filter = d => {
    calls.push(d.x);
    return d.x >= 9;
  };
  const index = new Map([
    ["s", points],
    ["s_s", points.slice()],
  ]);
  const rows = filterAnchorRows(viz, filter, index);
  assert.deepStrictEqual(
    rows.map(r => [r.id, r.data.x]),
    [["s", 9]],
    "once, under the first id, not again for the id it also answers to",
  );
  assert.deepStrictEqual(calls, [0, 9], "stops at the first row it keeps");
  assert.strictEqual(pickedMark(rows[0]), points[1]);
  assert.strictEqual(pickedMark({id: "s"}), undefined);
  const moved = withRowChanges(rows[0], {standoff: 3});
  assert.strictEqual(moved.standoff, 3);
  assert.strictEqual(pickedMark(moved), points[1], "a copy keeps its mark");
});

it("anchorJobs: a filter row anchors on the mark it picked, not its id's middle", () => {
  const viz = chart();
  viz._id = d => d.id;
  const marks = [
    {
      type: "line",
      key: "l",
      points: [],
      interactionPoints: [0, 50, 100].map((x, k) => ({
        x,
        y: x / 2,
        datum: wrap({id: "s", x}, k),
      })),
    },
  ];
  const jobs = [
    {
      annotation: {shape: "Callout", filter: d => d.x === 50, label: "Mid"},
      key: "k",
      body: placeholderGroup("k"),
      labels: placeholderGroup("k-labels"),
    },
  ];
  const frame = anchorJobs(viz, jobs, {
    marks,
    frame: {plot: {x0: 0, y0: 0, x1: 200, y1: 200}, axes: {}},
  });
  const [row] = jobs[0].annotation.data;
  assert.deepStrictEqual(anchorPoint(frame, row), [50, 25]);
  assert.deepStrictEqual(
    anchorPoint(frame, {id: "s"}),
    [100, 50],
    "an id row takes the last point",
  );
});
