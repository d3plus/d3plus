import {it} from "vitest";
import assert from "assert";
import {scaleBand, scaleLinear, scaleTime} from "d3-scale";
import {useJsdom} from "~test/jsdom.js";
import {LinePlot} from "../../index.ts";
import {
  bracketGeometry,
  bracketNodes,
} from "../../src/charts/features/bracketAnnotation.ts";
import {
  bracketAxis,
  bracketAxisConfig,
  bracketDepth,
  bracketLabel,
  bracketSide,
  bracketSizes,
  LABEL_GAP,
  planBrackets,
} from "../../src/charts/features/bracketLayout.ts";
import {annotationAriaLabel} from "../../src/charts/features/annotationText.ts";

useJsdom();

// Brackets: a span of an axis marked outside the plot, in rows that the
// chart keeps room for past its axes' labels.

const plot = {x0: 0, y0: 0, x1: 400, y1: 300};
const near = (a, b, msg, tol = 0.5) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

const chart = annotations => {
  const viz = new LinePlot();
  viz._annotations = annotations;
  return viz;
};

it("bracketAxis: its axis, or x", () => {
  assert.strictEqual(bracketAxis({shape: "Bracket"}), "x");
  assert.strictEqual(bracketAxis({shape: "Bracket", axis: "y2"}), "y2");
  assert.strictEqual(bracketAxis({shape: "Bracket", axis: "z"}), "x");
});

it("bracketSide: below for x, left for y, above for x2, right for y2", () => {
  assert.strictEqual(bracketSide("x"), "bottom");
  assert.strictEqual(bracketSide("x", "top"), "top");
  assert.strictEqual(bracketSide("x", "left"), "bottom", "not a side of x");
  assert.strictEqual(bracketSide("x2"), "top");
  assert.strictEqual(bracketSide("y"), "left");
  assert.strictEqual(bracketSide("y", "right"), "right");
  assert.strictEqual(bracketSide("y2"), "right");
  assert.strictEqual(bracketSide("y2", "left"), "left");
});

it("bracketSizes: its gap and tick length, never negative", () => {
  assert.deepStrictEqual(bracketSizes({}), {offset: 4, tick: 6});
  assert.deepStrictEqual(bracketSizes({offset: 10, tickSize: -2}), {
    offset: 10,
    tick: 0,
  });
});

it("bracketLabel and bracketDepth: the wrapped label, and the row it needs", () => {
  const viz = chart([]);
  assert.strictEqual(bracketLabel(viz, {}), null);
  assert.strictEqual(bracketLabel(viz, {label: ""}), null);
  const label = bracketLabel(viz, {label: "First half"});
  assert.deepStrictEqual(label.lines, ["First half"]);
  assert.strictEqual(bracketDepth({}, "bottom", null), 10);
  assert.strictEqual(
    bracketDepth({}, "top", label),
    10 + LABEL_GAP + Math.ceil(label.height),
  );
  assert.strictEqual(
    bracketDepth({}, "left", label),
    10 + LABEL_GAP + Math.ceil(label.width),
    "as wide as its label beside the plot",
  );
});

it("planBrackets: a row per side, shared unless spans overlap", () => {
  const a = {shape: "Bracket", from: 0, to: 30, label: "A"};
  const b = {shape: "Bracket", from: 50, to: 90};
  const c = {shape: "Bracket", from: 20, to: 60, label: "C"};
  const d = {shape: "Bracket", axis: "y", from: 10, to: 20, label: "D"};
  const e = {shape: "Bracket", from: 10, to: 20, side: "top"};
  const lost = {shape: "Bracket", from: "nope", to: 5};
  const viz = chart([a, b, c, d, e, lost, {shape: "Callout", data: []}]);
  const scales = {
    x: scaleLinear().domain([0, 100]),
    y: scaleLinear().domain([0, 100]),
  };
  const plan = planBrackets(viz, scales);
  const depth = ann => bracketDepth(ann, "bottom", bracketLabel(viz, ann));
  assert.deepStrictEqual(plan.slots.get(a), {side: "bottom", start: 0});
  assert.deepStrictEqual(plan.slots.get(b), {side: "bottom", start: 0});
  assert.deepStrictEqual(plan.slots.get(c), {
    side: "bottom",
    start: depth(a),
  });
  assert.strictEqual(plan.room.bottom, depth(a) + depth(c));
  assert.strictEqual(plan.slots.get(d).side, "left");
  assert.strictEqual(plan.slots.get(e).side, "top");
  assert.strictEqual(plan.room.top, 10);
  assert.strictEqual(plan.room.right, 0);
  assert.strictEqual(plan.slots.has(lost), false, "no place, no row");
  assert.strictEqual(planBrackets(chart([]), scales), null);
});

