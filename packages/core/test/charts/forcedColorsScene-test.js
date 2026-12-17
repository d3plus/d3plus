import {it} from "vitest";
import assert from "assert";

import {
  FORCED_DASHES,
  FORCED_LINE_SWATCH,
  FORCED_TEXTURES,
  forcedColorsScene,
  forcedDash,
  forcedSeriesMemo,
  forcedTexture,
  paintColor,
} from "../../src/charts/viz/forcedColorsScene.ts";
import {SYSTEM_COLORS} from "../../src/charts/viz/forcedColors.ts";

const palette = SYSTEM_COLORS;

const group = (key, children) => ({type: "group", key, children});
const rect = (key, fill, extra = {}) => ({
  type: "rect",
  key,
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  datum: {id: key},
  paint: {fill, stroke: fill, strokeWidth: 0},
  ...extra,
});
const line = (key, stroke, extra = {}) => ({
  type: "path",
  key,
  d: "M0,0L10,10",
  datum: {id: key},
  paint: {fill: "none", stroke, strokeWidth: 2},
  ...extra,
});
const text = (key, fill) => ({
  type: "text",
  key,
  x: 0,
  y: 0,
  lines: [{text: key, x: 0, y: 0}],
  paint: {fill},
});
const scene = children => ({
  width: 100,
  height: 50,
  root: group("viz-root", children),
});
const run = (s, extra = {}) =>
  forcedColorsScene(s, {palette, memo: forcedSeriesMemo(), ...extra});
const find = (node, key) => {
  if (node.key === key) return node;
  for (const c of node.children || []) {
    const hit = find(c, key);
    if (hit) return hit;
  }
  return undefined;
};

it("paintColor reads a fill's color: plain, texture, or gradient", () => {
  assert.strictEqual(paintColor("red"), "#ff0000");
  assert.strictEqual(paintColor("rgb(0, 0, 255)"), "#0000ff");
  assert.strictEqual(
    paintColor(`pattern:${JSON.stringify({background: "#00ff00"})}`),
    "#00ff00",
  );
  assert.strictEqual(
    paintColor(`gradient:${JSON.stringify({stops: [{color: "#123456"}]})}`),
    "#123456",
  );
  assert.strictEqual(paintColor("pattern:{oops"), "pattern:{oops");
  assert.strictEqual(paintColor("Canvas"), "Canvas", "unparsed colors pass");
});

it("forcedTexture: a plain background first, then textures in text color", () => {
  assert.strictEqual(forcedTexture(0, palette), "Canvas");
  const t = forcedTexture(1, palette);
  assert.ok(t.startsWith("pattern:"));
  const config = JSON.parse(t.slice(8));
  assert.strictEqual(config.background, "Canvas");
  assert.strictEqual(config.stroke, "CanvasText");
  assert.strictEqual(config.texture, "lines");
  assert.strictEqual(
    forcedTexture(FORCED_TEXTURES.length + 1, palette),
    t,
    "cycles past the last texture",
  );
  const crosses = JSON.parse(forcedTexture(4, palette).slice(8));
  assert.strictEqual(crosses.texture, "paths");
  assert.strictEqual(crosses.d, "crosses");
});

it("forcedDash: solid first, then distinct dashes, cycling", () => {
  assert.deepStrictEqual(forcedDash(0), []);
  assert.deepStrictEqual(forcedDash(1), [8, 4]);
  assert.deepStrictEqual(forcedDash(FORCED_DASHES.length + 2), forcedDash(2));
  assert.strictEqual(
    new Set(FORCED_DASHES.map(d => d.join())).size,
    FORCED_DASHES.length,
  );
});

it("forcedSeriesMemo starts empty", () => {
  const memo = forcedSeriesMemo();
  assert.strictEqual(memo.fills.size, 0);
  assert.strictEqual(memo.strokes.size, 0);
});

it("forcedColorsScene textures each filled series and outlines it", () => {
  const input = scene([
    group("viz-chart-cells", [
      rect("a1", "#ff0000"),
      rect("b1", "#0000ff"),
      rect("a2", "rgb(255, 0, 0)"),
    ]),
    group("viz-legend", [rect("legend-b", "#0000ff")]),
  ]);
  const out = run(input);
  const a1 = find(out.root, "a1").paint;
  const b1 = find(out.root, "b1").paint;
  assert.strictEqual(a1.fill, "Canvas", "the first series is a plain outline");
  assert.strictEqual(a1.stroke, "CanvasText");
  assert.strictEqual(a1.strokeWidth, 1);
  assert.ok(b1.fill.startsWith("pattern:"), "the second is textured");
  assert.strictEqual(find(out.root, "a2").paint.fill, a1.fill, "same color");
  assert.strictEqual(
    find(out.root, "legend-b").paint.fill,
    b1.fill,
    "a legend swatch matches its series",
  );
  assert.strictEqual(
    find(input.root, "a1").paint.fill,
    "#ff0000",
    "the input is untouched",
  );
});

