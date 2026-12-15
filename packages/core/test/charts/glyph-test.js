import {describe, it} from "vitest";
import assert from "assert";
import {captureWarnings} from "~test/helpers.js";
import {useJsdom} from "~test/jsdom.js";
import {Plot} from "../../index.ts";
import {
  coerceGlyphBy,
  DONUT_HOLE,
  GLYPH_SHAPES,
  GLYPH_WEDGE_KEY,
  glyphHover,
  glyphLegendOrder,
  glyphNodes,
  glyphRollup,
  glyphsForCircles,
  glyphTooltipRows,
  glyphWedgeAccessor,
  glyphWedgeColor,
  glyphWedgeShown,
  glyphWedgesOf,
  glyphWedgeValue,
  glyphWedgeValues,
  glyphPlaceKeys,
  isGlyphShape,
  leadWithGlyphWedge,
  legendEntryIds,
  pieWedges,
  placeMergedRow,
  plotGlyphEmitter,
  plotGlyphEmitters,
  sharedOrMean,
} from "../../internal.ts";
import accessor from "../../src/utils/accessor.ts";
import constant from "../../src/utils/constant.ts";
import {fieldAccessor} from "../../src/utils/fieldAccessor.ts";

useJsdom();

/** A stand-in viz holding what the glyph helpers read. */
const fake = (schema = {}, rest = {}) => ({
  schema: {
    shape: constant("Pie"),
    groupBy: [accessor("id"), accessor("cat")],
    aggs: {},
    locale: "en-US",
    shapeConfig: {},
    translate: d => d,
    ...schema,
  },
  _glyphChart: true,
  _data: [],
  _hidden: [],
  _solo: [],
  _id: d => d.id,
  _drawLabel: d => `${d.id}`,
  ...rest,
});

const rows = [
  {id: "A", cat: "x", v: 1},
  {id: "A", cat: "y", v: 3},
  {id: "A", cat: "x", v: 1},
];
const indexOf = d => rows.indexOf(d);

describe("pieWedges", () => {
  it("splits a full turn by each value's share, clockwise from the top", () => {
    const wedges = pieWedges([1, 3], 10);
    assert.strictEqual(wedges[0].a0, 0);
    assert.ok(Math.abs(wedges[0].a1 - Math.PI / 2) < 1e-12);
    assert.ok(Math.abs(wedges[1].a1 - 2 * Math.PI) < 1e-12);
    assert.ok(wedges.every(w => w.d.startsWith("M")));
  });

  it("gives an empty wedge for a value that isn't positive", () => {
    const wedges = pieWedges([2, 0, NaN, -1, 2], 10);
    assert.deepStrictEqual(
      wedges.map(w => w.d === ""),
      [false, true, true, true, false],
    );
    assert.ok(Math.abs(wedges[4].a0 - Math.PI) < 1e-12);
    assert.ok(pieWedges([0, 0], 10).every(w => w.d === ""));
  });

  it("leaves a hole for an inner radius", () => {
    const [ring] = pieWedges([1], 10, 5);
    const [disc] = pieWedges([1], 10);
    assert.notStrictEqual(ring.d, disc.d);
    // A full ring is drawn as two circles.
    assert.strictEqual((ring.d.match(/M/g) || []).length, 2);
  });
});

