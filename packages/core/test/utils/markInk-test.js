import {describe, it} from "vitest";
import assert from "assert";

import {colorContrast, colorDefaults} from "@d3plus/color";
import {
  HIGH_CONTRAST_INK,
  MUTED_CONTRAST,
  markInk,
  mutedInk,
  seriesLabelInk,
  textOn,
} from "../../src/utils/markInk.ts";
import {resolveTheme} from "../../src/utils/theme.ts";
import {contrastBetween} from "../../src/utils/themeHighContrastColors.ts";
import {interpolateRgb} from "d3-interpolate";

const host = (theme, defaults = {...colorDefaults}) => ({
  _theme: theme,
  schema: {colorDefaults: defaults},
});

describe("markInk", () => {
  it("outside high contrast, is the host's own colorDefaults, the same object", () => {
    for (const theme of [
      undefined,
      resolveTheme("light"),
      resolveTheme("dark"),
      resolveTheme("auto", {dark: false}),
      resolveTheme("auto", {dark: true}),
      resolveTheme({base: "dark", accent: "#ff0000"}),
    ]) {
      const h = host(theme, {...colorDefaults, dark: "#123456"});
      assert.strictEqual(markInk(h), h.schema.colorDefaults);
    }
  });

  it("under a high-contrast theme, is pure black and white", () => {
    for (const theme of [
      resolveTheme("high-contrast"),
      resolveTheme("high-contrast-dark"),
      resolveTheme("auto", {dark: false, contrast: true}),
      resolveTheme("auto", {dark: true, contrast: true}),
      resolveTheme({base: "high-contrast", accent: "#ff0000"}),
    ])
      assert.deepStrictEqual(markInk(host(theme)), {
        dark: "#000000",
        light: "#ffffff",
      });
    assert.ok(Object.isFrozen(HIGH_CONTRAST_INK));
  });

  it("labels pick whichever of black and white contrasts more with the fill", () => {
    const hc = host(resolveTheme("high-contrast-dark"));
    assert.strictEqual(colorContrast("#ea7a11", markInk(hc)), "#000000");
    assert.strictEqual(colorContrast("#4e79fa", markInk(hc)), "#000000");
    assert.strictEqual(colorContrast("#4059c7", markInk(hc)), "#ffffff");
    const plain = host(resolveTheme("dark"));
    assert.strictEqual(
      colorContrast("#ea7a11", markInk(plain)),
      colorContrast("#ea7a11", colorDefaults),
      "the colorDefaults pair outside high contrast",
    );
  });

  it("a host with no colorDefaults stays without them", () => {
    assert.strictEqual(markInk({schema: {}}), undefined);
  });
});

describe("textOn", () => {
  it("outside high contrast, picks from the host's colorDefaults as colorContrast does", () => {
    const pair = {...colorDefaults, dark: "#123456"};
    for (const theme of [
      undefined,
      resolveTheme("light"),
      resolveTheme("dark"),
      resolveTheme("auto", {dark: true}),
    ])
      for (const bg of ["#ffffff", "#212529", "#4059c7", "#ea7a11"])
        assert.strictEqual(
          textOn(host(theme, pair), bg),
          colorContrast(bg, pair),
        );
    assert.strictEqual(
      textOn({schema: {}}, "#ffffff"),
      colorContrast("#ffffff"),
    );
  });

  it("under high contrast, is the theme's text on the chart's background", () => {
    for (const name of ["high-contrast", "high-contrast-dark"]) {
      const theme = resolveTheme(name);
      assert.strictEqual(textOn(host(theme), theme.background), theme.text);
    }
    const custom = resolveTheme({base: "high-contrast", text: "#1a1a1a"});
    assert.strictEqual(textOn(host(custom), custom.background), "#1a1a1a");
    const page = resolveTheme("auto", {
      dark: false,
      contrast: true,
      background: "#fff8e7",
    });
    assert.strictEqual(textOn(host(page), "#fff8e7"), "#000000");
  });

  it("under high contrast, is pure black or white on any other background", () => {
    const hc = host(resolveTheme("high-contrast"));
    assert.strictEqual(textOn(hc, "#4059c7"), "#ffffff");
    assert.strictEqual(textOn(hc, "#f1f3f5"), "#000000");
    assert.strictEqual(textOn(hc, "#212529"), "#ffffff");
  });
});

describe("seriesLabelInk", () => {
  it("keeps the series' color outside high contrast", () => {
    for (const theme of [
      undefined,
      resolveTheme("light"),
      resolveTheme("dark"),
    ])
      assert.strictEqual(seriesLabelInk({_theme: theme}, "#4e79fa"), "#4e79fa");
  });

  it("is the theme's text under high contrast", () => {
    assert.strictEqual(
      seriesLabelInk({_theme: resolveTheme("high-contrast")}, "#4059c7"),
      "#000000",
    );
    assert.strictEqual(
      seriesLabelInk({_theme: resolveTheme("high-contrast-dark")}, "#4e79fa"),
      "#ffffff",
    );
  });
});

describe("mutedInk", () => {
  it("outside high contrast, is the plain mix", () => {
    for (const theme of [
      undefined,
      resolveTheme("light"),
      resolveTheme("dark"),
    ])
      for (const share of [0.3, 0.68, 0.75])
        assert.strictEqual(
          mutedInk({_theme: theme}, "#ffffff", "#495057", share),
          interpolateRgb("#ffffff", "#495057")(share),
        );
  });

  it("under high contrast, keeps a mix that already clears 7:1", () => {
    const hc = {_theme: resolveTheme("high-contrast")};
    assert.strictEqual(
      mutedInk(hc, "#ffffff", "#000000", 0.75),
      interpolateRgb("#ffffff", "#000000")(0.75),
    );
  });

  it("under high contrast, stops a lighter mix at 7:1", () => {
    for (const [name, bg, ink] of [
      ["high-contrast", "#ffffff", "#000000"],
      ["high-contrast-dark", "#000000", "#ffffff"],
    ]) {
      const out = mutedInk({_theme: resolveTheme(name)}, bg, ink, 0.3);
      const ratio = contrastBetween(out, bg);
      assert.ok(ratio >= MUTED_CONTRAST, `${name}: ${ratio}`);
      assert.ok(ratio < 8, `${name}: still quieter (${ratio})`);
    }
  });
});