it("planBrackets: whole bands on a category axis, dates on a time axis", () => {
  const ab = {shape: "Bracket", from: "A", to: "B"};
  const cd = {shape: "Bracket", from: "C", to: "D"};
  const bc = {shape: "Bracket", from: "B", to: "C"};
  const banded = planBrackets(chart([ab, cd, bc]), {
    x: scaleBand().domain(["A", "B", "C", "D"]),
  });
  assert.strictEqual(banded.slots.get(ab).start, 0);
  assert.strictEqual(banded.slots.get(cd).start, 0, "neighbors share a row");
  assert.strictEqual(banded.slots.get(bc).start, 10);
  const first = {shape: "Bracket", from: 2021, to: "2021-06-01"};
  const second = {shape: "Bracket", from: "2021-07-01", to: "2021-12-01"};
  const viz = chart([first, second]);
  viz._xTime = true;
  const dated = planBrackets(viz, {
    x: scaleTime().domain([new Date(2020, 0, 1), new Date(2023, 0, 1)]),
  });
  assert.strictEqual(dated.slots.get(second).start, 0);
  assert.strictEqual(dated.room.bottom, 10);
});

it("bracketAxisConfig: the room below the x axis's labels and left of the y axis's", () => {
  const viz = chart([]);
  assert.deepStrictEqual(bracketAxisConfig(viz, "x"), {});
  viz._plotBrackets = {
    slots: new Map(),
    room: {top: 5, bottom: 30, left: 0, right: 7},
  };
  assert.deepStrictEqual(bracketAxisConfig(viz, "x"), {outerSize: 30});
  assert.deepStrictEqual(bracketAxisConfig(viz, "y"), {});
});

it("bracketGeometry: ends turned toward the plot, its label past the line", () => {
  const label = {width: 40, height: 14};
  const opts = {distance: 20, offset: 4, tick: 6, labelSize: label};
  const bottom = bracketGeometry(plot, [100, 200], {...opts, side: "bottom"});
  // Out 20, a 4px gap to the ends' tips at 324, the line at 330.
  assert.deepStrictEqual(bottom.points, [
    [100, 324],
    [100, 330],
    [200, 330],
    [200, 324],
  ]);
  assert.deepStrictEqual(bottom.label, {x: 150, y: 333, align: "middle"});
  const top = bracketGeometry(plot, [100, 200], {...opts, side: "top"});
  assert.deepStrictEqual(top.points[1], [100, -30]);
  assert.deepStrictEqual(top.label, {x: 150, y: -47, align: "middle"});
  const left = bracketGeometry(plot, [50, 150], {...opts, side: "left"});
  assert.deepStrictEqual(left.points, [
    [-24, 50],
    [-30, 50],
    [-30, 150],
    [-24, 150],
  ]);
  assert.deepStrictEqual(left.label, {x: -33, y: 93, align: "end"});
  const right = bracketGeometry(plot, [50, 150], {...opts, side: "right"});
  assert.deepStrictEqual(right.points[1], [430, 50]);
  assert.deepStrictEqual(right.label, {x: 433, y: 93, align: "start"});
  const open = bracketGeometry(plot, [0, 100], {
    side: "top",
    distance: 0,
    offset: 0,
    tick: 6,
    labelSize: null,
    open: [true, false],
  });
  assert.deepStrictEqual(open.points, [
    [0, -6],
    [100, -6],
    [100, 0],
  ]);
});

