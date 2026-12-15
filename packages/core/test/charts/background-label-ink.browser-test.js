import {it} from "vitest";
import assert from "~test/browser/assert.js";

import {render} from "~test/browser/render.js";

/**
    Under a high-contrast theme every label is pure black or white (quieter
    secondary text a gray clearing 7:1), those on the chart's background
    included: a Calendar's months and weekdays, a
    Bullet's and Gauge's ticks, a Dumbbell's axes, bar labels past their bars,
    line labels in their series' color (RadialLine's and RadialArea's too),
    and an inset legend's labels. A user's `fontColor` gives way to black or
    white too, whichever contrasts more with what the label sits on. Every
    other theme keeps its own text colors, and the user's.
*/

const box = '<div id="viz" style="width:700px;height:420px"></div>';

const CHARTS = {
  Calendar: `lib => new lib.Calendar()
    .data(Array.from({length: 60}, (_, k) => {
      const d = new Date(2024, 2, 1 + k);
      const pad = v => String(v).padStart(2, "0");
      return {date: d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()), value: (k % 7) + 1};
    }))`,
  Bullet: `lib => new lib.Bullet()
    .data([
      {id: "Revenue", value: 270, target: 250, unit: "USD (thousands)"},
      {id: "Profit", value: 22, target: 26, unit: "%"},
    ])
    .bands(d => (d.id === "Revenue" ? [150, 225, 300] : [10, 20, 30]))
    .subLabel("unit")`,
  Gauge: `lib => new lib.Gauge()
    .data([{id: "Speed", value: 72}])
    .domain([0, 100])
    .bands([{value: 50, label: "Low"}, {value: 80, label: "Medium"}, {value: 100, label: "High"}])`,
  Dumbbell: `lib => new lib.Dumbbell()
    .data([
      {country: "Brazil", year: 2000, value: 70}, {country: "Brazil", year: 2020, value: 76},
      {country: "India", year: 2000, value: 63}, {country: "India", year: 2020, value: 70},
    ])
    .groupBy("year").x("value").y("country")`,
  BarChart: `lib => new lib.BarChart()
    .data([{id: "Alpha", v: 100}, {id: "Beta", v: 3}, {id: "Gamma", v: 60}])
    .groupBy("id").x("id").y("v").legend(false)`,
  LinePlot: `lib => new lib.LinePlot()
    .data(["North", "South", "East"].flatMap((id, k) =>
      [2020, 2021, 2022, 2023].map((year, j) => ({id, year, v: 10 + k * 8 + j * (k + 1)}))))
    .groupBy("id").x("year").y("v")`,
  RadialLine: `lib => new lib.RadialLine()
    .data([0, 6, 12, 18].flatMap(hour => [{id: "Alpha", hour, value: 4}, {id: "Beta", hour, value: 8}]))
    .groupBy("id").x("hour").y("value").xDomain([0, 24])`,
  RadialArea: `lib => new lib.RadialArea()
    .data([0, 6, 12, 18].flatMap(hour => [{id: "Alpha", hour, value: 4}, {id: "Beta", hour, value: 8}]))
    .groupBy("id").x("hour").y("value").xDomain([0, 24])`,
  Inset: `lib => new lib.Plot()
    .data([
      {id: "a", x: 1, y: 9}, {id: "a", x: 2, y: 10},
      {id: "b", x: 9, y: 9}, {id: "b", x: 10, y: 10},
      {id: "c", x: 1, y: 1}, {id: "c", x: 2, y: 2},
    ].map((d, i) => ({...d, key: i})))
    .groupBy(["id", "key"]).x("x").y("y")`,
};

/** Draws a chart with a theme and lists every label's text and fill in its scene. */
const textFills = ([src, theme, renderer]) =>
  new Promise((resolve, reject) => {
    const viz = new Function("lib", `return (${src})(lib);`)(window.d3plus)
      .theme(theme)
      .renderer(renderer)
      .duration(0)
      .select("#viz");
    viz.render(() => {
      try {
        const labels = [];
        const walk = n => {
          if (n.type === "text" && n.paint && n.paint.fill)
            labels.push({
              text: (n.lines || []).map(l => l.text).join(" "),
              fill: n.paint.fill,
            });
          (n.children || []).forEach(walk);
        };
        walk(viz.toScene().root);
        resolve({
          labels,
          fills: [...new Set(labels.map(l => l.fill))],
          inset: Boolean(viz._insetPlacement),
        });
      } catch (e) {
        reject(e);
      }
    });
  });

