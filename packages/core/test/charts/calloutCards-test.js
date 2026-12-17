import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../index.ts";
import {
  belowCards,
  CARD_SUFFIX,
  CARDS_KEY,
  cardGroup,
  cardsLayer,
  isCard,
  liftCards,
} from "../../src/charts/features/calloutCards.ts";
import {settleAnnotations} from "../../src/charts/features/annotationDeferred.ts";
import {chartCellsNode} from "../../src/charts/viz/chartOverlay.ts";
import {withPyramidChildren} from "../../src/charts/Pyramid/scene.ts";

useJsdom();

// Callout cards draw above every other annotation and the chart's marks.

const leaf = key => ({type: "rect", key, x: 0, y: 0, width: 1, height: 1});
const group = (key, children) => ({type: "group", key, children});

/** Every leaf of a list, in paint order. */
const leaves = nodes =>
  nodes.flatMap(n => (n.type === "group" ? leaves(n.children) : [n]));

it("cardGroup / isCard: a row's box and text in one inert group", () => {
  const card = cardGroup("annotation-front-0-1", [leaf("box"), leaf("label")]);
  assert.strictEqual(card.key, `annotation-front-0-1${CARD_SUFFIX}`);
  assert.strictEqual(card.interactive, false);
  assert.deepStrictEqual(
    card.children.map(n => n.key),
    ["box", "label"],
  );
  assert.ok(isCard(card));
  assert.ok(!isCard(leaf(`x${CARD_SUFFIX}`)), "only a group");
  assert.ok(!isCard(group("annotation-front-0", [])));
});

it("liftCards: takes the cards out of the groups, at any depth, in order", () => {
  const a = cardGroup("a", [leaf("a-box")]);
  const b = cardGroup("b", [leaf("b-box")]);
  const nodes = [
    group("annotation-front-0", [leaf("a-connector"), a]),
    group("annotation-front-1", [group("inner", [b]), leaf("enclosure")]),
  ];
  assert.deepStrictEqual(liftCards(nodes), [a, b]);
  assert.deepStrictEqual(
    leaves(nodes).map(n => n.key),
    ["a-connector", "enclosure"],
    "what is left stays in place",
  );
  assert.deepStrictEqual(liftCards(nodes), [], "nothing left to lift");
});

it("settleAnnotations: lifts a Plot's front cards out of its annotation groups, dropping the ones left empty", () => {
  const card = cardGroup("annotation-back-0-0", [leaf("box")]);
  const stray = cardGroup("marks-0", [leaf("box")]);
  const nodes = [
    group("annotation-back-0", [card]),
    group("marks", [stray]),
    group("annotation-front-0", [
      leaf("annotation-front-0-0-connector"),
      cardGroup("annotation-front-0-0", [leaf("box")]),
    ]),
  ];
  const cards = settleAnnotations(nodes);
  assert.deepStrictEqual(
    cards.map(n => n.key),
    [`annotation-front-0-0${CARD_SUFFIX}`],
  );
  assert.deepStrictEqual(
    nodes.map(n => n.key),
    ["annotation-back-0", "marks", "annotation-front-0"],
    "a callout behind the data keeps its card; the marks are left alone",
  );
  assert.strictEqual(nodes[0].children[0], card);
  assert.strictEqual(nodes[1].children[0], stray);
  const front = [
    group("annotation-front-1", [cardGroup("annotation-front-1-0", [])]),
  ];
  assert.strictEqual(settleAnnotations(front).length, 1);
  assert.deepStrictEqual(front, [], "the emptied group goes");
});

it("cardsLayer: one inert group on top, or nothing", () => {
  assert.deepStrictEqual(cardsLayer([]), []);
  const clip = {type: "rect", x: 0, y: 0, width: 5, height: 5};
  const [layer] = cardsLayer([leaf("c")], {clip});
  assert.strictEqual(layer.key, CARDS_KEY);
  assert.strictEqual(layer.interactive, false);
  assert.strictEqual(layer.clip, clip);
  assert.deepStrictEqual(
    layer.children.map(n => n.key),
    ["c"],
  );
});

it("belowCards: added nodes go under the cards layer, or at the end", () => {
  const keys = list => list.map(n => n.key);
  const body = [leaf("marks"), group(CARDS_KEY, []), leaf("badge")];
  assert.deepStrictEqual(keys(belowCards(body, [leaf("hover")])), [
    "marks",
    "hover",
    CARDS_KEY,
    "badge",
  ]);
  assert.deepStrictEqual(keys(belowCards([leaf("marks")], [leaf("hover")])), [
    "marks",
    "hover",
  ]);
  const panel = [leaf("marks"), group(`p/${CARDS_KEY}`, [])];
  assert.deepStrictEqual(
    keys(belowCards(panel, [leaf("hover")], `p/${CARDS_KEY}`)),
    ["marks", "hover", `p/${CARDS_KEY}`],
    "a small-multiples panel's own layer",
  );
  assert.strictEqual(body.length, 3, "the body is left as it was");
});