const frame = () => ({
  plot,
  axes: {
    x: {scale: scaleLinear().domain([0, 100]).range([0, 400])},
    y: {scale: scaleLinear().domain([0, 100]).range([300, 0])},
  },
  edges: {top: 0, bottom: 20, left: 30, right: 0},
});

it("bracketNodes: in its row past the axis labels, cut off at the plot's edge, read as an image", () => {
  const q = {shape: "Bracket", from: 25, to: 50, label: "Q"};
  const viz = chart([q]);
  viz._plotBrackets = {
    slots: new Map([[q, {side: "bottom", start: 12}]]),
    room: {top: 0, bottom: 40, left: 0, right: 0},
  };
  const nodes = bracketNodes(viz, q, frame(), "k");
  assert.deepStrictEqual(
    nodes.map(n => n.key),
    ["k-bracket", "k-label"],
  );
  // The plot's bottom, 20 to the room, 12 to its row, 4 to its ends' tips.
  assert.deepStrictEqual(nodes[0].points, [
    [100, 336],
    [100, 342],
    [200, 342],
    [200, 336],
  ]);
  assert.deepStrictEqual(nodes[0].aria, {role: "img", label: "Bracket: Q"});
  assert.strictEqual(nodes[1].aria.hidden, true, "read by the line");
  const cut = bracketNodes(
    viz,
    {shape: "Bracket", from: -50, to: 50},
    frame(),
    "k",
  );
  assert.strictEqual(cut[0].points.length, 3, "the cut-off end is open");
  assert.strictEqual(cut[0].aria.label, "Bracket");
  assert.deepStrictEqual(
    bracketNodes(viz, {shape: "Bracket", from: 200, to: 300}, frame(), "k"),
    [],
  );
  const y = bracketNodes(
    viz,
    {shape: "Bracket", axis: "y", from: 0, to: 50, stroke: "red"},
    frame(),
    "k",
  );
  assert.deepStrictEqual(y[0].points[1], [-40, 150], "left of the y labels");
  assert.strictEqual(y[0].paint.stroke, "red");
});

it("bracketNodes: whole bars on a band axis, dates on a time axis", () => {
  const viz = chart([]);
  const bars = scaleBand().domain(["A", "B", "C", "D"]).range([0, 400]);
  const center = v => bars(v) + bars.bandwidth() / 2;
  const banded = {
    plot,
    axes: {x: {scale: center, categories: ["A", "B", "C", "D"], slots: true}},
  };
  const [band] = bracketNodes(
    viz,
    {shape: "Bracket", from: "B", to: "C"},
    banded,
    "k",
  );
  assert.deepStrictEqual([band.points[1][0], band.points[2][0]], [100, 300]);
  const time = scaleTime()
    .domain([new Date(2020, 0, 1), new Date(2022, 0, 1)])
    .range([0, 400]);
  const dated = {plot, axes: {x: {scale: time, time: true}}};
  const [span] = bracketNodes(
    viz,
    {shape: "Bracket", from: 2021, to: "2021-12-31"},
    dated,
    "k",
  );
  near(span.points[1][0], time(new Date(2021, 0, 1)), "from a year", 1);
  near(span.points[2][0], time(new Date(2021, 11, 31)), "to a date string", 1);
});

it("annotationAriaLabel: the kind and the label, in the chart's locale", () => {
  const viz = chart([]);
  assert.strictEqual(
    annotationAriaLabel(viz, "Bracket", "First half"),
    "Bracket: First half",
  );
  assert.strictEqual(annotationAriaLabel(viz, "Enclosure"), "Enclosure");
  viz.locale("es-ES");
  assert.strictEqual(
    annotationAriaLabel(viz, "Enclosure", "Grupo A"),
    "Contorno: Grupo A",
  );
  viz.locale("zh-CN");
  assert.strictEqual(annotationAriaLabel(viz, "Bracket", "A"), "括号：A");
});
