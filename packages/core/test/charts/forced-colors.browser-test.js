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

/** Each series' bar paint (the first bar's) in the painted scene. */
const bars = () => {
  const out = {};
  const walk = n => {
    const key = String(n.key);
    const m = /^(alpha|beta|gamma)/.exec(key);
    if (n.type === "rect" && n.datum && m && !key.includes("hit"))
      out[m[1]] ??= {fill: n.paint.fill, stroke: n.paint.stroke};
    (n.children || []).forEach(walk);
  };
  walk(window.__viz._paintedScene.root);
  return out;
};

/** Redraws the chart with `hover` and `active` set to the named series. */
const interact = ([hover, active]) =>
  new Promise(resolve => {
    const pick = id => (id ? d => d.id === id : false);
    window.__viz
      .hover(pick(hover))
      .active(pick(active))
      .render(() => resolve());
  });

/** The resolved CSS `Highlight`, as a canvas chart paints it. */
const highlightValue = () => {
  const probe = document.createElement("span");
  probe.style.color = "Highlight";
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
};

/** Draws a three-series LinePlot into `#viz`. */
const drawLines = ([renderer]) =>
  new Promise(resolve => {
    const data = [];
    for (const [k, id] of ["alpha", "beta", "gamma"].entries())
      for (const x of [1, 2, 3]) data.push({id, x, y: k * 3 + x});
    const viz = new window.d3plus.LinePlot()
      .data(data)
      .groupBy("id")
      .x("x")
      .y("y")
      .lineLabels(false)
      .renderer(renderer)
      .duration(0)
      .select("#viz");
    window.__viz = viz;
    viz.render(() => resolve());
  });

/** A LinePlot's series dashes and its legend's line swatches. */
const lineSample = () => {
  const lines = {};
  const swatches = [];
  const walk = (n, legend) => {
    const inLegend = legend || n.key === "viz-legend";
    if (inLegend && n.type === "line" && String(n.key).endsWith("::dash"))
      swatches.push({
        width: n.points[1][0] - n.points[0][0],
        dash: (n.paint.strokeDasharray || []).join(","),
        stroke: n.paint.stroke,
      });
    const stroke = n.paint && n.paint.stroke;
    const series = n.datum && /^(alpha|beta|gamma)$/.test(n.key);
    if (!inLegend && n.type === "path" && series && stroke !== "transparent")
      lines[n.datum.id] = (n.paint.strokeDasharray || [])
        .filter(v => v > 0)
        .join(",");
    (n.children || []).forEach(c => walk(c, inLegend));
  };
  walk(window.__viz._paintedScene.root, false);
  return {lines, swatches};
};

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
      const grid = await page.evaluate(() => {
        const strokes = new Set();
        const walk = n => {
          const stroke = n.paint && n.paint.stroke;
          if (
            /^grid-/.test(String(n.key)) &&
            stroke &&
            stroke !== "transparent"
          )
            strokes.add(n.paint.stroke);
          (n.children || []).forEach(walk);
        };
        walk(window.__viz._paintedScene.root);
        return [...strokes];
      });
      assert.deepStrictEqual(
        grid,
        [renderer === "svg" ? "CanvasText" : out.title],
        "gridlines take the text color, as the axes do",
      );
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

