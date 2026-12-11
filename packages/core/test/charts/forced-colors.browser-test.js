import {it} from "vitest";
import assert from "~test/browser/assert.js";

import {openPage} from "~test/browser/page.js";

/**
    Forced colors and high contrast through the chart API, with the system's
    `forced-colors` and `prefers-contrast` media features emulated: charts
    paint in the system colors (by name on SVG, resolved on Canvas) with
    textured series, `forcedColors: false` opts out, an `"auto"` theme turns
    high contrast when the viewer asks for more contrast, and both redraw
    when the system flips.
*/

const box = '<div id="viz" style="width:500px;height:320px"></div>';

/** Draws a titled, stacked BarChart with three series into `#viz`. */
const draw = ([renderer, config]) =>
  new Promise(resolve => {
    const data = [];
    for (const id of ["alpha", "beta", "gamma"])
      for (const x of ["A", "B"])
        data.push({id, x, y: id.length + x.charCodeAt(0) - 60});
    const viz = new window.d3plus.BarChart()
      .data(data)
      .groupBy("id")
      .x("x")
      .y("y")
      .stacked(true)
      .title("Title")
      .renderer(renderer)
      .duration(0)
      .config(config || {})
      .select("#viz");
    window.__viz = viz;
    viz.render(() => resolve());
  });

/** What the painted scene and the DOM say about the chart's colors. */
const sample = () => {
  const viz = window.__viz;
  const fills = [];
  let title;
  let background;
  const walk = n => {
    if (n.key === "viz-title" && n.type === "text") title = n.paint.fill;
    if (n.key === "viz-background") background = n.paint.fill;
    const fill = n.paint && n.paint.fill;
    if (
      n.type === "rect" &&
      n.datum &&
      fill !== "transparent" &&
      /alpha|beta|gamma/.test(String(n.key))
    )
      fills.push(fill);
    (n.children || []).forEach(walk);
  };
  walk(viz._paintedScene.root);
  const titleEl = document.querySelector('#viz [data-key="viz-title"]');
  return {
    forced: viz._forcedColorsDrawn,
    highContrast: viz._theme.highContrast,
    title,
    background,
    fills: [...new Set(fills)],
    titleAttr: titleEl ? titleEl.getAttribute("fill") : null,
  };
};

const reset = page => page.emulateMedia({forcedColors: null, contrast: null});

for (const renderer of ["svg", "canvas"]) {
  it(`forced colors ${renderer}: paints the system colors, a texture per series`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      await page.emulateMedia({forcedColors: "active"});
      await page.evaluate(draw, [renderer]);
      const out = await page.evaluate(sample);
      assert.strictEqual(out.forced, true);
      const text = renderer === "svg" ? "CanvasText" : /^rgba?\(/;
      if (renderer === "svg") {
        assert.strictEqual(out.title, "CanvasText");
        assert.strictEqual(out.background, "Canvas");
        assert.strictEqual(out.titleAttr, "CanvasText", "on the element");
      } else {
        assert.match(out.title, text, "resolved for the canvas");
        assert.match(out.background, /^rgba?\(/);
      }
      assert.strictEqual(out.fills.length, 3, "one fill per series");
      assert.strictEqual(
        out.fills.filter(f => f.startsWith("pattern:")).length,
        2,
        "the second and third series are textured",
      );
      assert.deepStrictEqual(errors, []);
    } finally {
      await reset(page);
      await close();
    }
  });

  it(`forced colors ${renderer}: redraws when the system mode flips`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      await page.emulateMedia({forcedColors: "none"});
      await page.evaluate(draw, [renderer]);
      const before = await page.evaluate(sample);
      assert.strictEqual(before.forced, false);
      assert.ok(!before.fills.some(f => f.startsWith("pattern:")));
      await page.emulateMedia({forcedColors: "active"});
      await page.waitForTimeout(600);
      const on = await page.evaluate(sample);
      assert.strictEqual(on.forced, true, "turned on");
      assert.ok(on.fills.some(f => f.startsWith("pattern:")));
      await page.emulateMedia({forcedColors: "none"});
      await page.waitForTimeout(600);
      const off = await page.evaluate(sample);
      assert.strictEqual(off.forced, false, "and back off");
      assert.deepStrictEqual(off.fills, before.fills);
      assert.deepStrictEqual(errors, []);
    } finally {
      await reset(page);
      await close();
    }
  });

  it(`forcedColors false ${renderer}: keeps the chart's own colors`, async () => {
    const {page, close} = await openPage(box);
    try {
      await page.emulateMedia({forcedColors: "active"});
      await page.evaluate(draw, [renderer, {forcedColors: false}]);
      const out = await page.evaluate(sample);
      assert.strictEqual(out.forced, false);
      assert.notStrictEqual(out.title, "CanvasText");
      assert.ok(!out.fills.some(f => f.startsWith("pattern:")));
    } finally {
      await reset(page);
      await close();
    }
  });

  it(`prefers-contrast ${renderer}: an auto theme turns high contrast, and back`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      await page.emulateMedia({contrast: "more"});
      await page.evaluate(draw, [renderer]);
      const more = await page.evaluate(sample);
      assert.strictEqual(more.highContrast, true);
      assert.strictEqual(more.title, "#000000", "black text on a white page");
      assert.strictEqual(more.background, undefined, "auto paints none");
      await page.emulateMedia({contrast: "no-preference"});
      await page.waitForTimeout(600);
      const normal = await page.evaluate(sample);
      assert.strictEqual(normal.highContrast, false, "redrawn at normal");
      assert.notStrictEqual(normal.title, "#000000");
      assert.deepStrictEqual(errors, []);
    } finally {
      await reset(page);
      await close();
    }
  });
}

it('theme "high-contrast" and "high-contrast-dark" paint on any system', async () => {
  const {page, close} = await openPage(box);
  try {
    await page.evaluate(draw, ["svg", {theme: "high-contrast-dark"}]);
    const dark = await page.evaluate(sample);
    assert.strictEqual(dark.highContrast, true);
    assert.strictEqual(dark.background, "#000000");
    assert.strictEqual(dark.title, "#ffffff");
    await page.evaluate(draw, ["svg", {theme: "high-contrast"}]);
    const light = await page.evaluate(sample);
    assert.strictEqual(light.background, "#ffffff");
    assert.strictEqual(light.title, "#000000");
  } finally {
    await close();
  }
});
