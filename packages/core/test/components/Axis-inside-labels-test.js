import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {AxisBottom, AxisLeft, AxisRight} from "../../index.ts";
import {
  INSIDE_LABEL_GAP,
  insideLabelBox,
  insideLabels,
  tickUnitOf,
  topLabel,
  withTickUnit,
} from "../../src/components/Axis/axisInside.ts";

/**
    Inline tick labels (`tickLabelPosition: "inside"`) and tick units
    (`tickUnit: {prefix, suffix, position}`) on a standalone Axis.
*/

useJsdom();

/** Renders a linear axis over [0, 100] and returns it with its drawn labels. */
function drawAxis(Axis, config = {}) {
  const axis = new Axis()
    .domain([0, 100])
    .width(400)
    .height(300)
    .duration(0)
    .config(config);
  axis.render();
  const labels = axis._tickShape._data.filter(d => d.text);
  return {axis, labels};
}

it("insideLabels is on for vertical axes only", () => {
  const schema = (orient, tickLabelPosition) => ({
    schema: {orient, tickLabelPosition},
  });
  assert.strictEqual(insideLabels(schema("left", "inside")), true);
  assert.strictEqual(insideLabels(schema("right", "inside")), true);
  assert.strictEqual(insideLabels(schema("bottom", "inside")), false);
  assert.strictEqual(insideLabels(schema("top", "inside")), false);
  assert.strictEqual(insideLabels(schema("left", "tick")), false);
});

it("insideLabelBox sits above the grid line, past the axis line", () => {
  assert.deepStrictEqual(insideLabelBox("left", 30, 12, 5), {
    x: 5,
    y: -12 - INSIDE_LABEL_GAP,
    width: 30,
    height: 12,
  });
  assert.deepStrictEqual(insideLabelBox("right", 30, 12, 5), {
    x: -35,
    y: -12 - INSIDE_LABEL_GAP,
    width: 30,
    height: 12,
  });
});

it("tickUnitOf reads a prefix, a suffix, and whether only the top label writes them", () => {
  // The top label alone writes the unit unless `position` is "all".
  assert.deepStrictEqual(tickUnitOf({suffix: " °C"}), {
    prefix: "",
    suffix: " °C",
    top: true,
  });
  assert.deepStrictEqual(tickUnitOf({prefix: "$", position: "all"}), {
    prefix: "$",
    suffix: "",
    top: false,
  });
  for (const value of [undefined, "top", {prefix: 5}])
    assert.deepStrictEqual(tickUnitOf(value), {
      prefix: "",
      suffix: "",
      top: true,
    });
});

it("topLabel picks the topmost value, or the rightmost on a horizontal axis", () => {
  const position = d => 100 - d;
  assert.strictEqual(topLabel([0, 50, 100], position, false), 100);
  assert.strictEqual(
    topLabel([0, 50, 100], d => d, true),
    100,
  );
  assert.strictEqual(topLabel([0, 50, 100], position, true), 0);
  assert.strictEqual(topLabel([], position, false), undefined);
  assert.strictEqual(
    topLabel([1, 2], () => NaN, false),
    undefined,
  );
});

it("withTickUnit wraps every label, or only the top one", () => {
  const format = d => String(d);
  const axis = (schema, unitLabel) => ({
    schema: {tickSuffix: "normal", ...schema},
    _unitLabel: unitLabel,
    _getPosition: d => 100 - d,
    _position: {horizontal: false},
  });
  const labels = () => [0, 50, 100];
  assert.strictEqual(withTickUnit(axis({}), format, labels), format);
  const all = withTickUnit(
    axis({tickUnit: {prefix: "$", suffix: "k", position: "all"}}),
    format,
    labels,
  );
  assert.strictEqual(all(50), "$50k");
  assert.strictEqual(all(""), "");
  const top = withTickUnit(axis({tickUnit: {suffix: "%"}}), format, labels);
  assert.strictEqual(top(100), "100%");
  assert.strictEqual(top(50), "50");
  // Once the paint pass knows the labels drawn, the top of those wins.
  const drawn = withTickUnit(
    axis({tickUnit: {suffix: "%", position: "top"}}, 50),
    format,
    labels,
  );
  assert.strictEqual(drawn(50), "50%");
  assert.strictEqual(drawn(100), "100");
  // A date label matches by time.
  const when = new Date(2024, 0, 1);
  const dates = withTickUnit(
    axis({tickUnit: {suffix: "!", position: "top"}}, when),
    format,
    labels,
  );
  assert.strictEqual(dates(+when), `${+when}!`);
});