const PURE = new Set(["#000000", "#ffffff"]);
const BACKGROUND = {
  "high-contrast": "#ffffff",
  "high-contrast-dark": "#000000",
};

/** A CSS rgb() or hex color's channels. */
const channels = c =>
  c.startsWith("#")
    ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
    : c
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);

/** The WCAG 2.x contrast ratio between two colors. */
const contrast = (a, b) => {
  const lum = c =>
    channels(c)
      .map(v => v / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** A quieter gray that clears 7:1 against the theme's background. */
const mutedGray = (fill, theme) => {
  const [r, g, b] = channels(fill);
  return (
    Math.max(r, g, b) - Math.min(r, g, b) <= 1 &&
    contrast(fill, BACKGROUND[theme]) >= 7
  );
};

/** Charts whose secondary labels are a quieter gray. */
const MUTED = new Set(["Calendar", "Bullet"]);

for (const renderer of ["svg", "canvas"])
  for (const [name, src] of Object.entries(CHARTS)) {
    it(`${name} ${renderer}: every high-contrast label is pure black or white`, async () => {
      for (const theme of ["high-contrast", "high-contrast-dark"]) {
        const {fills, inset} = await render(box, textFills, [
          src,
          theme,
          renderer,
        ]);
        assert.ok(fills.length, `${theme}: labels drawn`);
        if (name === "Inset") assert.ok(inset, "the legend is inset");
        for (const fill of fills)
          assert.ok(
            PURE.has(fill) || (MUTED.has(name) && mutedGray(fill, theme)),
            `${theme}: ${fill}`,
          );
        if (MUTED.has(name))
          assert.ok(
            fills.some(f => !PURE.has(f)),
            `${theme}: a quieter gray stays (${fills})`,
          );
      }
    });

    it(`${name} ${renderer}: other themes keep their own text colors`, async () => {
      for (const theme of ["light", "dark"]) {
        const {fills} = await render(box, textFills, [src, theme, renderer]);
        assert.ok(
          fills.includes(theme === "light" ? "#495057" : "#f8f9fa"),
          `${theme}: ${fills}`,
        );
        assert.ok(
          fills.every(f => !PURE.has(f)),
          `${theme}: no pure text (${fills})`,
        );
      }
    });
  }

const RED = "#e8590c";

/** Charts with a user's own label color, on marks and on the background. */
const USER = {
  Treemap: `lib => new lib.Treemap()
    .data([{id: "Alpha", v: 30}, {id: "Beta", v: 20}, {id: "Gamma", v: 10}])
    .groupBy("id").sum("v").legend(false)
    .shapeConfig({labelConfig: {fontColor: "${RED}"}})`,
  BarChart: `lib => new lib.BarChart()
    .data([{id: "Alpha", v: 100}, {id: "Beta", v: 3}])
    .groupBy("id").x("id").y("v").legend(false)
    .shapeConfig({Bar: {labelConfig: {fontColor: "${RED}"}}})`,
  Calendar: `${CHARTS.Calendar}.calendarLabelConfig({fontColor: "${RED}"})`,
  Title: `${CHARTS.LinePlot}.title("Sales").titleConfig({fontColor: "${RED}"})`,
};

for (const renderer of ["svg", "canvas"])
  for (const [name, src] of Object.entries(USER)) {
    it(`${name} ${renderer}: a user's fontColor gives way to black or white under high contrast`, async () => {
      for (const theme of ["high-contrast", "high-contrast-dark"]) {
        const {fills} = await render(box, textFills, [src, theme, renderer]);
        assert.ok(!fills.includes(RED), `${theme}: ${fills}`);
        for (const fill of fills)
          assert.ok(
            PURE.has(fill) || mutedGray(fill, theme),
            `${theme}: ${fill}`,
          );
      }
    });

    it(`${name} ${renderer}: other themes keep the user's fontColor`, async () => {
      for (const theme of ["light", "dark"]) {
        const {fills} = await render(box, textFills, [src, theme, renderer]);
        assert.ok(fills.includes(RED), `${theme}: ${fills}`);
      }
    });
  }

it("picks whichever of black and white contrasts more with what each label sits on", async () => {
  const {labels} = await render(box, textFills, [
    USER.BarChart,
    "high-contrast",
    "svg",
  ]);
  const fill = text => labels.find(l => l.text.includes(text))?.fill;
  // Alpha's label sits on its blue bar, Beta's above its short one.
  assert.strictEqual(fill("Alpha"), "#ffffff");
  assert.strictEqual(fill("Beta"), "#000000");
});