describe("glyph data", () => {
  it("coerceGlyphBy stores a function as is, a key as an accessor", () => {
    const fn = d => d.k;
    assert.strictEqual(coerceGlyphBy(fn), fn);
    assert.strictEqual(coerceGlyphBy("k")({k: 4}), 4);
    assert.strictEqual(coerceGlyphBy(""), undefined);
    assert.strictEqual(coerceGlyphBy(false), undefined);
  });

  it("isGlyphShape names Pie and Donut", () => {
    assert.deepStrictEqual([...GLYPH_SHAPES], ["Pie", "Donut"]);
    assert.ok(isGlyphShape("Pie") && isGlyphShape("Donut"));
    assert.ok(!isGlyphShape("Circle"));
  });

  it("glyphWedgeAccessor takes glyphBy, else the level below the one drawn", () => {
    const glyphBy = d => d.k;
    assert.strictEqual(
      glyphWedgeAccessor(fake({glyphBy}, {_data: rows}), 0),
      glyphBy,
    );
    const viz = fake({}, {_data: rows});
    assert.strictEqual(glyphWedgeAccessor(viz, 0), viz.schema.groupBy[1]);
    assert.strictEqual(glyphWedgeAccessor(viz, 1), undefined);
  });

  it("glyphWedgeAccessor is undefined without glyph rows or glyph support", () => {
    assert.strictEqual(
      glyphWedgeAccessor(fake({shape: constant("Circle")}, {_data: rows}), 0),
      undefined,
    );
    assert.strictEqual(
      glyphWedgeAccessor(fake({}, {_data: rows, _glyphChart: false}), 0),
      undefined,
    );
  });

  it("glyphWedgeValues reads a wedge row's values through wrappers", () => {
    assert.deepStrictEqual(glyphWedgeValues({[GLYPH_WEDGE_KEY]: "x"}), ["x"]);
    assert.deepStrictEqual(
      glyphWedgeValues({
        __d3plus__: true,
        data: {[GLYPH_WEDGE_KEY]: ["x", "y"]},
      }),
      ["x", "y"],
    );
    assert.strictEqual(glyphWedgeValues({id: "A"}), undefined);
    assert.strictEqual(glyphWedgeValues(undefined), undefined);
  });

  it("glyphWedgeShown follows hidden and solo", () => {
    assert.ok(glyphWedgeShown(fake(), "x"));
    assert.ok(!glyphWedgeShown(fake({}, {_hidden: ["x"]}), "x"));
    assert.ok(!glyphWedgeShown(fake({}, {_solo: ["y"]}), "x"));
    assert.ok(glyphWedgeShown(fake({}, {_solo: ["x"]}), "x"));
  });

  it("glyphWedgeValue is the absolute size, or the row count without one", () => {
    assert.strictEqual(glyphWedgeValue(fake(), {v: 5}, 0), 1);
    assert.strictEqual(glyphWedgeValue(fake(), {v: 5}, 0, 3), 3);
    const sized = fake({}, {_size: fieldAccessor("v")});
    assert.strictEqual(glyphWedgeValue(sized, {v: -5}, 0, 3), 5);
    assert.strictEqual(glyphWedgeValue(sized, {v: null}, 0), 0);
    assert.strictEqual(glyphWedgeValue(sized, {v: "n/a"}, 0), 0);
  });

  it("glyphLegendOrder places each wedge value at its legend entry", () => {
    const order = glyphLegendOrder([
      {[GLYPH_WEDGE_KEY]: "b"},
      {id: "no wedge"},
      {[GLYPH_WEDGE_KEY]: ["a", "c"]},
      {[GLYPH_WEDGE_KEY]: "a"},
    ]);
    assert.deepStrictEqual(
      [...order.entries()],
      [
        ["b", 0],
        ["a", 2],
        ["c", 2],
      ],
    );
  });

  it("glyphRollup merges each wedge's rows, stamps shares, and keeps the wedges", () => {
    const viz = fake({}, {_size: fieldAccessor("v")});
    const key = viz.schema.groupBy[1];
    const {wedges, glyph} = glyphRollup(viz, rows, key, indexOf);
    assert.deepStrictEqual(
      wedges.map(w => [w[GLYPH_WEDGE_KEY], w.v, w.share]),
      [
        ["x", 2, 0.4],
        ["y", 3, 0.6],
      ],
    );
    assert.strictEqual(glyph.v, 5);
    assert.deepStrictEqual(glyphWedgesOf(viz, glyph), wedges);
    // The data rows are left as given.
    assert.ok(rows.every(d => !(GLYPH_WEDGE_KEY in d) && !("share" in d)));
  });

  it("glyphRollup shares a glyph out by row count without a size", () => {
    const viz = fake();
    const {wedges} = glyphRollup(viz, rows, viz.schema.groupBy[1], indexOf);
    assert.deepStrictEqual(
      wedges.map(w => [w[GLYPH_WEDGE_KEY], +w.share.toFixed(4)]),
      [
        ["x", 0.6667],
        ["y", 0.3333],
      ],
    );
  });

  it("glyphRollup places the glyph and its wedges where their rows share a place", () => {
    const placed = [
      {id: "A", cat: "x", v: 1, px: 4, py: 7},
      {id: "A", cat: "y", v: 2, px: 4, py: 7},
      {id: "A", cat: "y", v: 3, px: 4, py: 9},
    ];
    const at = d => placed.indexOf(d);
    const viz = fake({}, {_size: fieldAccessor("v"), _xKey: "px", _yKey: "py"});
    const {wedges, glyph} = glyphRollup(viz, placed, accessor("cat"), at);
    assert.deepStrictEqual([glyph.px, glyph.py], [4, 23 / 3]);
    assert.deepStrictEqual(
      wedges.map(w => [w.px, w.py]),
      [
        [4, 7],
        [4, 8],
      ],
    );
    assert.strictEqual(glyph.v, 6, "size still sums");
    // A key `aggs` sets merges as it says.
    const summed = fake(
      {aggs: {px: values => values.length}},
      {_size: fieldAccessor("v"), _xKey: "px", _yKey: "py"},
    );
    const own = glyphRollup(summed, placed, accessor("cat"), at);
    assert.strictEqual(own.glyph.px, 3);
  });

  it("glyphRollup drops hidden wedges from the glyph, and keeps them for the legend", () => {
    const viz = fake({}, {_size: fieldAccessor("v"), _hidden: ["x"]});
    const key = viz.schema.groupBy[1];
    const split = glyphRollup(viz, rows, key, indexOf);
    assert.strictEqual(split.wedges.length, 2);
    assert.strictEqual(split.glyph.v, 3);
    assert.deepStrictEqual(
      glyphWedgesOf(viz, split.glyph).map(w => w.cat),
      ["y"],
    );
    const none = glyphRollup(
      fake({}, {_hidden: ["x", "y"]}),
      rows,
      key,
      indexOf,
    );
    assert.strictEqual(none.glyph, undefined);
  });

  it("glyphWedgesOf orders wedges as the legend does, the rest last by name", () => {
    const viz = fake();
    const glyph = {id: "A"};
    const wedge = value => ({[GLYPH_WEDGE_KEY]: value});
    viz._glyphWedges = new WeakMap([
      [glyph, [wedge("a"), wedge("d"), wedge("c"), wedge("b")]],
    ]);
    const names = () => glyphWedgesOf(viz, glyph).map(w => w[GLYPH_WEDGE_KEY]);
    assert.deepStrictEqual(names(), ["a", "b", "c", "d"], "by name alone");
    viz._glyphOrder = new Map([
      ["c", 0],
      ["a", 1],
    ]);
    assert.deepStrictEqual(names(), ["c", "a", "b", "d"]);
  });

  it("glyphWedgesOf falls back to the row itself", () => {
    const row = {id: "Q"};
    assert.deepStrictEqual(glyphWedgesOf(fake(), row), [row]);
  });

  it("legendEntryIds reads wedge values in a glyph chart, else ids", () => {
    const wedge = {id: ["A", "B"], [GLYPH_WEDGE_KEY]: "x"};
    assert.deepStrictEqual(
      legendEntryIds(fake({}, {_glyphKey: d => d.cat}), wedge, 0),
      ["x"],
    );
    assert.deepStrictEqual(legendEntryIds(fake(), wedge, 0), ["A", "B"]);
    assert.deepStrictEqual(legendEntryIds(fake(), {id: "C"}, 0), ["C"]);
  });

  it("glyphWedgeColor is a single wedge value, else undefined", () => {
    assert.strictEqual(glyphWedgeColor({[GLYPH_WEDGE_KEY]: "x"}), "x");
    assert.strictEqual(
      glyphWedgeColor({[GLYPH_WEDGE_KEY]: ["x", "y"]}),
      undefined,
    );
    assert.strictEqual(glyphWedgeColor({cat: "x"}), undefined);
  });
});

