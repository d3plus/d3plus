import {it} from "vitest";
import assert from "assert";
// The package entry first, so the shape classes load in order.
import "../../index.ts";
import {stackGaps} from "../../src/charts/Plot/stackGaps.ts";

/**
    `stackGaps`: what a stacked area holds at a step inside its run that it
    has no value at, for each `connectGaps` setting.
*/

const area = (id, x, y) => ({id, x, y, shape: "Area"});

/** "a" skips x = 3 and 4; "b" has every step; "c" starts at 2 and ends at 4. */
const groups = () =>
  [1, 2, 3, 4, 5].map(x => [
    ...(x === 3 || x === 4 ? [] : [area("a", x, x * 10)]),
    area("b", x, 5),
    ...(x >= 2 && x <= 4 ? [area("c", x, 1)] : []),
  ]);

const gapsOf = (setting, g = groups()) =>
  Object.fromEntries(
    [...stackGaps(setting, g, "x", "y")].map(([id, steps]) => [
      id,
      [...steps].map(([step, gap]) => [step, gap.value, gap.open]),
    ]),
  );

it("stackGaps: true reads the value straight across and draws through", () => {
  // From 20 at x = 2 to 50 at x = 5: 30 at x = 3 and 40 at x = 4.
  assert.deepStrictEqual(gapsOf(true), {
    a: [
      [2, 30, false],
      [3, 40, false],
    ],
  });
  assert.deepStrictEqual(gapsOf(undefined), gapsOf(true));
});

it("stackGaps: false and dashed leave the gap open, still stacking across it", () => {
  const open = [
    [2, 30, true],
    [3, 40, true],
  ];
  assert.deepStrictEqual(gapsOf(false), {a: open});
  assert.deepStrictEqual(gapsOf("dashed"), {a: open});
});

it("stackGaps: zero stacks 0 and draws through, pinching the band", () => {
  assert.deepStrictEqual(gapsOf("zero"), {
    a: [
      [2, 0, false],
      [3, 0, false],
    ],
  });
});

it("stackGaps: maxSpan draws through the gaps no wider than it", () => {
  // The gap runs from x = 2 to x = 5: a span of 3.
  assert.strictEqual(gapsOf({maxSpan: 3}).a[0][2], false);
  assert.strictEqual(gapsOf({maxSpan: 2}).a[0][2], true);
  // A styled bridge leaves an area open.
  assert.strictEqual(
    gapsOf({maxSpan: 3, strokeDasharray: "2 4"}).a[0][2],
    true,
  );
});

it("stackGaps: no gap before a band's first value or after its last", () => {
  assert.strictEqual(gapsOf(true).c, undefined);
});

it("stackGaps: a category axis reads across in steps; bars have no gaps", () => {
  const g = ["p", "q", "r"].map((x, i) => [
    ...(i === 1 ? [] : [area("a", x, i * 10)]),
    {id: "bar", x, y: 1, shape: "Bar"},
  ]);
  g[1].push({id: "bar2", x: "q", y: 1, shape: "Bar"});
  assert.deepStrictEqual(gapsOf(false, g), {a: [[1, 10, true]]});
  assert.deepStrictEqual(gapsOf({maxSpan: 2}, g), {a: [[1, 10, false]]});
});

it("stackGaps: dates read across by time", () => {
  const day = d => new Date(2024, 0, 1, (d - 1) * 24);
  const g = [1, 2, 4].map(d => [area("a", day(d), d === 1 ? 0 : 30)]);
  g.splice(1, 0, [area("b", day(1.5), 1)]);
  // "a" skips the step at Jan 1.5: halfway in time from 0 to 30.
  assert.deepStrictEqual(gapsOf(true, g).a, [[1, 15, false]]);
});
