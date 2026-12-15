import {describe, it} from "vitest";
import assert from "assert";

import {colorContrast, colorDefaults} from "@d3plus/color";
import {HIGH_CONTRAST_INK, markInk} from "../../src/utils/markInk.ts";
import {resolveTheme} from "../../src/utils/theme.ts";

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
