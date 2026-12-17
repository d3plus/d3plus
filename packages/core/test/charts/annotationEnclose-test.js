import {it} from "vitest";
import assert from "assert";
import {scaleLinear, scalePoint} from "d3-scale";
import {polygonContains} from "d3-polygon";
import {useJsdom} from "~test/jsdom.js";
import {LinePlot} from "../../index.ts";
import {
  clipPolygon,
  ellipseAround,
  enclosure,
  paddedPoints,
  pointsBox,
  polygonPathD,
} from "../../src/charts/features/encloseGeometry.ts";
import {
  encloseLabelBox,
  encloseMarks,
  encloseMatcher,
  encloseNodes,
} from "../../src/charts/features/encloseAnnotation.ts";
import {annotationLayer} from "../../src/charts/features/plotAnnotations.ts";
import {plotAnnotationFrame} from "../../src/charts/features/annotationFrame.ts";

useJsdom();

// Enclosures: the outline around named marks, and its label.

const plot = {x0: 0, y0: 0, x1: 400, y1: 300};
const none = {hard: [], labels: [], soft: [], segments: []};
const near = (a, b, msg, tol = 0.5) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

it("paddedPoints: a circle's outline, a box's sides with rounded corners", () => {
  const circle = paddedPoints([{x: 10, y: 10, r: 2}], 3);
  assert.ok(
    circle.every(([x, y]) => Math.abs(Math.hypot(x - 10, y - 10) - 5) < 1e-9),
  );
  const box = paddedPoints([{x: 0, y: 0, width: 10, height: 20}], 4);
  const b = pointsBox(box);
  near(b.x, -4, "left");
  near(b.y, -4, "top");
  near(b.width, 18, "width");
  near(b.height, 28, "height");
  assert.deepStrictEqual(paddedPoints([{x: 1, y: 2, r: 0}], 0), [[1, 2]]);
});

it("pointsBox: the box around points", () => {
  assert.deepStrictEqual(
    pointsBox([
      [1, 5],
      [4, 2],
      [3, 9],
    ]),
    {x: 1, y: 2, width: 3, height: 7},
  );
});

it("ellipseAround: takes in every point, turned along their spread", () => {
  const level = [
    [0, 0],
    [100, 0],
    [50, 10],
    [50, -10],
  ];
  const e = ellipseAround(level);
  near(e.angle, 0, "level points give a level ellipse", 1e-6);
  assert.ok(e.rx > e.ry);
  const diagonal = [0, 1, 2, 3, 4, 5].map(k => [k * 20, k * 20 + (k % 2) * 4]);
  const d = ellipseAround(diagonal);
  near(Math.abs(d.angle), Math.PI / 4, "a diagonal spread turns it", 0.1);
  for (const pts of [level, diagonal]) {
    const el = ellipseAround(pts);
    const cos = Math.cos(el.angle),
      sin = Math.sin(el.angle);
    pts.forEach(([x, y]) => {
      const u = (x - el.cx) * cos + (y - el.cy) * sin;
      const v = -(x - el.cx) * sin + (y - el.cy) * cos;
      assert.ok((u / el.rx) ** 2 + (v / el.ry) ** 2 <= 1 + 1e-6);
    });
  }
});

it("enclosure: a hull, an ellipse, or a rect, padded clear of every mark", () => {
  const marks = [
    {x: 50, y: 50, r: 5},
    {x: 150, y: 60, r: 5},
    {x: 100, y: 120, r: 5},
  ];
  for (const type of ["hull", "ellipse", "rect"]) {
    const shape = enclosure(marks, type, 8);
    assert.strictEqual(shape.type, type);
    marks.forEach(m => {
      assert.ok(polygonContains(shape.points, [m.x, m.y]), `${type} holds it`);
      [0, 1, 2, 3].forEach(k => {
        const a = (k * Math.PI) / 2;
        const edge = [m.x + Math.cos(a) * 12, m.y + Math.sin(a) * 12];
        assert.ok(polygonContains(shape.points, edge), `${type} pads it`);
      });
    });
  }
  const rect = enclosure(marks, "rect", 8);
  assert.deepStrictEqual(rect.box, {x: 37, y: 37, width: 126, height: 96});
  assert.strictEqual(enclosure([], "hull", 8), null);
});

it("enclosure: cut to a clip box, null when nothing is left", () => {
  const shape = enclosure([{x: 10, y: 10, r: 5}], "hull", 10, {
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  });
  assert.ok(shape.points.every(([x, y]) => x >= -1e-9 && y >= -1e-9));
  near(shape.box.x, 0, "cut at the clip's left");
  assert.strictEqual(
    enclosure([{x: 500, y: 500, r: 5}], "hull", 4, {
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    }),
    null,
  );
});

