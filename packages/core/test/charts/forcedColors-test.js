import {afterEach, it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";

import {useJsdom} from "~test/jsdom.js";
import {BarChart} from "../../index.ts";
import {
  SYSTEM_COLOR_FALLBACKS,
  SYSTEM_COLORS,
  applyForcedColors,
  forcedColorsOn,
  forcedPalette,
  resolveSystemColors,
  systemForcedColors,
  unwatchForcedColors,
  watchForcedColors,
} from "../../src/charts/viz/forcedColors.ts";

useJsdom();

const restore = [];
afterEach(() => {
  while (restore.length) restore.pop()();
});

/** A system in forced-colors mode when `active`, with its listeners. */
const forcedMedia = active => {
  const prev = globalThis.matchMedia;
  const listeners = new Set();
  const state = {active};
  globalThis.matchMedia = query => ({
    get matches() {
      return query.includes("forced-colors") && state.active;
    },
    addEventListener: (_type, fn) => listeners.add(fn),
    removeEventListener: (_type, fn) => listeners.delete(fn),
  });
  restore.push(() => {
    if (prev) globalThis.matchMedia = prev;
    else delete globalThis.matchMedia;
  });
  return {
    listeners,
    flip(value) {
      state.active = value;
      for (const fn of [...listeners]) fn();
    },
  };
};

const scene = () => ({
  width: 40,
  height: 20,
  root: {
    type: "group",
    key: "viz-root",
    children: [
      {
        type: "group",
        key: "viz-chart-cells",
        children: [
          {
            type: "rect",
            key: "bar",
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            datum: {id: "a"},
            paint: {fill: "#f00"},
          },
        ],
      },
    ],
  },
});

it("systemForcedColors reads the forced-colors media query", () => {
  forcedMedia(true);
  assert.strictEqual(systemForcedColors(), true);
  restore.pop()();
  forcedMedia(false);
  assert.strictEqual(systemForcedColors(), false);
});

it("forcedColorsOn: true always, false never, auto follows the system", () => {
  forcedMedia(true);
  const on = forcedColors => forcedColorsOn({schema: {forcedColors}});
  assert.strictEqual(on(true), true);
  assert.strictEqual(on(false), false);
  assert.strictEqual(on("auto"), true);
  assert.strictEqual(on(undefined), true);
  assert.strictEqual(
    forcedColorsOn({schema: {forcedColors: "auto"}, _ssr: true}),
    false,
    "server renders ignore the system",
  );
  assert.strictEqual(
    forcedColorsOn({schema: {forcedColors: true}, _ssr: true}),
    true,
  );
});

it("resolveSystemColors reads concrete values, falling back per color", () => {
  const out = resolveSystemColors(document);
  for (const key of Object.keys(SYSTEM_COLORS)) {
    assert.strictEqual(typeof out[key], "string");
    assert.ok(out[key].length > 0);
    assert.notStrictEqual(out[key], SYSTEM_COLORS[key], `${key} is resolved`);
  }
  assert.strictEqual(
    document.body.querySelectorAll("span").length,
    0,
    "the probe is removed",
  );
  assert.deepStrictEqual(resolveSystemColors({}), SYSTEM_COLOR_FALLBACKS);
});

it("forcedPalette: names on SVG, values on Canvas and server renders", () => {
  const svg = document.body.appendChild(
    document.createElementNS("http://www.w3.org/2000/svg", "svg"),
  );
  assert.strictEqual(forcedPalette({_renderer: "svg"}), SYSTEM_COLORS);
  assert.strictEqual(forcedPalette({_ssr: true}), SYSTEM_COLOR_FALLBACKS);
  const canvas = forcedPalette({_renderer: "canvas", _select: select(svg)});
  assert.notStrictEqual(canvas.canvasText, "CanvasText");
});

it("watchForcedColors redraws when the system mode flips, once installed", () => {
  const media = forcedMedia(false);
  const svg = document.body.appendChild(
    document.createElementNS("http://www.w3.org/2000/svg", "svg"),
  );
  let renders = 0;
  const viz = {
    schema: {forcedColors: "auto"},
    _select: select(svg),
    _forcedColorsDrawn: false,
    render: () => renders++,
  };
  watchForcedColors(viz);
  const installed = viz._forcedColorsWatch;
  watchForcedColors(viz);
  assert.strictEqual(viz._forcedColorsWatch, installed, "installed once");
  assert.strictEqual(media.listeners.size, 1);
  media.flip(true);
  assert.strictEqual(renders, 1, "redraws when the mode turns on");
  viz._forcedColorsDrawn = true;
  media.flip(true);
  assert.strictEqual(renders, 1, "no change, no redraw");
  svg.remove();
  media.flip(false);
  assert.strictEqual(renders, 1, "a chart off the page waits");
  unwatchForcedColors(viz);
  assert.strictEqual(viz._forcedColorsWatch, undefined);
  assert.strictEqual(media.listeners.size, 0);
  unwatchForcedColors(viz);
  const ssr = {schema: {}, _ssr: true};
  watchForcedColors(ssr);
  assert.strictEqual(ssr._forcedColorsWatch, undefined, "never on a server");
});

it("applyForcedColors repaints only while forced colors are on", () => {
  forcedMedia(false);
  const viz = new BarChart();
  const input = scene();
  assert.strictEqual(applyForcedColors(viz, input), input, "off: untouched");
  assert.strictEqual(viz._forcedColorsDrawn, false);
  assert.strictEqual(typeof viz._forcedColorsWatch, "function", "auto watches");

  viz.forcedColors(true);
  const out = applyForcedColors(viz, input);
  assert.notStrictEqual(out, input);
  assert.strictEqual(viz._forcedColorsDrawn, true);
  assert.strictEqual(viz._forcedColorsWatch, undefined, "forced: no watcher");
  assert.strictEqual(out.root.children[0].key, "viz-background");
  assert.strictEqual(out.root.children[0].paint.fill, "Canvas");
  assert.ok(viz._forcedSeries.fills.size > 0, "remembers the series");

  viz.forcedColors(false);
  assert.strictEqual(applyForcedColors(viz, input), input);
  assert.strictEqual(viz.forcedColors(), false);
});

it("forcedColors defaults to auto", () => {
  assert.strictEqual(new BarChart().forcedColors(), "auto");
});
