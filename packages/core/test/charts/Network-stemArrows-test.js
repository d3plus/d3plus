import assert from "node:assert";
import {it} from "vitest";

import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../index.ts";
import {mergeStemArrows, sharedStems, stemArrowSizes} from "../../internal.ts";

useJsdom();

/**
    Routed links that reach a node by one stem draw one arrowhead there,
    sized for the widest of them and lit while any of them is.
*/

const link = (index, source, target, strokeWidth) => ({
  datum: {index},
  index,
  stems: source ? {source, target} : undefined,
  strokeWidth,
});

it("sharedStems: the stems more than one link's arrowhead sits on", () => {
  const viz = new Network().config({arrows: true});
  const links = [
    link(0, "a\u0000+", "c\u0000-"),
    link(1, "b\u0000+", "c\u0000-"),
    link(2, "c\u0000+", "d\u0000-"),
    link(3),
  ];
  assert.deepStrictEqual([...sharedStems(viz, links)], [["c\u0000-", [0, 1]]]);
  // Source heads sit on source stems.
  viz.config({arrows: "both"});
  const both = sharedStems(viz, [
    link(0, "a\u0000+", "c\u0000-"),
    link(1, "a\u0000+", "d\u0000-"),
  ]);
  assert.deepStrictEqual([...both], [["a\u0000+", [0, 1]]]);
  // Links without heads share none.
  viz.config({arrows: false});
  assert.strictEqual(sharedStems(viz, links).size, 0);
  // A link's own heads on one stem count once.
  viz.config({arrows: "both"});
  assert.strictEqual(
    sharedStems(viz, [link(0, "a\u0000+", "a\u0000+")]).size,
    0,
  );
});

it("stemArrowSizes: the widest link's head, across stems shared in a chain", () => {
  const viz = new Network().config({arrows: "both"});
  const links = [
    link(0, "a\u0000+", "c\u0000-", 1),
    link(1, "b\u0000+", "c\u0000-", 1),
    link(2, "b\u0000+", "d\u0000-", 4),
    link(3, "e\u0000+", "f\u0000-", 1),
  ];
  const sizes = stemArrowSizes(viz, links, sharedStems(viz, links));
  // A 4px stroke's head is 12px; a 1px stroke's 6px.
  assert.strictEqual(sizes[0](1), 12);
  assert.strictEqual(sizes[1](1), 12);
  assert.strictEqual(sizes[2](1), 12);
  assert.strictEqual(sizes[3], undefined);
  // Emphasis widens the strokes: 2px and 8px.
  assert.strictEqual(sizes[0](2), 12);
  // A set size grows with the emphasis.
  viz.config({arrowSize: 5});
  const set = stemArrowSizes(viz, links, sharedStems(viz, links));
  assert.strictEqual(set[0](1), 5);
  assert.strictEqual(set[0](2), 10);
});

it("mergeStemArrows: one head per shared stem, lit by each of its links", () => {
  const links = [
    link(0, "a\u0000+", "c\u0000-"),
    link(1, "b\u0000+", "c\u0000-"),
    link(2, "b\u0000+", "d\u0000-"),
    link(3),
  ];
  const head = (k, end) => ({
    type: "path",
    key: `network-arrow-${k}-${end}`,
    d: `M${k},0`,
    datum: links[k].datum,
    interactive: false,
    paint: {fill: "red"},
  });
  const arrows = [
    [head(0, "t")],
    [head(1, "t"), head(1, "s")],
    [head(2, "t")],
    [head(3, "t")],
  ];
  const stems = new Map([["c\u0000-", [0, 1]]]);
  const shared = mergeStemArrows(links, stems, arrows, (k, end) => [
    k,
    end === "target" ? 1 : 0,
  ]);
  assert.strictEqual(shared.length, 1);
  const [one] = shared;
  assert.strictEqual(one.key, "network-arrow-stem-c--");
  assert.strictEqual(one.d, "M0,0");
  assert.ok(!("datum" in one));
  assert.deepStrictEqual(one.interactionPoints, [
    {x: 0, y: 1, datum: links[0].datum, index: 0},
    {x: 1, y: 1, datum: links[1].datum, index: 1},
  ]);
  // The rest stay with their links.
  assert.deepStrictEqual(
    arrows.map(list => list.map(a => a.key)),
    [[], ["network-arrow-1-s"], ["network-arrow-2-t"], ["network-arrow-3-t"]],
  );
});