describe("glyph interaction", () => {
  const viz = fake({}, {_glyphKey: d => d.cat, _size: fieldAccessor("v")});

  it("glyphHover matches the hovered wedge's values in every glyph", () => {
    const hover = glyphHover(viz, {[GLYPH_WEDGE_KEY]: "x"});
    assert.ok(hover({[GLYPH_WEDGE_KEY]: "x", id: "B"}, 0));
    assert.ok(!hover({[GLYPH_WEDGE_KEY]: "y"}, 0));
    assert.ok(!hover({id: "A"}, 0));
    assert.strictEqual(glyphHover(viz, {id: "A"}), undefined);
    assert.strictEqual(glyphHover(fake(), {[GLYPH_WEDGE_KEY]: "x"}), undefined);
  });

  it("glyphTooltipRows names the wedge, its size, and its share", () => {
    const row = {[GLYPH_WEDGE_KEY]: "x", v: 1200, __d3plusShare: 0.25};
    assert.deepStrictEqual(glyphTooltipRows(viz, row), [["x", "1.2k (25%)"]]);
    const unsized = fake({}, {_glyphKey: d => d.cat});
    assert.deepStrictEqual(glyphTooltipRows(unsized, row), [["x", "25%"]]);
    assert.deepStrictEqual(glyphTooltipRows(viz, {id: "A"}), []);
    assert.deepStrictEqual(glyphTooltipRows(fake(), row), []);
  });

  it("leadWithGlyphWedge leads the tooltip's rows with the wedge's", () => {
    let tbody = [["Own", "1"]];
    const tooltip = {
      tbody(_) {
        if (!arguments.length) return tbody;
        tbody = _;
        return this;
      },
    };
    leadWithGlyphWedge(tooltip, viz);
    const row = {[GLYPH_WEDGE_KEY]: "x", v: 2, __d3plusShare: 0.5};
    assert.deepStrictEqual(tbody(row, 0), [
      ["x", "2 (50%)"],
      ["Own", "1"],
    ]);
    const plain = {tbody: () => "same"};
    assert.strictEqual(leadWithGlyphWedge(plain, fake()), plain);
  });
});

