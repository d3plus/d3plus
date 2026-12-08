import {it} from "vitest";
import assert from "assert";
import {
  MIN_TICK_GAP,
  strideTicks,
  thinAxisTicks,
  tickStride,
  tickStrideStep,
} from "../../src/components/Axis/axisTickStride.ts";
/**
    Crowded ticks (closer than `MIN_TICK_GAP`) thin to an even stride: every
    labeled tick stays, and the ones between keep a step that divides the
    labels' own step.
*/

/** `count` ticks `gap` pixels apart, labeled every `every` ticks from the first. */
function axisOf(count, gap, every) {
  return {
    positions: Array.from({length: count}, (_, i) => i * gap),
    labeled: Array.from(
      {length: count},
      (_, i) => every > 0 && i % every === 0,
    ),
  };
}

/** The indices `keep` marks true. */
const kept = keep => keep.flatMap((on, i) => (on ? [i] : []));

it("tickStrideStep is the smallest divisor of the label step at least the need", () => {
  assert.strictEqual(tickStrideStep(26, 3), 13);
  assert.strictEqual(tickStrideStep(9, 2), 3);
  assert.strictEqual(tickStrideStep(12, 4), 4);
  assert.strictEqual(tickStrideStep(12, 5), 6);
  assert.strictEqual(
    tickStrideStep(11, 2),
    11,
    "a prime step keeps labels only",
  );
  assert.strictEqual(tickStrideStep(4, 9), 4, "never past the label step");
  assert.strictEqual(tickStrideStep(0, 3), 3, "no labels: the need itself");
});

it("tickStride keeps every tick when they sit at least the gap apart", () => {
  const {positions, labeled} = axisOf(40, MIN_TICK_GAP, 5);
  assert.ok(tickStride(positions, labeled).every(Boolean));
  assert.ok(tickStride([0, 1], [true, false]).every(Boolean), "two ticks");
});

it("tickStride keeps labeled ticks and an even stride between them", () => {
  // 121 days 2.3px apart, labeled every 26th day: every 13th day stays.
  const {positions, labeled} = axisOf(121, 2.3, 26);
  const keep = kept(tickStride(positions, labeled));
  assert.deepStrictEqual(
    keep,
    Array.from({length: 10}, (_, i) => i * 13),
  );
  for (let i = 0; i < 121; i += 26) assert.ok(keep.includes(i), `label ${i}`);
});

it("tickStride with a prime label step keeps the labeled ticks only", () => {
  const {positions, labeled} = axisOf(60, 2, 11);
  assert.deepStrictEqual(
    kept(tickStride(positions, labeled)),
    [0, 11, 22, 33, 44, 55],
  );
});

it("tickStride counts from the label before, and skips a tick crowding the next label", () => {
  // Labels at 0, 9, 18, then one 2 ticks after a reset at 20.
  const positions = Array.from({length: 30}, (_, i) => i * 2);
  const labeled = positions.map((_, i) => [0, 9, 18, 20, 29].includes(i));
  const keep = kept(tickStride(positions, labeled));
  // Step 9 (the usual one) needs 3: ticks every 3 after each label.
  assert.deepStrictEqual(keep, [0, 3, 6, 9, 12, 15, 18, 20, 23, 26, 29]);
});

it("tickStride with no labels keeps every few ticks from the first", () => {
  const {positions, labeled} = axisOf(20, 1, 0);
  assert.deepStrictEqual(kept(tickStride(positions, labeled)), [0, 5, 10, 15]);
});

it("strideTicks reads shown labels only, matching Dates to timestamps", () => {
  const day = 864e5;
  const ticks = Array.from({length: 30}, (_, i) => i * day);
  const labels = ticks.map(t => new Date(t));
  const textData = labels.map((_, i) => ({
    lines: ["x"],
    truncated: i % 10 !== 0,
  }));
  const kept = strideTicks(ticks, labels, textData, d => (d / day) * 2);
  assert.deepStrictEqual(
    kept.map(t => t / day),
    [0, 5, 10, 15, 20, 25],
  );
});

it("thinAxisTicks drops the thinned ticks from the axis's visible ticks", () => {
  const ticks = Array.from({length: 20}, (_, i) => i);
  const axis = {_getPosition: d => d * 2, _visibleTicks: ticks.slice()};
  const textData = ticks.map(i => ({lines: ["x"], truncated: i % 10 !== 0}));
  const kept = thinAxisTicks(axis, ticks, ticks, textData);
  assert.deepStrictEqual(kept, [0, 5, 10, 15]);
  assert.deepStrictEqual(axis._visibleTicks, [0, 5, 10, 15]);
});