it("forcedColorsScene dashes each stroked series, keeping a dash of its own", () => {
  const out = run(
    scene([
      group("viz-chart-cells", [
        line("l1", "#ff0000"),
        line("l2", "#00ff00"),
        line("l3", "#0000ff", {
          paint: {fill: "none", stroke: "#0000ff", strokeDasharray: [3, 3]},
        }),
        line("l4", "#ff00ff", {
          paint: {fill: "none", stroke: "#ff00ff", strokeDasharray: [0]},
        }),
        line("connector", "#00ff00", {interactive: false}),
      ]),
    ]),
  );
  const p = key => find(out.root, key).paint;
  assert.strictEqual(p("l1").stroke, "CanvasText");
  assert.strictEqual(p("l1").strokeDasharray, undefined, "the first is solid");
  assert.deepStrictEqual(p("l2").strokeDasharray, [8, 4]);
  assert.deepStrictEqual(p("l3").strokeDasharray, [3, 3], "own dash kept");
  assert.deepStrictEqual(
    p("l4").strokeDasharray,
    [2, 3],
    "a [0] dash is solid",
  );
  assert.strictEqual(p("connector").strokeDasharray, undefined);
  assert.strictEqual(p("connector").stroke, "CanvasText");
});

it("forcedColorsScene paints chrome in the palette's pair", () => {
  const out = run(
    scene([
      {
        type: "rect",
        key: "viz-background",
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        paint: {fill: "#fff"},
      },
      group("viz-chart-cells", [
        group("plot-y-axis-grid", [
          {
            type: "line",
            key: "grid-0",
            x1: 0,
            y1: 0,
            x2: 1,
            y2: 1,
            paint: {stroke: "#eee"},
          },
        ]),
        group("plot-x-axis", [
          {...line("tick", "#333"), paint: {fill: "#fff", stroke: "#333"}},
          text("2020", "#333"),
        ]),
        {...rect("inset", "#ffffff"), datum: undefined},
        text("label", "#fff"),
      ]),
      group("viz-timeline", [rect("selection", "#228be6")]),
      text("viz-title", "#212529"),
      {...line("viz-focus-ring-rect", "#000"), datum: undefined},
      {...line("viz-focus-halo-rect", "#fff"), datum: undefined},
    ]),
    {accent: "#228be6"},
  );
  const p = key => find(out.root, key).paint;
  assert.strictEqual(p("viz-background").fill, "Canvas");
  assert.strictEqual(p("grid-0").stroke, "CanvasText", "gridlines as axes");
  assert.strictEqual(p("tick").fill, "Canvas", "axes are chrome");
  assert.strictEqual(p("tick").stroke, "CanvasText");
  assert.strictEqual(p("tick").strokeDasharray, undefined);
  assert.strictEqual(p("2020").fill, "CanvasText");
  assert.strictEqual(find(out.root, "2020").halo, undefined);
  assert.strictEqual(p("inset").fill, "Canvas", "datum-less fills are chrome");
  assert.strictEqual(p("label").fill, "CanvasText");
  assert.strictEqual(p("label").stroke, "Canvas", "mark labels get a halo");
  assert.strictEqual(find(out.root, "label").halo, true);
  assert.strictEqual(p("selection").fill, "Highlight", "the accent highlights");
  assert.strictEqual(p("viz-title").fill, "CanvasText");
  assert.strictEqual(p("viz-focus-ring-rect").stroke, "Highlight");
  assert.strictEqual(p("viz-focus-halo-rect").stroke, "Canvas");
  assert.strictEqual(
    out.root.children.filter(c => c.key === "viz-background").length,
    1,
    "a painted background is not doubled",
  );
});

it("forcedColorsScene grays a hidden legend entry and adds a background", () => {
  const out = run(
    scene([
      group("viz-legend", [rect("hidden", "#aaa"), rect("shown", "red")]),
    ]),
    {hidden: "#aaaaaa", background: true},
  );
  const p = key => find(out.root, key).paint;
  assert.strictEqual(p("hidden").fill, "Canvas");
  assert.strictEqual(p("hidden").stroke, "GrayText");
  assert.strictEqual(p("shown").fill, "Canvas", "takes the first texture");
  const bg = out.root.children[0];
  assert.strictEqual(bg.key, "viz-background");
  assert.deepStrictEqual(
    [bg.width, bg.height, bg.paint.fill],
    [100, 50, "Canvas"],
  );
});

it("forcedColorsScene keeps images, overlays, and gradients' marks outlined", () => {
  const image = {
    type: "image",
    key: "tile",
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    href: "x",
  };
  const overlay = {
    type: "htmlOverlay",
    key: "html",
    x: 0,
    y: 0,
    html: "<b></b>",
  };
  const grad = `gradient:${JSON.stringify({type: "linear", from: [0, 0], to: [1, 0], stops: [{offset: 0, color: "#f00"}]})}`;
  const out = run(
    scene([group("viz-colorScale", [image, overlay, rect("ramp", grad)])]),
  );
  assert.strictEqual(find(out.root, "tile"), image);
  assert.strictEqual(find(out.root, "html"), overlay);
  assert.strictEqual(find(out.root, "ramp").paint.fill, "Canvas");
  assert.strictEqual(find(out.root, "ramp").paint.stroke, "CanvasText");
});

