import {it} from "vitest";
import assert from "assert";
import {colorContrast, colorDefaults} from "@d3plus/color";
import {useJsdom} from "~test/jsdom.js";
import {Tooltip} from "../../index.ts";
import {resolveTheme} from "../../src/utils/theme.ts";

useJsdom();

/**
    A tooltip's text: the theme's tooltip text on the theme's own fill, and
    otherwise whichever of `colorDefaults`' pair reads on the fill, pure black
    or white under high contrast.
*/

const textOn = (theme, background) => {
  const tip = new Tooltip();
  tip._theme = theme;
  if (background) tip.background(background);
  return tip.schema.tooltipStyle.color({}, 0);
};

it("takes the theme's tooltip text on the theme's own fill", () => {
  for (const name of ["light", "dark", "high-contrast", "high-contrast-dark"]) {
    const theme = resolveTheme(name);
    assert.strictEqual(textOn(theme), theme.tooltip.text, name);
  }
});

it("is pure black or white on a custom fill under high contrast", () => {
  for (const name of ["high-contrast", "high-contrast-dark"]) {
    const theme = resolveTheme(name);
    assert.strictEqual(textOn(theme, "#4059c7"), "#ffffff", name);
    assert.strictEqual(textOn(theme, "#ea7a11"), "#000000", name);
  }
});

it("keeps the colorDefaults pair on a custom fill outside high contrast", () => {
  for (const name of ["light", "dark"]) {
    const theme = resolveTheme(name);
    for (const fill of ["#4059c7", "#ea7a11"])
      assert.strictEqual(
        textOn(theme, fill),
        colorContrast(fill, colorDefaults),
        `${name} ${fill}`,
      );
  }
});