describe("glyph scene", () => {
  const wedgeRows = [
    {id: "A", cat: "x", v: 1, [GLYPH_WEDGE_KEY]: "x", __d3plusShare: 0.25},
    {id: "A", cat: "y", v: 3, [GLYPH_WEDGE_KEY]: "y", __d3plusShare: 0.75},
  ];
  const glyph = {id: "A", v: 4};
  const viz = fake(
    {},
    {
      _size: fieldAccessor("v"),
      _glyphWedges: new WeakMap([[glyph, wedgeRows]]),
    },
  );
  const config = {fill: d => (d.cat === "x" ? "red" : "blue")};

  it("glyphNodes draws a wedge path per wedge row at the glyph's place", () => {
    const nodes = glyphNodes(
      viz,
      {key: "g", x: 10, y: 20, r: 8, shape: "Pie", row: glyph, index: 3, z: 2},
      config,
    );
    assert.deepStrictEqual(
      nodes.map(n => n.key),
      ["g-wedge-x", "g-wedge-y"],
    );
    assert.ok(nodes.every(n => n.type === "path" && n.shapeType === "Pie"));
    assert.deepStrictEqual(nodes[0].transform, {x: 10, y: 20});
    assert.strictEqual(nodes[0].datum, wedgeRows[0]);
    assert.strictEqual(nodes[0].index, 3);
    assert.strictEqual(nodes[0].z, 2);
    assert.strictEqual(nodes[0].paint.fill, "red");
    assert.strictEqual(nodes[1].paint.fill, "blue");
    // Outlined in the chart's background without a stroke of their own.
    assert.strictEqual(nodes[0].paint.strokeWidth, 1);
    assert.ok(Math.abs(nodes[0].arc.endAngle - Math.PI / 2) < 1e-12);
    assert.strictEqual(nodes[0].aria.label, "A, x, 25%.");
  });

  it("glyphNodes leaves a Donut's hole, and draws nothing without room", () => {
    const [w] = glyphNodes(
      viz,
      {key: "g", x: 0, y: 0, r: 8, shape: "Donut", row: glyph, index: 0},
      config,
    );
    assert.strictEqual(w.arc.innerRadius, 8 * DONUT_HOLE);
    assert.deepStrictEqual(
      glyphNodes(
        viz,
        {key: "g", x: 0, y: 0, r: 0, shape: "Pie", row: glyph, index: 0},
        config,
      ),
      [],
    );
  });

  it("glyphNodes draws a row without wedges as one full disc", () => {
    const nodes = glyphNodes(
      viz,
      {
        key: "g",
        x: 0,
        y: 0,
        r: 5,
        shape: "Pie",
        row: {id: "B", v: 2},
        index: 0,
      },
      config,
    );
    assert.strictEqual(nodes.length, 1);
    assert.ok(Math.abs(nodes[0].arc.endAngle - 2 * Math.PI) < 1e-12);
    assert.strictEqual(nodes[0].aria.label, "B.");
  });

  it("glyphsForCircles swaps each circle for its glyph, and drops labels unless kept", () => {
    const circle = {
      type: "circle",
      key: "A",
      cx: 0,
      cy: 0,
      r: 6,
      transform: {x: 4, y: 5},
      datum: {data: glyph, i: 1},
    };
    const label = {type: "text", key: "A-label", datum: glyph};
    const hit = {type: "rect", key: "A::hit", datum: glyph};
    const group = {type: "group", key: "grp", children: [circle, label]};
    const out = glyphsForCircles(viz, [group, hit], "Pie", config, false);
    assert.strictEqual(out.length, 1);
    assert.deepStrictEqual(
      out[0].children.map(n => n.key),
      ["A-wedge-x", "A-wedge-y"],
    );
    assert.deepStrictEqual(out[0].children[0].transform, {x: 4, y: 5});
    const kept = glyphsForCircles(viz, [circle, label], "Pie", config, true);
    assert.deepStrictEqual(
      kept.map(n => n.key),
      ["A-wedge-x", "A-wedge-y", "A-label"],
    );
  });

  it("plotGlyphEmitter draws through the chart's Circle emitter", () => {
    const circle = {
      type: "circle",
      key: "A",
      cx: 0,
      cy: 0,
      r: 6,
      transform: {x: 0, y: 0},
      datum: {data: glyph, i: 0},
    };
    const calls = [];
    const emitter = plotGlyphEmitter((ctx, key) => {
      calls.push([key, ctx.shapeConfig.label]);
      return [circle, {type: "text", key: "t", datum: glyph}];
    });
    const out = emitter({viz, shapeConfig: {}, values: []}, "Pie");
    assert.deepStrictEqual(calls, [["Circle", undefined]]);
    assert.deepStrictEqual(
      out.map(n => n.key),
      ["A-wedge-x", "A-wedge-y"],
    );
    const own = (ctx, key) => {
      calls.push(["own", key]);
      return [];
    };
    plotGlyphEmitter(() => [])(
      {
        viz: {...viz, _plotShapeEmitters: {Circle: own}},
        shapeConfig: {},
        values: [],
      },
      "Donut",
    );
    assert.deepStrictEqual(calls[1], ["own", "Circle"]);
  });

  it("plotGlyphEmitters gives an emitter for each glyph shape", () => {
    const emitters = plotGlyphEmitters(() => []);
    assert.deepStrictEqual(Object.keys(emitters), ["Pie", "Donut"]);
    assert.deepStrictEqual(
      emitters.Pie({viz, shapeConfig: {}, values: []}, "Pie"),
      [],
    );
  });
});

