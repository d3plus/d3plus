import {it, vi} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {BarChart, Network} from "../../index.ts";
import {
  SCENE_ANNOTATION_KINDS,
  sceneAnnotationDefaults,
  sceneAnnotationLayers,
  sceneAnnotationList,
  viewFrame,
  viewMarks,
} from "../../src/charts/features/sceneAnnotations.ts";
import {
  chartCellsNode,
  chartOverlayLayers,
  chartViews,
} from "../../src/charts/viz/chartOverlay.ts";

useJsdom();

// Annotations on charts without axes: laid out over the chart's view.

const wrap = (row, i = 0) => ({__d3plus__: true, data: row, i, id: row.id});

/** A Network-like chart with two node circles drawn in its scene. */
const chart = annotations => {
  const viz = new Network();
  viz._id = d => d.id;
  viz._drawLabel = d => `${d.id}`;
  viz._margin = {top: 10, right: 0, bottom: 0, left: 20};
  viz.schema.width = 420;
  viz.schema.height = 310;
  viz._chartScene = [
    {type: "circle", key: "a", cx: 100, cy: 100, r: 10, datum: wrap({id: "a"})},
    {
      type: "circle",
      key: "b",
      cx: 300,
      cy: 200,
      r: 10,
      datum: wrap({id: "b"}, 1),
    },
  ];
  viz._chartTransform = {x: 20, y: 10};
  if (annotations) viz.annotations(annotations);
  return viz;
};

/** Every node of a list, at any depth. */
const flat = nodes =>
  nodes.flatMap(n => [n, ...(n.children ? flat(n.children) : [])]);

it("SCENE_ANNOTATION_KINDS: callouts and enclosures", () => {
  assert.deepStrictEqual([...SCENE_ANNOTATION_KINDS], ["Callout", "Enclose"]);
});

it("sceneAnnotationList: keeps callouts and enclosures, warns once per other kind", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const viz = chart([
    {shape: "Callout", data: []},
    {shape: "Bracket", from: 0, to: 1},
    {shape: "Bracket", from: 1, to: 2},
    {shape: "Enclose", ids: ["a"]},
    {shape: "Rect", data: []},
    null,
  ]);
  try {
    const list = sceneAnnotationList(viz);
    assert.deepStrictEqual(
      list.map(d => d.shape),
      ["Callout", "Enclose"],
    );
    sceneAnnotationList(viz);
    const messages = warn.mock.calls.map(c => c[0]);
    assert.strictEqual(messages.length, 2, messages.join("\n"));
    assert.ok(messages[0].includes('"Bracket"'));
    assert.ok(messages[1].includes('"Rect"'));
  } finally {
    warn.mockRestore();
  }
});

it("viewMarks / viewFrame: the marks wrapped in their transforms; the area as the plot", () => {
  const view = {
    key: "p/",
    marks: [{type: "rect", key: "r", x: 0, y: 0, width: 1, height: 1}],
    chain: [
      {x: 1, y: 2, scale: 2},
      {x: 5, y: 5},
    ],
    area: {x: 10, y: 20, width: 100, height: 50},
  };
  const [outer] = viewMarks(view);
  assert.deepStrictEqual(outer.transform, {x: 1, y: 2, scale: 2});
  assert.deepStrictEqual(outer.children[0].transform, {x: 5, y: 5});
  assert.strictEqual(outer.children[0].children[0].key, "r");
  assert.strictEqual(outer.key, "p/view-0");
  assert.deepStrictEqual(viewFrame(view), {
    plot: {x0: 10, y0: 20, x1: 110, y1: 70},
    axes: {},
  });
});

it("chartViews: the whole chart, zoom then chart transform; or a view per panel", () => {
  const viz = chart();
  viz._zoomTransform = {x: 5, y: 6, scale: 2};
  const [view] = chartViews(viz);
  assert.deepStrictEqual(view.chain, [
    {x: 5, y: 6, scale: 2},
    {x: 20, y: 10},
  ]);
  assert.deepStrictEqual(view.area, {x: 20, y: 10, width: 400, height: 300});
  viz._facetPanels = [
    {key: "facet-a", scene: [], area: {x: 0, y: 0, width: 10, height: 10}},
    {
      key: "facet-b",
      scene: [],
      chartTransform: {x: 3, y: 4},
      area: {x: 10, y: 0, width: 10, height: 10},
    },
  ];
  const panels = chartViews(viz);
  assert.deepStrictEqual(
    panels.map(p => [p.key, p.chain.length]),
    [
      ["facet-a/", 1],
      ["facet-b/", 2],
    ],
  );
});

