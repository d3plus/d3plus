import {it} from "vitest";
import assert from "assert";
import {colorContrast, colorDefaults} from "@d3plus/color";
import {useJsdom} from "~test/jsdom.js";
import {Tooltip} from "../../index.ts";
import {resolveTheme} from "../../src/utils/theme.ts";
import {tooltipStyleInk} from "../../src/components/tooltipInk.ts";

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

it("under high contrast, a user's text color gives way to black or white", () => {
  for (const [name, ink] of [
    ["high-contrast", "rgb(0, 0, 0)"],
    ["high-contrast-dark", "rgb(255, 255, 255)"],
  ]) {
    document.body.innerHTML = "";
    const tip = new Tooltip()
      .tooltipStyle({color: "#e8590c"})
      .data([{id: "a", title: "Hello"}]);
    tip._theme = resolveTheme(name);
    tip.render();
    const el = (tip._portalEl ?? document.body).querySelector(
      ".d3plus-tooltip",
    );
    assert.strictEqual(el.style.color, ink, name);
  }
});

it("outside high contrast, keeps a user's text color", () => {
  const tip = new Tooltip()
    .tooltipStyle({color: "#e8590c"})
    .data([{id: "a", title: "Hello"}]);
  tip._theme = resolveTheme("light");
  tip.render();
  const el = (tip._portalEl ?? document.body).querySelector(".d3plus-tooltip");
  assert.strictEqual(el.style.color, "rgb(232, 89, 12)");
});

it("tooltipStyleInk leaves the styles as given outside high contrast", () => {
  const style = {color: "#e8590c"};
  const t = {_theme: resolveTheme("dark"), schema: {background: () => "#fff"}};
  assert.strictEqual(tooltipStyleInk(t, style), style);
  t._theme = resolveTheme("high-contrast");
  assert.strictEqual(tooltipStyleInk(t, style).color({}, 0), "#000000");
  assert.strictEqual(style.color, "#e8590c", "copies");
});