it("shapeConfig takes Pie and Donut glyph configs with a Circle's keys", () => {
  const warnings = captureWarnings(() => {
    new Plot().config({
      shapeConfig: {Pie: {label: d => d.id}, Donut: {strokWidth: 2}},
    });
  });
  assert.deepStrictEqual(warnings, [
    'Plot.shapeConfig() received unknown property "Donut.strokWidth".',
  ]);
});

describe("glyph placement", () => {
  it("glyphPlaceKeys lists the keys a chart places by, less those aggs sets", () => {
    const plot = fake({aggs: {py: () => 0}}, {_xKey: "px", _yKey: "py"});
    assert.deepStrictEqual(glyphPlaceKeys(plot), ["px"]);
    const matrix = fake({row: fieldAccessor("r"), column: fieldAccessor("c")});
    assert.deepStrictEqual(glyphPlaceKeys(matrix), ["r", "c"]);
    assert.deepStrictEqual(glyphPlaceKeys(fake({row: d => d.r})), []);
  });

  it("sharedOrMean gives the value rows share, else their mean", () => {
    assert.strictEqual(sharedOrMean([3, 3, undefined, null]), 3);
    assert.strictEqual(sharedOrMean([1, 2, 6]), 3);
    assert.strictEqual(sharedOrMean(["a", "a"]), "a");
    assert.strictEqual(sharedOrMean(["a", "b"]), undefined);
    assert.strictEqual(sharedOrMean([1, "b"]), undefined);
    assert.strictEqual(sharedOrMean([]), undefined);
    const day = new Date(2024, 0, 1);
    assert.strictEqual(sharedOrMean([day, new Date(+day)]), day);
    assert.strictEqual(
      +sharedOrMean([day, new Date(+day + 2000)]),
      +day + 1000,
    );
  });

  it("placeMergedRow writes each key's shared value, and leaves disagreements without a mean", () => {
    const merged = {x: 9, k: ["a", "b"]};
    placeMergedRow(
      merged,
      [
        {x: 3, k: "a"},
        {x: 6, k: "b"},
      ],
      ["x", "k"],
    );
    assert.deepStrictEqual(merged, {x: 4.5, k: ["a", "b"]});
  });
});