it("clipPolygon: a square cut by a box", () => {
  const square = [
    [-10, -10],
    [10, -10],
    [10, 10],
    [-10, 10],
  ];
  const cut = clipPolygon(square, {x: 0, y: 0, width: 20, height: 20});
  assert.deepStrictEqual(pointsBox(cut), {x: 0, y: 0, width: 10, height: 10});
});

it("polygonPathD: a closed path, rounded to hundredths", () => {
  assert.strictEqual(
    polygonPathD([
      [0, 0],
      [1.234, 0],
      [1, 1],
    ]),
    "M0,0L1.23,0L1,1Z",
  );
  assert.strictEqual(polygonPathD([]), "");
});

const chart = () => {
  const viz = new LinePlot();
  viz._id = d => d.id;
  return viz;
};

it("encloseMatcher: by ids, by filter, or both; null with neither", () => {
  const viz = chart();
  const wrap = (row, i = 0) => ({__d3plus__: true, data: row, i, id: row.id});
  const byIds = encloseMatcher(viz, {shape: "Enclose", ids: ["a", "b"]});
  assert.strictEqual(byIds(wrap({id: "a"})), true);
  assert.strictEqual(byIds(wrap({id: "c"})), false);
  const one = encloseMatcher(viz, {shape: "Enclose", ids: "c"});
  assert.strictEqual(one(wrap({id: "c"})), true, "a single id");
  const byFilter = encloseMatcher(viz, {
    shape: "Enclose",
    filter: (d, i) => d.v > 1 && i < 5,
  });
  assert.strictEqual(byFilter(wrap({id: "a", v: 2}, 1)), true);
  assert.strictEqual(byFilter(wrap({id: "a", v: 2}, 9)), false);
  const both = encloseMatcher(viz, {
    shape: "Enclose",
    ids: ["a"],
    filter: d => d.v > 1,
  });
  assert.strictEqual(both(wrap({id: "a", v: 2})), true);
  assert.strictEqual(both(wrap({id: "b", v: 2})), false);
  assert.strictEqual(both(wrap({id: "a", v: 0})), false);
  assert.strictEqual(encloseMatcher(viz, {shape: "Enclose"}), null);
});

it("encloseMarks: matched circles and bars whole, a line's matched points", () => {
  const row = id => ({__d3plus__: true, data: {id}, i: 0, id});
  const match = d => d.id === "a" || d.data?.id === "a";
  const nodes = [
    {
      type: "group",
      key: "g",
      transform: {x: 100, y: 0},
      children: [
        {
          type: "circle",
          key: "c",
          cx: 0,
          cy: 0,
          r: 5,
          transform: {x: 10, y: 20},
          datum: row("a"),
        },
        {type: "circle", key: "c::hit", cx: 0, cy: 0, r: 50, datum: row("a")},
        {
          type: "rect",
          key: "r",
          x: 0,
          y: 0,
          width: 10,
          height: 30,
          datum: row("a"),
        },
        {
          type: "rect",
          key: "s",
          x: 0,
          y: 0,
          width: 10,
          height: 30,
          datum: row("b"),
        },
        {
          type: "path",
          key: "line",
          d: "M0,0L10,10",
          paint: {fill: "none", strokeWidth: 2},
          datum: {id: "x"},
          interactionPoints: [
            {x: 0, y: 0, datum: row("a"), index: 0},
            {x: 10, y: 10, datum: row("b"), index: 1},
          ],
        },
      ],
    },
  ];
  const marks = encloseMarks(nodes, match);
  assert.deepStrictEqual(marks, [
    {x: 110, y: 20, r: 5},
    {x: 100, y: 0, width: 10, height: 30},
    {x: 100, y: 0, r: 1},
  ]);
});

it("encloseLabelBox: the open spot inside nearest the target, else outside", () => {
  const shape = enclosure([{x: 100, y: 100, r: 40}], "hull", 0);
  const size = {width: 30, height: 12};
  const inside = encloseLabelBox(shape, size, [100, 100], {
    obstacles: none,
    plot,
  });
  near(inside.x + inside.width / 2, 100, "centered on the target", 4);
  near(inside.y + inside.height / 2, 100, "centered on the target", 4);
  const full = {...none, soft: [{x: 50, y: 50, width: 100, height: 100}]};
  const outside = encloseLabelBox(shape, size, [100, 100], {
    obstacles: full,
    plot,
  });
  assert.ok(outside.y + outside.height <= 60, "just above the outline");
});

