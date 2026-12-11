import {describe, it} from "vitest";
import assert from "assert";

import {contrastRatio} from "../../../color/src/oklab.ts";
import {resolveTheme, themed, themeLight} from "../../src/utils/theme.ts";
import {
  isHighContrastPreset,
  themeHighContrast,
  themeHighContrastDark,
} from "../../src/utils/themeHighContrast.ts";

describe("high-contrast presets", () => {
  for (const [name, preset] of [
    ["light", themeHighContrast],
    ["dark", themeHighContrastDark],
  ]) {
    it(`${name}: text reads at WCAG AAA, the rest at AA`, () => {
      const bg = preset.background;
      for (const text of [
        preset.text,
        preset.axis,
        preset.textMuted,
        preset.tooltip.text,
        preset.table.text,
        preset.overlay.text,
      ])
        assert.ok(contrastRatio(text, bg) >= 7, `${text} on ${bg}`);
      for (const token of [
        preset.gridline,
        preset.accent,
        preset.hidden,
        preset.on,
        preset.caution,
        preset.off,
        preset.sequential,
      ])
        assert.ok(contrastRatio(token, bg) >= 4.5, `${token} on ${bg}`);
    });

    it(`${name}: frozen, with solid borders and no shadow`, () => {
      assert.ok(Object.isFrozen(preset));
      assert.ok(Object.isFrozen(preset.tooltip));
      assert.strictEqual(preset.tooltip.shadow, "none");
      assert.strictEqual(preset.tooltip.border, preset.text);
      assert.strictEqual(preset.overlay.background, preset.background);
    });
  }

  it("isHighContrastPreset names only the high-contrast pair", () => {
    assert.strictEqual(isHighContrastPreset("high-contrast"), true);
    assert.strictEqual(isHighContrastPreset("high-contrast-dark"), true);
    assert.strictEqual(isHighContrastPreset("dark"), false);
    assert.strictEqual(isHighContrastPreset(undefined), false);
  });
});

describe("resolveTheme: high contrast", () => {
  it('"high-contrast" paints black on white on any page', () => {
    const t = resolveTheme("high-contrast", {dark: true, background: "#000"});
    assert.strictEqual(t.painted, true);
    assert.strictEqual(t.dark, false);
    assert.strictEqual(t.highContrast, true);
    assert.strictEqual(t.background, "#ffffff");
    assert.strictEqual(t.text, "#000000");
    assert.deepStrictEqual(t.tooltip, themeHighContrast.tooltip);
  });

  it('"high-contrast-dark" paints white on black', () => {
    const t = resolveTheme("high-contrast-dark", {dark: false});
    assert.strictEqual(t.dark, true);
    assert.strictEqual(t.highContrast, true);
    assert.strictEqual(t.background, "#000000");
    assert.strictEqual(t.axis, "#ffffff");
  });

  it("a custom theme can build on a high-contrast base", () => {
    const t = resolveTheme({base: "high-contrast-dark", accent: "#ffff00"});
    assert.strictEqual(t.dark, true);
    assert.strictEqual(t.highContrast, true);
    assert.strictEqual(t.accent, "#ffff00");
    assert.strictEqual(t.text, themeHighContrastDark.text);
    assert.strictEqual(t.colorScale.max, themeHighContrastDark.sequential);
  });

  it("the other presets are not high contrast", () => {
    for (const setting of ["light", "dark", "auto", {base: "dark"}])
      assert.strictEqual(resolveTheme(setting).highContrast, false);
  });

  it("auto follows a request for more contrast, on the page's light or dark", () => {
    const light = resolveTheme("auto", {
      dark: false,
      background: "rgb(250, 250, 250)",
      contrast: true,
    });
    assert.strictEqual(light.highContrast, true);
    assert.strictEqual(light.painted, false);
    assert.strictEqual(light.background, "rgb(250, 250, 250)");
    assert.strictEqual(light.text, "#000000");
    assert.strictEqual(light.gridline, themeHighContrast.gridline);
    assert.strictEqual(light.tooltip.border, themeHighContrast.tooltip.border);

    const dark = resolveTheme("auto", {
      dark: true,
      background: "rgb(20, 20, 20)",
      contrast: true,
    });
    assert.strictEqual(dark.highContrast, true);
    assert.strictEqual(dark.dark, true);
    assert.strictEqual(dark.text, "#ffffff");
    assert.strictEqual(dark.gridline, themeHighContrastDark.gridline);
    assert.strictEqual(dark.on, themeHighContrastDark.on);
  });

  it("themed takes a high-contrast token over the chart's own default", () => {
    const t = resolveTheme("high-contrast");
    assert.strictEqual(
      themed(t, x => x.hidden, "#aaa"),
      "#767676",
    );
    assert.notStrictEqual(t.hidden, themeLight.hidden);
  });
});
