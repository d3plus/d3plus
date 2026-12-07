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
  LABEL_SPACING,
  labelBand,
  labelExtent,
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

it("bracketLabel, labelBand and bracketDepth: the wrapped label, and the row it needs", () => {
  const viz = chart([]);
  assert.strictEqual(bracketLabel(viz, {}), null);
  assert.strictEqual(bracketLabel(viz, {label: ""}), null);
  const label = bracketLabel(viz, {label: "First half"});
  assert.deepStrictEqual(label.lines, ["First half"]);
  assert.strictEqual(labelBand("bottom", null), 0);
  assert.strictEqual(labelBand("top", label), Math.ceil(label.height));
  assert.strictEqual(
    labelBand("left", label),
    Math.ceil(label.width),
    "as wide as its label beside the plot",
  );
  assert.strictEqual(bracketDepth({}, 0), 10, "its gap and ticks");
  assert.strictEqual(bracketDepth({}, 14), 10 + 14 + LABEL_GAP);
  assert.strictEqual(bracketDepth({offset: 0, tickSize: 2}, 0), 2);
});

it("labelExtent: centered on the span, kept within the plot's ends", () => {
  assert.deepStrictEqual(labelExtent([100, 200], 40, 400), [130, 170]);
  assert.deepStrictEqual(labelExtent([0, 10], 40, 400), [0, 40]);
  assert.deepStrictEqual(labelExtent([390, 400], 40, 400), [360, 400]);
});

const size = {width: 400, height: 300};

it("planBrackets: a row per side, shared unless spans overlap, as deep as its deepest bracket", () => {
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
  const plan = planBrackets(viz, scales, size);
  const band = ann => labelBand("bottom", bracketLabel(viz, ann));
  const first = bracketDepth(a, band(a));
  assert.deepStrictEqual(plan.slots.get(a), {side: "bottom", start: 0});
  assert.deepStrictEqual(plan.slots.get(b), {side: "bottom", start: 0});
  assert.ok(first > bracketDepth(b, 0), "a's label makes the row deeper");
  assert.deepStrictEqual(plan.slots.get(c), {side: "bottom", start: first});
  assert.strictEqual(plan.room.bottom, first + bracketDepth(c, band(c)));
  assert.strictEqual(plan.slots.get(d).side, "left");
  assert.strictEqual(plan.slots.get(e).side, "top");
  assert.strictEqual(plan.room.top, 10);
  assert.strictEqual(plan.room.right, 0);
  assert.deepStrictEqual(plan.held, {top: 0, bottom: 0, left: 0, right: 0});
  assert.strictEqual(plan.slots.has(lost), false, "no place, no row");
  assert.strictEqual(planBrackets(chart([]), scales, size), null);
});

it("planBrackets: stacks brackets whose labels would meet", () => {
  const scales = {x: scaleLinear().domain([0, 100])};
  const long = "A label far wider than its span";
  const f = {shape: "Bracket", from: 0, to: 10, label: long};
  const g = {shape: "Bracket", from: 12, to: 20, label: long};
  const crowded = planBrackets(chart([f, g]), scales, size);
  assert.strictEqual(crowded.slots.get(f).start, 0);
  assert.ok(crowded.slots.get(g).start > 0, "its label would meet f's");
  const bare = planBrackets(
    chart([
      {...f, label: undefined},
      {...g, label: undefined},
    ]),
    scales,
    size,
  );
  assert.strictEqual(bare.room.bottom, 10, "unlabeled, they share a row");
  const touching = planBrackets(
    chart([
      {shape: "Bracket", from: 0, to: 10},
      {shape: "Bracket", from: 10, to: 20},
    ]),
    scales,
    size,
  );
  assert.strictEqual(touching.room.bottom, 20, "spans that touch stack");
  // Two labels LABEL_SPACING apart share a row; any closer, they stack.
  const width = bracketLabel(chart([]), {label: "B"}).width;
  const pixels = {x: scaleLinear().domain([0, 400])};
  const near = apart => {
    const p = {shape: "Bracket", from: 100, to: 110, label: "B"};
    const center = 105 + width + apart;
    const q = {shape: "Bracket", from: center - 5, to: center + 5, label: "B"};
    return planBrackets(chart([p, q]), pixels, size).slots.get(q).start;
  };
  assert.strictEqual(near(LABEL_SPACING), 0);
  assert.ok(near(LABEL_SPACING - 1) > 0);
});

it("planBrackets: the sides a small-multiples panel leaves to the grid's edge", () => {
  const a = {shape: "Bracket", from: 0, to: 30};
  const t = {shape: "Bracket", from: 0, to: 30, side: "top"};
  const viz = chart([a, t]);
  viz._facetBrackets = {bottom: false, left: true, top: true, right: true};
  const plan = planBrackets(viz, {x: scaleLinear().domain([0, 100])}, size);
  viz._plotBrackets = plan;
  assert.strictEqual(plan.slots.has(a), false, "left to the bottom row");
  assert.strictEqual(plan.room.bottom, 0);
  assert.strictEqual(plan.held.bottom, 10, "the room it would take");
  assert.strictEqual(plan.slots.get(t).side, "top");
  assert.strictEqual(plan.room.top, 10);
  assert.deepStrictEqual(bracketNodes(viz, a, frame(), "k"), []);
});