for (const renderer of ["svg", "canvas"]) {
  it(`forced colors ${renderer}: hovered and active marks paint in highlight`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      await page.emulateMedia({forcedColors: "active"});
      await page.evaluate(draw, [renderer]);
      const highlight =
        renderer === "svg" ? "Highlight" : await page.evaluate(highlightValue);
      const ink = renderer === "svg" ? "CanvasText" : null;
      const before = await page.evaluate(bars);
      assert.ok(!JSON.stringify(before).includes(highlight), "none at rest");

      await page.evaluate(interact, ["beta", null]);
      const hovered = await page.evaluate(bars);
      assert.strictEqual(hovered.beta.stroke, highlight, "hovered outline");
      assert.ok(
        hovered.beta.fill.startsWith("pattern:") &&
          hovered.beta.fill.includes(highlight),
        "its texture drawn in highlight",
      );
      assert.notStrictEqual(hovered.gamma.stroke, highlight);
      if (ink) assert.strictEqual(hovered.gamma.stroke, ink);

      await page.evaluate(interact, [null, "alpha"]);
      const active = await page.evaluate(bars);
      assert.strictEqual(
        active.alpha.fill,
        highlight,
        "the plain series fills",
      );
      assert.strictEqual(active.alpha.stroke, highlight);
      assert.notStrictEqual(active.beta.stroke, highlight);
      assert.deepStrictEqual(errors, []);
    } finally {
      await reset(page);
      await close();
    }
  });

  it(`forced colors ${renderer}: highlighted and selected marks paint in highlight too`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      await page.emulateMedia({forcedColors: "active"});
      await page.evaluate(draw, [renderer]);
      const highlight =
        renderer === "svg" ? "Highlight" : await page.evaluate(highlightValue);
      const before = await page.evaluate(bars);

      await page.evaluate(() => window.__viz.highlight(d => d.id === "beta"));
      await page.waitForTimeout(400);
      const lit = await page.evaluate(bars);
      assert.strictEqual(lit.beta.stroke, highlight, "highlighted");
      assert.ok(lit.beta.fill.includes(highlight));
      assert.deepStrictEqual(
        lit.gamma,
        before.gamma,
        "the rest keep their textures, not grayed",
      );

      await page.evaluate(() => {
        window.__viz.highlight(false);
        window.__viz.selection(d => d.id === "gamma");
      });
      await page.waitForTimeout(400);
      const selected = await page.evaluate(bars);
      assert.strictEqual(selected.gamma.stroke, highlight, "selected");
      assert.ok(selected.gamma.fill.includes(highlight));
      assert.notStrictEqual(selected.beta.stroke, highlight);
      assert.deepStrictEqual(errors, []);
    } finally {
      await reset(page);
      await close();
    }
  });

  it(`forced colors ${renderer}: a line legend's swatches widen to show each dash`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      await page.emulateMedia({forcedColors: "active"});
      await page.evaluate(drawLines, [renderer]);
      const {lines, swatches} = await page.evaluate(lineSample);
      assert.strictEqual(swatches.length, 3, "one dashed line per entry");
      for (const swatch of swatches)
        assert.ok(swatch.width >= 32, `${swatch.width}px wide`);
      assert.deepStrictEqual(
        swatches.map(s => s.dash).sort(),
        Object.values(lines).sort(),
        "the same dashes as the chart's lines",
      );
      assert.strictEqual(new Set(swatches.map(s => s.dash)).size, 3);

      await page.emulateMedia({forcedColors: "none"});
      await page.waitForTimeout(600);
      const normal = await page.evaluate(lineSample);
      assert.strictEqual(normal.swatches.length, 0, "a plain swatch again");
      assert.deepStrictEqual(errors, []);
    } finally {
      await reset(page);
      await close();
    }
  });

  it(`high contrast ${renderer}: series take the high-contrast palette, and a set color wins`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      await page.emulateMedia({contrast: "more"});
      await page.evaluate(draw, [renderer]);
      const auto = await page.evaluate(bars);
      assert.deepStrictEqual(
        [auto.alpha.fill, auto.beta.fill, auto.gamma.fill],
        ["#4059c7", "#a96309", "#57804a"],
      );
      await page.evaluate(draw, [renderer, {theme: "high-contrast-dark"}]);
      const dark = await page.evaluate(bars);
      assert.deepStrictEqual(
        [dark.alpha.fill, dark.beta.fill, dark.gamma.fill],
        ["#4e79fa", "#ea7a11", "#aae6b4"],
      );
      await page.evaluate(() => {
        window.__viz.color(d => (d.id === "beta" ? "#ff00ff" : d.id)).render();
      });
      await page.waitForTimeout(300);
      const set = await page.evaluate(bars);
      assert.strictEqual(set.beta.fill, "#ff00ff", "a set color wins");
      assert.strictEqual(set.alpha.fill, "#4e79fa");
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