it("encloseLabelBox: inside over the marks, clear of the text, when marks fill the plot", () => {
  const shape = enclosure([{x: 100, y: 100, r: 40}], "hull", 0);
  const size = {width: 30, height: 12};
  const text = {x: 85, y: 94, width: 30, height: 12};
  const filled = {
    ...none,
    hard: [{x: 0, y: 0, width: 400, height: 300}],
    labels: [text],
  };
  const box = encloseLabelBox(shape, size, [100, 100], {
    obstacles: filled,
    plot,
  });
  const cx = box.x + box.width / 2,
    cy = box.y + box.height / 2;
  assert.ok(Math.hypot(cx - 100, cy - 100) < 40, `inside: ${cx},${cy}`);
  const clear =
    box.x >= text.x + text.width ||
    text.x >= box.x + box.width ||
    box.y >= text.y + text.height ||
    text.y >= box.y + box.height;
  assert.ok(clear, "clear of the other text");
});

it("encloseNodes: the outline, its styles, and a haloed label", () => {
  const viz = chart();
  const marks = [
    {type: "circle", key: "a", cx: 100, cy: 100, r: 5, datum: {id: "a"}},
    {type: "circle", key: "b", cx: 160, cy: 120, r: 5, datum: {id: "b"}},
    {type: "circle", key: "c", cx: 300, cy: 200, r: 5, datum: {id: "c"}},
  ];
  const drawn = encloseNodes(
    viz,
    {
      shape: "Enclose",
      ids: ["a", "b"],
      label: "Pair",
      stroke: "red",
      strokeDasharray: "4 2",
    },
    "annotation-back-0",
    {marks, obstacles: none, plot},
  );
  const [outline] = drawn.body;
  assert.strictEqual(outline.type, "path");
  assert.strictEqual(outline.key, "annotation-back-0-enclosure");
  assert.strictEqual(outline.paint.stroke, "red");
  assert.deepStrictEqual(outline.paint.strokeDasharray, [4, 2]);
  assert.strictEqual(outline.paint.fillOpacity, 0.08);
  assert.deepStrictEqual(outline.aria, {
    role: "img",
    label: "Enclosure: Pair",
  });
  assert.strictEqual(drawn.labels[0].key, "annotation-back-0-label");
  assert.strictEqual(drawn.labels[0].halo, true);
  assert.strictEqual(drawn.labels[0].aria.hidden, true, "read by the outline");
  assert.ok(drawn.labelBox.x < 300, "the label sits by the pair");
  const rect = encloseNodes(
    viz,
    {shape: "Enclose", ids: ["c"], type: "rect", fill: "none"},
    "k",
    {marks, obstacles: none, plot},
  );
  assert.strictEqual(rect.body[0].type, "rect");
  assert.strictEqual(rect.body[0].aria.label, "Enclosure", "unlabeled");
  assert.strictEqual(rect.body[0].paint.fill, "none");
  assert.deepStrictEqual(rect.labels, []);
  assert.deepStrictEqual(
    encloseNodes(viz, {shape: "Enclose", ids: ["z"]}, "k", {
      marks,
      obstacles: none,
      plot,
    }),
    {body: [], labels: []},
  );
});

it("plotAnnotationFrame: dates drawn as categories read as dates; where the room past each side starts", () => {
  const dates = [new Date(2020, 0, 1), new Date(2021, 0, 1)];
  const point = scalePoint().domain(dates).range([0, 400]);
  const viz = {
    schema: {},
    _xAxis: {_d3Scale: point, schema: {scale: "point"}, _outerStart: 30},
    _yAxis: {
      _d3Scale: scaleLinear(),
      schema: {scale: "linear"},
      _outerStart: 40,
    },
    _plotMarginals: {top: 20, right: 25},
  };
  const out = plotAnnotationFrame(viz, {
    x: v => point(v),
    y: v => v,
    xRange: [0, 400],
    yRange: [0, 300],
    x2Height: 10,
    y2Width: 15,
  });
  assert.strictEqual(out.axes.x.time, true);
  assert.strictEqual(out.axes.y.time, false);
  assert.deepStrictEqual(out.edges, {top: 30, bottom: 30, left: 40, right: 40});
});

it("annotationLayer: callouts and brackets in front, the rest behind", () => {
  assert.strictEqual(annotationLayer({shape: "Bracket"}), "front");
  assert.strictEqual(annotationLayer({shape: "Enclose"}), "back");
  assert.strictEqual(
    annotationLayer({shape: "Bracket", layer: "back"}),
    "back",
  );
});