it("planBrackets: whole bands on a category axis, dates on a time axis", () => {
  const ab = {shape: "Bracket", from: "A", to: "B"};
  const cd = {shape: "Bracket", from: "C", to: "D"};
  const bc = {shape: "Bracket", from: "B", to: "C"};
  const banded = planBrackets(
    chart([ab, cd, bc]),
    {x: scaleBand().domain(["A", "B", "C", "D"])},
    size,
  );
  assert.strictEqual(banded.slots.get(ab).start, 0);
  assert.strictEqual(banded.slots.get(bc).start, 10, "neighbors stack");
  assert.strictEqual(banded.slots.get(cd).start, 20, "past both it touches");
  const first = {shape: "Bracket", from: 2021, to: "2021-06-01"};
  const second = {shape: "Bracket", from: "2021-07-01", to: "2021-12-01"};
  const viz = chart([first, second]);
  viz._xTime = true;
  const dated = planBrackets(
    viz,
    {x: scaleTime().domain([new Date(2020, 0, 1), new Date(2023, 0, 1)])},
    size,
  );
  assert.strictEqual(dated.slots.get(second).start, 0);
  assert.strictEqual(dated.room.bottom, 10);
});

it("bracketAxisConfig: the room below the x axis's labels and left of the y axis's", () => {
  const viz = chart([]);
  assert.deepStrictEqual(
    bracketAxisConfig(viz, "x"),
    {outerSize: 0},
    "none, undoing an earlier draw's",
  );
  viz._plotBrackets = {
    slots: new Map(),
    room: {top: 5, bottom: 30, left: 0, right: 7},
  };
  assert.deepStrictEqual(bracketAxisConfig(viz, "x"), {outerSize: 30});
  assert.deepStrictEqual(bracketAxisConfig(viz, "y"), {outerSize: 0});
});

it("bracketGeometry: its label nearest the plot, then its line, ends pointing back", () => {
  const label = {width: 40, height: 14};
  const opts = {distance: 20, offset: 4, tick: 6, labelSize: label};
  const bottom = bracketGeometry(plot, [100, 200], {...opts, side: "bottom"});
  // Out 20, a 4px gap, the 14px label, a 3px gap to the ends' tips at 341,
  // the line at 347.
  assert.deepStrictEqual(bottom.points, [
    [100, 341],
    [100, 347],
    [200, 347],
    [200, 341],
  ]);
  assert.deepStrictEqual(bottom.label, {x: 150, y: 324, align: "middle"});
  const top = bracketGeometry(plot, [100, 200], {...opts, side: "top"});
  assert.deepStrictEqual(top.points[0], [100, -41]);
  assert.deepStrictEqual(top.points[1], [100, -47]);
  assert.deepStrictEqual(top.label, {x: 150, y: -38, align: "middle"});
  const left = bracketGeometry(plot, [50, 150], {...opts, side: "left"});
  // As wide as its label: out 24, the 40px label, a 3px gap.
  assert.deepStrictEqual(left.points, [
    [-67, 50],
    [-73, 50],
    [-73, 150],
    [-67, 150],
  ]);
  assert.deepStrictEqual(left.label, {x: -64, y: 93, align: "start"});
  const right = bracketGeometry(plot, [50, 150], {...opts, side: "right"});
  assert.deepStrictEqual(right.points[1], [473, 50]);
  assert.deepStrictEqual(right.label, {x: 464, y: 93, align: "end"});
  const taller = bracketGeometry(plot, [100, 200], {
    ...opts,
    side: "bottom",
    labelSize: {width: 40, height: 30},
  });
  assert.deepStrictEqual(taller.points[0], [100, 357], "just past its label");
  assert.strictEqual(taller.label.y, 324);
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
    held: {top: 0, bottom: 0, left: 0, right: 0},
  };
  const nodes = bracketNodes(viz, q, frame(), "k");
  assert.deepStrictEqual(
    nodes.map(n => n.key),
    ["k-bracket", "k-label"],
  );
  // The plot's bottom, 20 to the room, 12 to its row, 4 to its label, the
  // label, and a 3px gap to its ends' tips.
  const tips =
    300 + 20 + 12 + 4 + labelBand("bottom", bracketLabel(viz, q)) + 3;
  assert.deepStrictEqual(nodes[0].points, [
    [100, tips],
    [100, tips + 6],
    [200, tips + 6],
    [200, tips],
  ]);
  assert.deepStrictEqual(nodes[0].aria, {role: "img", label: "Bracket: Q"});
  assert.strictEqual(nodes[1].aria.hidden, true, "read by the line");
  viz._plotBrackets = null;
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
