import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {AxisBottom, AxisLeft, AxisRight, AxisTop} from "../../index.ts";
import {
  axisLine,
  crossChildren,
  crossClaim,
  crossedEdges,
  crossFraction,
  crossOffset,
  crossRoom,
  crossValue,
} from "../../src/charts/Plot/axisCross.ts";
import {measureAxis} from "../../src/components/Axis/axisLimit.ts";

/**
    Axes that cross the plot at a value (`xConfig.crossAt`,
    `yConfig.crossAt`): the pure placement and margin math, and the
    crossing ticks a standalone Axis draws.
*/

useJsdom();

it("crossValue reads crossAt, treating null and false as unset", () => {
  assert.strictEqual(crossValue(undefined), undefined);
  assert.strictEqual(crossValue({}), undefined);
  assert.strictEqual(crossValue({crossAt: null}), undefined);
  assert.strictEqual(crossValue({crossAt: false}), undefined);
  assert.strictEqual(crossValue({crossAt: 0}), 0);
  const date = new Date(2024, 0, 1);
  assert.strictEqual(crossValue({crossAt: date}), date);
});

it("crossFraction measures from the edge the axis draws at", () => {
  // A y range runs down: an x axis draws at its end.
  assert.strictEqual(crossFraction(100, [0, 100], "end"), 0);
  assert.strictEqual(crossFraction(25, [0, 100], "end"), 0.75);
  assert.strictEqual(crossFraction(25, [0, 100], "start"), 0.25);
  assert.strictEqual(crossFraction(-50, [0, 100], "start"), 0);
  assert.strictEqual(crossFraction(150, [0, 100], "start"), 1);
  assert.strictEqual(crossFraction(NaN, [0, 100], "start"), undefined);
  assert.strictEqual(crossFraction(5, [10, 10], "start"), undefined);
});

it("crossClaim claims only what the labels overhang", () => {
  // At the edge, the whole depth; at the far edge, none.
  assert.strictEqual(crossClaim(30, 0, 400), 30);
  assert.strictEqual(crossClaim(30, 1, 400), 0);
  // Halfway, the labels fit below the crossing.
  assert.strictEqual(crossClaim(30, 0.5, 400), 0);
  // Near the edge they overhang: f * (span - c) + c >= depth.
  const c = crossClaim(30, 0.05, 400);
  assert.ok(c > 0 && c < 30, `${c}`);
  assert.ok(0.05 * (400 - c) + c >= 30);
});

it("crossOffset moves the line to the crossing, pinned to the plot", () => {
  assert.strictEqual(crossOffset(100, 40, [0, 100], "end"), -60);
  // Out of the domain past the far edge: pinned to it.
  assert.strictEqual(crossOffset(100, -80, [0, 100], "end"), -100);
  // At or past the axis's own edge: it stays.
  assert.strictEqual(crossOffset(100, 130, [0, 100], "end"), 0);
  assert.strictEqual(crossOffset(0, -10, [0, 100], "start"), 0);
  assert.strictEqual(crossOffset(0, 30, [0, 100], "start"), 30);
  assert.strictEqual(crossOffset(0, NaN, [0, 100], "start"), 0);
});

it("axisLine finds each orient's line", () => {
  for (const Axis of [AxisBottom, AxisTop, AxisLeft, AxisRight]) {
    const axis = new Axis().domain([0, 10]).width(400).height(300);
    measureAxis(axis);
    const b = axis._outerBounds,
      m = axis._margin;
    const line = axisLine(axis);
    const orient = axis.orient();
    const expected = {
      bottom: b.y + m.top,
      top: b.y + b.height - m.bottom,
      left: b.x + b.width - m.right,
      right: b.x + m.left,
    }[orient];
    assert.strictEqual(line, expected, orient);
  }
});

it("crossRoom claims what the labels and title overhang", () => {
  const other = {
    _getRange: () => [0, 300],
    _getPosition: v => 300 - v,
  };
  assert.strictEqual(crossRoom(40, undefined, other, "end"), undefined);
  // Crossing at the bottom edge claims it all.
  assert.strictEqual(crossRoom(40, 0, other, "end"), 40);
  // Crossing mid-plot claims nothing: the title moves in with the labels.
  assert.strictEqual(crossRoom(40, 150, other, "end"), 0);
  // Close to the edge, what overhangs it.
  assert.strictEqual(crossRoom(40, 20, other, "end"), 19);
  assert.strictEqual(
    crossRoom(40, 0, {...other, _getPosition: () => NaN}, "end"),
    undefined,
  );
});

it("crossChildren moves everything but the grid, title included", () => {
  const title = {type: "group", key: "title", children: []};
  const tick = {type: "group", key: "ticks", children: []};
  const nodes = [tick, title];
  assert.strictEqual(crossChildren(nodes, undefined, "axis"), nodes);
  assert.strictEqual(crossChildren(nodes, {x: 0, y: 0}, "axis"), nodes);
  const out = crossChildren(nodes, {x: 0, y: -40}, "axis");
  assert.deepStrictEqual(
    out.map(n => [n.key, n.transform]),
    [["axis-cross", {x: 0, y: -40}]],
  );
  assert.deepStrictEqual(out[0].children, [tick, title]);
});

it("crossedEdges moves the x axis's bottom and the y axis's left edge", () => {
  const edges = {left: 10, right: 210, top: 0, bottom: 100};
  assert.strictEqual(crossedEdges(edges, undefined), edges);
  assert.deepStrictEqual(crossedEdges(edges, {x: 50, y: -30}), {
    left: 60,
    right: 210,
    top: 0,
    bottom: 70,
  });
});

it("a crossing axis draws its ticks across its line", () => {
  const draw = crossAt => {
    const axis = new AxisBottom()
      .domain([0, 10])
      .width(400)
      .height(100)
      .duration(0)
      .config(crossAt === undefined ? {} : {crossAt});
    axis.render();
    const ys = new Map();
    for (const d of axis._tickShape._data) {
      if (!ys.has(d.id)) ys.set(d.id, []);
      ys.get(d.id).push(d.y);
    }
    return ys.get(5);
  };
  const plain = draw();
  const across = draw(0);
  assert.strictEqual(plain.length, 2);
  assert.strictEqual(across.length, 3);
  const line = Math.min(...plain);
  assert.ok(Math.min(...across) < line, `${across}`);
  assert.strictEqual(Math.max(...across), Math.max(...plain));
});