it("withPyramidChildren: outlines and titles go under the callout cards", () => {
  const cards = group(CARDS_KEY, []);
  const flat = withPyramidChildren(
    [leaf("bars"), cards],
    [leaf("outline")],
    [leaf("titles")],
  );
  assert.deepStrictEqual(
    flat.map(n => n.key),
    ["bars", "outline", "titles", CARDS_KEY],
  );
  const zoomed = withPyramidChildren(
    [group("plot-zoom-content", [leaf("bars")]), cards],
    [leaf("outline")],
    [leaf("titles")],
  );
  assert.deepStrictEqual(
    zoomed.map(n => n.key),
    ["plot-zoom-content", "titles", CARDS_KEY],
  );
  assert.deepStrictEqual(
    zoomed[0].children.map(n => n.key),
    ["bars", "outline"],
  );
});

const wrap = (row, i) => ({__d3plus__: true, data: row, i, id: row.id});

/** A Network-like chart with three nodes drawn in its scene. */
const chart = annotations => {
  const viz = new Network();
  viz._id = d => d.id;
  viz._drawLabel = d => `${d.id}`;
  viz._margin = {top: 0, right: 0, bottom: 0, left: 0};
  viz.schema.width = 400;
  viz.schema.height = 300;
  viz._chartScene = [
    ["a", 100, 100],
    ["b", 200, 150],
    ["c", 140, 220],
  ].map(([id, cx, cy], i) => ({
    type: "circle",
    key: id,
    cx,
    cy,
    r: 12,
    datum: wrap({id}, i),
    paint: {fill: "#4c6ef5"},
  }));
  viz.annotations(annotations);
  return viz;
};

/** The chart cells' leaves in paint order, and where the first leaf of the top cards layer is. */
const paintOrder = viz => {
  const cells = chartCellsNode(viz, [group("viz-zoom", viz._chartScene)]);
  const keyed = (nodes, card = false, top = false) =>
    nodes.flatMap(n =>
      n.type === "group"
        ? keyed(
            n.children,
            card || isCard(n),
            top || n.key === "viz-annotations-cards",
          )
        : [{key: String(n.key), card, top}],
    );
  const all = keyed(cells.children);
  return {all, first: all.findIndex(e => e.top)};
};

it("chartCellsNode: a front callout's card paints after the enclosures, connectors and marks; a back one stays behind", () => {
  const viz = chart([
    // A callout behind the marks, and one listed before an enclosure.
    {shape: "Callout", layer: "back", data: [{id: "c", label: "Back note"}]},
    {shape: "Callout", data: [{id: "a", label: "Front note"}]},
    {shape: "Enclose", ids: ["a", "b", "c"], label: "All three"},
  ]);
  const {all, first} = paintOrder(viz);
  assert.ok(first > 0, "the cards are drawn");
  assert.ok(
    all.slice(first).every(e => e.card && e.top),
    `nothing paints over a card: ${all.map(e => e.key)}`,
  );
  const after = key => all.findIndex(e => e.key.endsWith(key)) < first;
  assert.ok(after("-enclosure"), "over the enclosure");
  assert.ok(after("-connector") || after("-connector-curve"));
  assert.ok(all.findIndex(e => e.key === "a") < first, "over the marks");
  const boxes = all.filter(e => e.card && e.key.endsWith("-box"));
  assert.deepStrictEqual(
    boxes.map(e => e.top),
    [false, true],
    "the back callout's card stays in its layer",
  );
  const back = all.findIndex(e => e.card && !e.top);
  assert.ok(
    back < all.findIndex(e => e.key === "a"),
    "the back callout's card paints behind the marks",
  );
});

it("chartCellsNode: the cards stay on top, and fade with their marks, while others are active", () => {
  const viz = chart([
    {shape: "Callout", data: [{id: "a", label: "Front note"}]},
    {shape: "Enclose", ids: ["a", "b"], label: "Pair"},
  ]);
  viz._active = d => d.id === "c";
  const cells = chartCellsNode(viz, [group("viz-zoom", viz._chartScene)]);
  const cards = cells.children.find(n => n.key === "viz-annotations-cards");
  assert.strictEqual(cells.children.at(-1), cards, "the last layer");
  const box = leaves(cards.children).find(n => n.key.endsWith("-box"));
  assert.ok(box.paint.opacity < 1, "faded with node a");
});
