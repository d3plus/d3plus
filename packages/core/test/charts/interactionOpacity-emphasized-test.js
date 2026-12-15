import {it} from "vitest";
import assert from "assert";
import {emphasizedMarks} from "../../src/charts/viz/interactionOpacity.ts";

/**
    `emphasizedMarks` picks out the marks the pointer rests on (`hover`), the
    user picked (`active`), a link or legend highlights (`highlight`), or a
    box or lasso selected (`selection`): the ones forced colors paints in
    highlight.
*/
const mark = (type, id, extra = {}) => ({type, key: id, datum: {id}, ...extra});

it("emphasizedMarks: undefined with no state set", () => {
  assert.strictEqual(emphasizedMarks({}), undefined);
  assert.strictEqual(
    emphasizedMarks({
      _hover: false,
      _active: false,
      _highlight: false,
      _selection: false,
    }),
    undefined,
  );
});

it("emphasizedMarks: matches the highlighted and the selected marks", () => {
  const test = emphasizedMarks({
    _highlight: d => d.id === "h",
    _selection: d => d.id === "s",
  });
  assert.strictEqual(test(mark("rect", "h")), true);
  assert.strictEqual(test(mark("circle", "s")), true);
  assert.strictEqual(test(mark("rect", "x")), false);
});

it("emphasizedMarks: matches a reference line's highlighted rows", () => {
  const row = {id: "r"};
  const test = emphasizedMarks({_referenceHighlight: new Set([row])});
  assert.strictEqual(test({type: "rect", key: "r", datum: row}), true);
  assert.strictEqual(test(mark("rect", "r")), false, "another row");
});

it("emphasizedMarks: matches the hovered and the active marks", () => {
  const test = emphasizedMarks({
    _hover: d => d.id === "a",
    _active: d => d.id === "b",
  });
  assert.strictEqual(test(mark("rect", "a")), true);
  assert.strictEqual(test(mark("path", "b")), true);
  assert.strictEqual(test(mark("circle", "c")), false);
});

it("emphasizedMarks: reads a wrapped datum, and leaves out labels and groups", () => {
  const test = emphasizedMarks({_hover: d => d.id === "a"});
  assert.strictEqual(
    test({type: "rect", key: "x", datum: {__d3plus__: true, data: {id: "a"}}}),
    true,
  );
  assert.strictEqual(test(mark("text", "a")), false);
  assert.strictEqual(test({type: "group", key: "g", datum: {id: "a"}}), false);
  assert.strictEqual(test({type: "rect", key: "bg"}), false, "no datum");
});