it("sceneAnnotationLayers: callouts and enclosures in front, anchored on the marks by id", () => {
  const viz = chart([
    {shape: "Callout", data: [{id: "a", label: "Node A", dx: 0, dy: -50}]},
    {shape: "Enclose", ids: ["a", "b"], label: "Both"},
    {shape: "Callout", data: [{id: "missing", label: "Gone"}]},
  ]);
  const layers = sceneAnnotationLayers(viz, chartViews(viz));
  const back = flat(layers.back);
  const front = flat(layers.front);
  const cards = flat(layers.cards);
  assert.deepStrictEqual(back, [], "nothing behind the marks by default");
  const outline = front.find(n => String(n.key).endsWith("-enclosure"));
  assert.ok(outline, "the enclosure in front");
  assert.strictEqual(outline.paint.fill, "none", "with no fill");
  const label = cards.find(
    n => n.type === "text" && n.lines[0].text === "Node A",
  );
  assert.ok(label, "the callout's text, on its card");
  const connector = front.find(n => String(n.key).endsWith("-connector"));
  // The anchor: node a at (100, 100) in chart space, moved by the chart
  // transform, the arrow's tip at its edge, 10px above.
  const [, end] = connector.points;
  assert.ok(
    Math.abs(end[0] - 120) < 1 && end[1] <= 100 && end[1] > 85,
    `the connector ends at a's edge: ${end}`,
  );
  const marker = front.find(n => String(n.key).endsWith("-marker"));
  assert.ok(marker.d.startsWith("M120,100"), marker.d);
  assert.ok(
    !cards.some(n => n.type === "text" && n.lines[0].text === "Gone"),
    "a missing id draws nothing",
  );
  assert.ok(
    [...back, ...front, ...cards].every(
      n => n.interactive === false || n.type === "group",
    ),
  );
});

it("sceneAnnotationLayers: an enclosure's own layer and fill stand", () => {
  const viz = chart([
    {shape: "Enclose", ids: ["a", "b"], layer: "back", fill: "#ff0000"},
  ]);
  const layers = sceneAnnotationLayers(viz, chartViews(viz));
  const outline = flat(layers.back).find(n =>
    String(n.key).endsWith("-enclosure"),
  );
  assert.ok(outline, "behind the marks");
  assert.strictEqual(outline.paint.fill, "#ff0000");
});

it("sceneAnnotationDefaults: callouts lose droplines, enclosures default to no fill", () => {
  const callout = sceneAnnotationDefaults({shape: "Callout", data: []});
  assert.strictEqual(callout.dropline(), false);
  assert.strictEqual(
    sceneAnnotationDefaults({shape: "Enclose", ids: []}).fill,
    "none",
  );
  assert.strictEqual(
    sceneAnnotationDefaults({shape: "Enclose", ids: [], fill: false}).fill,
    false,
  );
});

it("sceneAnnotationLayers: nothing without annotations", () => {
  const viz = chart();
  assert.deepStrictEqual(sceneAnnotationLayers(viz, chartViews(viz)), {
    back: [],
    front: [],
    cards: [],
  });
});

it("chartOverlayLayers: reused while the scene and view hold, redone when the view moves", () => {
  const viz = chart([{shape: "Callout", data: [{id: "a", label: "A"}]}]);
  const first = chartOverlayLayers(viz);
  assert.ok(flat(first.cards).some(n => n.type === "text"));
  assert.strictEqual(chartOverlayLayers(viz), first, "reused");
  viz._zoomTransform = {x: 0, y: 0, scale: 2};
  const zoomed = chartOverlayLayers(viz);
  assert.notStrictEqual(zoomed, first, "laid out again on zoom");
  const label = layers =>
    flat(layers.cards).find(n => n.type === "text").transform;
  assert.notDeepStrictEqual(label(zoomed), label(first));
});

it("chartOverlayLayers: a Plot draws its own annotations", () => {
  const viz = new BarChart().annotations([
    {shape: "Callout", data: [{id: "a", label: "A"}]},
  ]);
  viz._chartScene = [];
  viz._margin = {top: 0, right: 0, bottom: 0, left: 0};
  assert.deepStrictEqual(chartOverlayLayers(viz), {
    back: [],
    front: [],
    cards: [],
  });
});

it("chartCellsNode: the layers around the zoom group, under the clip", () => {
  const viz = chart([
    {shape: "Callout", data: [{id: "a", label: "A"}]},
    {shape: "Enclose", ids: ["a"], layer: "back"},
  ]);
  const body = [{type: "group", key: "viz-zoom", children: []}];
  const clip = {type: "rect", x: 0, y: 0, width: 10, height: 10};
  const node = chartCellsNode(viz, body, clip);
  assert.strictEqual(node.key, "viz-chart-cells");
  assert.strictEqual(node.clip, clip);
  assert.deepStrictEqual(
    node.children.map(n => n.key),
    [
      "viz-annotations-back",
      "viz-zoom",
      "viz-annotations-front",
      "viz-annotations-cards",
    ],
  );
  const bare = chartCellsNode(chart(), body, undefined);
  assert.deepStrictEqual(
    bare.children.map(n => n.key),
    ["viz-zoom"],
  );
  assert.ok(!("clip" in bare));
});

it("chartCellsNode: annotations fade with the marks they name", () => {
  const viz = chart([
    {shape: "Callout", data: [{id: "a", label: "A"}]},
    {
      shape: "Callout",
      xRef: "plot",
      yRef: "plot",
      data: [{x: 0.5, y: 0.2, label: "Free"}],
    },
  ]);
  viz._active = d => d.id === "b";
  const node = chartCellsNode(viz, [], undefined);
  const texts = flat(node.children).filter(n => n.type === "text");
  const by = label => texts.find(n => n.lines[0].text === label);
  assert.strictEqual(by("A").paint.opacity, 0.25, "with node a");
  assert.strictEqual(
    by("Free").paint.opacity ?? 1,
    1,
    "a callout about no mark",
  );
});
