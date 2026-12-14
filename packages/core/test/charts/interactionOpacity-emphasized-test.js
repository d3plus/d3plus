import {it} from "vitest";
import assert from "assert";
import {emphasizedMarks} from "../../src/charts/viz/interactionOpacity.ts";

/**
    `emphasizedMarks` picks out the marks the pointer rests on (`hover`) or
    the user picked (`active`), the ones forced colors paints in highlight.
*/
const mark = (type, id, extra = {}) => ({type, key: id, datum: {id}, ...extra});

it("emphasizedMarks: undefined with neither hover nor active set", () => {
  assert.strictEqual(emphasizedMarks({}), undefined);
  assert.strictEqual(
    emphasizedMarks({_hover: false, _active: false}),
    undefined,
  );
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
