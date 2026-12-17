import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Treemap} from "../../index.ts";
import {
  footerFeature,
  noteFeature,
  textBlockText,
} from "../../src/charts/features/textBlockFeatures.ts";
import {mutedInk} from "../../src/charts/viz/backgroundInk.ts";
import {resolveTheme} from "../../src/utils/theme.ts";

useJsdom();

// The `note` and `footer` text blocks.

it("textBlockText: a string, a function of the rows, or false when unset or blank", () => {
  const rows = [{v: 1}, {v: 2}];
  assert.strictEqual(
    textBlockText(() => "Source: Agency", rows),
    "Source: Agency",
  );
  assert.strictEqual(
    textBlockText(d => `${d.length} rows`, rows),
    "2 rows",
  );
  assert.strictEqual(
    textBlockText(() => 42, rows),
    "42",
  );
  assert.strictEqual(textBlockText(undefined, rows), false);
  assert.strictEqual(textBlockText(false, rows), false);
  assert.strictEqual(
    textBlockText(() => "  ", rows),
    false,
  );
  assert.strictEqual(
    textBlockText(() => null, rows),
    false,
  );
  assert.strictEqual(
    textBlockText(() => false, rows),
    false,
  );
});

/** A chart ready to lay out its text blocks at 400 by 300. */
const chart = config => {
  const viz = new Treemap().width(400).height(300).config(config);
  viz._filteredData = [{id: "a"}];
  viz._padding = {top: 0, right: 0, bottom: 0, left: 0};
  return viz;
};
const margin = {top: 30, right: 0, bottom: 20, left: 0};

it("footerFeature: claims the bottom margin, its text at the very bottom", () => {
  const viz = chart({footer: "Source: Statistics Agency"});
  const out = footerFeature.layout({viz, layoutMargin: margin});
  assert.ok(out.margin.bottom > 10, `claims room: ${out.margin.bottom}`);
  assert.strictEqual(out.margin.top, undefined);
  assert.strictEqual(out.panel.key, "viz-footer");
  assert.strictEqual(out.panel.lines[0].text, "Source: Statistics Agency");
  const bottom = 300 - margin.bottom;
  assert.ok(
    out.panel.transform.y >= bottom - out.margin.bottom &&
      out.panel.transform.y < bottom,
    `inside its claim: ${out.panel.transform.y}`,
  );
  assert.strictEqual(out.panel.font.anchor, "middle", "centered");
  assert.strictEqual(out.panel.font.size, 10);
});

it("noteFeature: claims the top margin below what is above it", () => {
  const viz = chart({note: rows => `${rows.length} region, in dollars`});
  const out = noteFeature.layout({viz, layoutMargin: margin});
  assert.ok(out.margin.top > 10);
  assert.strictEqual(out.panel.key, "viz-note");
  assert.strictEqual(out.panel.lines[0].text, "1 region, in dollars");
  assert.ok(out.panel.transform.y >= margin.top);
  assert.strictEqual(out.panel.font.anchor, "middle", "centered");
  assert.strictEqual(out.panel.font.size, 11);
});

it("footerFeature / noteFeature: nothing without text, and their configs apply", () => {
  const empty = chart({});
  assert.deepStrictEqual(
    footerFeature.layout({viz: empty, layoutMargin: margin}),
    {
      panel: null,
      margin: {},
    },
  );
  assert.deepStrictEqual(
    noteFeature.layout({viz: empty, layoutMargin: margin}),
    {
      panel: null,
      margin: {},
    },
  );
  const styled = chart({
    footer: "Source",
    footerConfig: {fontSize: 14, fontColor: "red", textAnchor: "end"},
  });
  const out = footerFeature.layout({viz: styled, layoutMargin: margin});
  assert.strictEqual(out.panel.font.size, 14);
  assert.strictEqual(out.panel.font.anchor, "end");
  assert.strictEqual(out.panel.paint.fill, "red");
});

it("mutedInk: the theme's muted text, else a step from the text toward the background", () => {
  const viz = chart({});
  const plain = mutedInk(viz);
  assert.match(plain, /^rgb/);
  viz._theme = resolveTheme("dark");
  assert.strictEqual(mutedInk(viz), viz._theme.textMuted);
});