it("an inside vertical axis claims no room for its labels", () => {
  for (const Axis of [AxisLeft, AxisRight]) {
    const out = drawAxis(Axis).axis;
    const inside = drawAxis(Axis, {tickLabelPosition: "inside"}).axis;
    const {opposite} = out._position;
    assert.strictEqual(inside._margin[out.orient()], 0);
    // The axis line moves out to the edge by the labels' width.
    assert.ok(
      inside._margin[opposite] - out._margin[opposite] > 15,
      `${inside._margin[opposite]} vs ${out._margin[opposite]}`,
    );
  }
});

it("inside labels sit above their ticks, past the axis line, with no tick mark", () => {
  const {axis, labels} = drawAxis(AxisLeft, {tickLabelPosition: "inside"});
  assert.ok(labels.length >= 3, `${labels.length} labels`);
  for (const d of labels) {
    assert.ok(d.labelBounds.x > 0, `x ${d.labelBounds.x}`);
    assert.ok(d.labelBounds.y + d.labelBounds.height <= 0, `y ${d.id}`);
    assert.strictEqual(Math.abs(d.size), 0);
  }
  const {labelConfig} = axis.shapeConfig();
  assert.strictEqual(labelConfig.textAnchor(), "start");
  assert.strictEqual(labelConfig.verticalAlign(), "bottom");

  const right = drawAxis(AxisRight, {tickLabelPosition: "inside"});
  for (const d of right.labels) {
    assert.ok(
      d.labelBounds.x + d.labelBounds.width < 0,
      `x ${d.labelBounds.x}`,
    );
  }
  assert.strictEqual(right.axis.shapeConfig().labelConfig.textAnchor(), "end");
});

it("a horizontal axis keeps its labels at its ticks", () => {
  const plain = drawAxis(AxisBottom);
  const inside = drawAxis(AxisBottom, {tickLabelPosition: "inside"});
  assert.deepStrictEqual(
    inside.labels.map(d => d.labelBounds),
    plain.labels.map(d => d.labelBounds),
  );
});

it("a tickUnit writes the unit on the top label only by default", () => {
  const {axis, labels} = drawAxis(AxisLeft, {
    tickUnit: {prefix: "$", suffix: "k"},
  });
  const top = labels.reduce((a, b) =>
    axis._getPosition(a.id) < axis._getPosition(b.id) ? a : b,
  );
  // A standalone vertical axis runs its domain from the top down.
  assert.strictEqual(top.id, 0);
  assert.strictEqual(top.text, "$0k");
  for (const d of labels)
    if (d.id !== top.id) assert.ok(!/[$k]/.test(d.text), `${d.text}`);
  assert.strictEqual(axis._unitLabel, 0);
});

it("a tickUnit at position all wraps every label; tickSuffix modes add no text", () => {
  const {labels} = drawAxis(AxisBottom, {
    tickUnit: {prefix: "~", suffix: " m", position: "all"},
  });
  assert.ok(labels.length >= 3);
  for (const d of labels) assert.ok(/^~.+ m$/.test(d.text), d.text);
  const smallest = drawAxis(AxisBottom, {
    domain: [0, 5000],
    tickSuffix: "smallest",
  });
  assert.ok(
    smallest.labels.every(d => !/smallest/.test(d.text)),
    smallest.labels.map(d => d.text).join(", "),
  );
});
