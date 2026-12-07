import {it} from "vitest";
import assert from "assert";
import {AxisBottom, AxisLeft} from "../../index.ts";
import {outerSize} from "../../src/components/Axis/axisLevels.ts";
import {useJsdom} from "~test/jsdom.js";

useJsdom();

/**
    `outerSize` keeps room past an axis's tick labels, between them and its
    title: the axis grows by it and a gap, the title moves out past both, and
    `_outerStart` says where the room starts, past the axis line.
*/

// Measured as a chart measures its axes: no grid, so they claim only
// their labels and title, from a fixed start.
const axis = (Type, config = {}) =>
  new Type()
    .renderMode("compute")
    .select(null)
    .width(300)
    .height(300)
    .domain([0, 100])
    .title("Title")
    .gridSize(0)
    .align("start")
    .config(config)
    .render();

it("outerSize: the room an axis keeps past its labels, none unless positive", () => {
  assert.strictEqual(outerSize(axis(AxisBottom)), 0);
  assert.strictEqual(outerSize(axis(AxisBottom, {outerSize: 24})), 24);
  assert.strictEqual(outerSize(axis(AxisBottom, {outerSize: -5})), 0);
  assert.strictEqual(outerSize(axis(AxisBottom, {outerSize: "x"})), 0);
});

it("an axis keeps outerSize past its labels, before its title", () => {
  for (const [Type, side] of [
    [AxisBottom, "height"],
    [AxisLeft, "width"],
  ]) {
    const plain = axis(Type);
    const roomy = axis(Type, {outerSize: 24});
    const name = plain.schema.orient;
    // The tick buffer: the gap the axis keeps before its title.
    const gap = roomy._outerStart - roomy._labelSpace;
    assert.ok(gap > 0, `${name}: a gap before the title`);
    assert.strictEqual(
      roomy.outerBounds()[side],
      plain.outerBounds()[side] + 24 + gap,
      `${name}: grows by it, and a gap before its title`,
    );
    assert.strictEqual(
      roomy._outerStart,
      plain._outerStart,
      `${name}: the room starts past the labels`,
    );
    assert.ok(plain._outerStart > 0, `${name}: past the ticks and labels`);
  }
  const [plainTitle] = axis(AxisBottom)._titleClass._textData();
  const moved = axis(AxisBottom, {outerSize: 24});
  const [movedTitle] = moved._titleClass._textData();
  assert.strictEqual(
    movedTitle.y,
    plainTitle.y + 24 + moved._outerStart - moved._labelSpace,
    "the title moves out past the room",
  );
});