it("forcedColorsScene keeps a series' texture across draws through the memo", () => {
  const memo = forcedSeriesMemo();
  const draw = colors =>
    forcedColorsScene(
      scene([
        group(
          "viz-chart-cells",
          colors.map(c => rect(c, c)),
        ),
      ]),
      {palette, memo},
    );
  const first = draw(["#ff0000", "#00ff00", "#0000ff"]);
  const second = draw(["#0000ff"]);
  assert.strictEqual(
    find(second.root, "#0000ff").paint.fill,
    find(first.root, "#0000ff").paint.fill,
  );
});

it("forcedTexture: a lit mark's texture draws in highlight, the first fills solid", () => {
  assert.strictEqual(forcedTexture(0, palette, true), "Highlight");
  const lit = forcedTexture(1, palette, true);
  assert.ok(lit.startsWith("pattern:") && lit.includes("Highlight"));
  assert.ok(!lit.includes("CanvasText"));
  assert.notStrictEqual(lit, forcedTexture(1, palette));
});

it("forcedColorsScene paints the emphasized marks in highlight", () => {
  const out = run(
    scene([
      group("viz-chart-cells", [
        rect("a", "#ff0000"),
        rect("b", "#00ff00"),
        line("c", "#0000ff"),
        line("d", "#ff00ff"),
      ]),
    ]),
    {
      emphasized: node =>
        node.key === "a" || node.key === "b" || node.key === "c",
    },
  );
  const a = find(out.root, "a").paint;
  assert.strictEqual(a.fill, "Highlight", "the plain series fills");
  assert.strictEqual(a.stroke, "Highlight");
  assert.ok(a.strokeWidth >= 2, "a heavier outline");
  const b = find(out.root, "b").paint;
  assert.ok(b.fill.startsWith("pattern:") && b.fill.includes("Highlight"));
  assert.strictEqual(b.stroke, "Highlight");
  assert.strictEqual(find(out.root, "c").paint.stroke, "Highlight");
  assert.strictEqual(find(out.root, "d").paint.stroke, "CanvasText");
});

it("forcedColorsScene draws a line legend entry as a dashed line", () => {
  const datum = id => ({__d3plus__: true, id, shape: "Line"});
  const swatch = (id, fill) => ({
    ...rect(`${id}_1_`, fill),
    x: -16,
    y: -1,
    width: 32,
    height: 2,
    datum: datum(id),
    interactionGroup: "legend",
    transform: {x: 20, y: 10, scale: 1, rotate: 0},
  });
  const dot = id => ({
    type: "circle",
    key: `${id}_1_`,
    r: 3,
    datum: datum(id),
    interactionGroup: "legend",
    paint: {fill: "#0000ff"},
  });
  const memo = forcedSeriesMemo();
  const out = run(
    scene([
      group("viz-chart-cells", [line("x", "#ff0000"), line("y", "#0000ff")]),
      group("viz-legend", [
        group("Circle-group", [dot("x"), dot("y")]),
        group("Rect-group", [
          swatch("x", "#ff0000"),
          swatch("y", "#0000ff"),
          swatch("z", "#aaa"),
        ]),
      ]),
    ]),
    {memo, hidden: "#aaa", emphasized: node => node.datum?.id === "y"},
  );
  const legend = find(out.root, "Rect-group").children;
  assert.deepStrictEqual(
    legend.map(n => n.type),
    ["line", "line", "line"],
  );
  const [x, y, z] = legend;
  assert.strictEqual(x.key, "x_1_::dash");
  assert.deepStrictEqual(x.points, [
    [-16, 0],
    [16, 0],
  ]);
  assert.deepStrictEqual(x.transform, {x: 20, y: 10, scale: 1, rotate: 0});
  assert.strictEqual(x.paint.stroke, "CanvasText");
  assert.strictEqual(x.paint.strokeDasharray, undefined, "solid, as its line");
  assert.deepStrictEqual(y.paint.strokeDasharray, forcedDash(1));
  assert.deepStrictEqual(
    find(out.root, "y").paint.strokeDasharray,
    forcedDash(1),
    "the same dash as its series",
  );
  assert.strictEqual(y.paint.stroke, "Highlight", "emphasized");
  assert.strictEqual(z.paint.stroke, "GrayText", "hidden");
  assert.strictEqual(z.paint.strokeDasharray, undefined);
  for (const d of find(out.root, "Circle-group").children) {
    assert.strictEqual(d.paint.fill, "none", "no dot over the dash");
    assert.strictEqual(d.paint.stroke, "none");
  }
});

it("FORCED_LINE_SWATCH fits a full period of the longest dash", () => {
  const longest = Math.max(
    ...FORCED_DASHES.map(d => d.reduce((a, b) => a + b, 0)),
  );
  assert.ok(FORCED_LINE_SWATCH > longest);
});
