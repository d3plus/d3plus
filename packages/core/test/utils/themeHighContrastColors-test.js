import {describe, it} from "vitest";
import assert from "assert";
import {scaleOrdinal} from "d3-scale";
import {hcl} from "d3-color";

import {colorDefaults} from "../../../color/index.ts";
import {colorToOklch, contrastRatio} from "../../../color/src/oklab.ts";
import colorValidate from "../../../color/src/validate.ts";
import {
  contrastBetween,
  highContrastRamp,
  highContrastScale,
  highContrastScheme,
} from "../../src/utils/themeHighContrastColors.ts";

const SURFACES = {light: "#ffffff", dark: "#000000"};
const SECOND_RING_CAP = {light: 12, dark: 17};

describe("highContrastScheme", () => {
  for (const mode of ["light", "dark"]) {
    const palette = highContrastScheme[mode];
    const surface = SURFACES[mode];

    it(`${mode}: sixteen distinct colors, each at 4.5:1 or more on ${surface}`, () => {
      assert.strictEqual(palette.length, 16);
      assert.strictEqual(new Set(palette).size, 16);
      for (const c of palette)
        assert.ok(contrastRatio(c, surface) >= 4.5, `${c} on ${surface}`);
    });

    it(`${mode}: every first-ring pair stays apart under protanopia and deuteranopia`, () => {
      const cvd = colorValidate(palette.slice(0, 8), {
        mode,
        surface,
        pairs: "all",
      }).checks.find(c => c.name === "CVD separation");
      assert.strictEqual(cvd.state, "pass", cvd.detail);
      const worst = Number(/ΔE ([\d.]+)/.exec(cvd.detail)[1]);
      const defaults = colorValidate(colorDefaults.scale.range().slice(0, 8), {
        mode: "light",
        pairs: "all",
      }).checks.find(c => c.name === "CVD separation");
      const baseline = Number(/ΔE ([\d.]+)/.exec(defaults.detail)[1]);
      assert.ok(worst > baseline, `${worst} vs the default's ${baseline}`);
    });

    it(`${mode}: the second ring puts a new hue in each gap between the first's`, () => {
      const hue = c => ((colorToOklch(c).h % 360) + 360) % 360;
      const first = palette
        .slice(0, 8)
        .map(hue)
        .sort((x, y) => x - y);
      const second = palette.slice(8).map(hue);
      const gaps = first.map((h, i) => [h, first[(i + 1) % 8]]);
      const inGap = (h, [from, to]) =>
        from < to ? h > from && h < to : h > from || h < to;
      for (const gap of gaps)
        assert.strictEqual(
          second.filter(h => inGap(h, gap)).length,
          1,
          `one second-ring hue between ${gap.map(Math.round).join("° and ")}°`,
        );
      const all = colorValidate([...palette], {
        mode,
        surface,
        pairs: "all",
      }).checks.find(c => c.name === "CVD separation");
      const worst = Number(/ΔE ([\d.]+)/.exec(all.detail)[1]);
      assert.ok(worst >= 11, `all sixteen apart: ${all.detail}`);
    });

    it(`${mode}: the second ring stays under ${SECOND_RING_CAP[mode]}:1, no near-black or near-white`, () => {
      for (const c of palette.slice(8))
        assert.ok(
          contrastRatio(c, surface) <= SECOND_RING_CAP[mode],
          `${c}: ${contrastRatio(c, surface)}`,
        );
    });
  }

  it("is darker than the default palette on light, brighter on dark", () => {
    const mean = (colors, surface) =>
      colors.reduce((sum, c) => sum + contrastRatio(c, surface), 0) /
      colors.length;
    const defaults = colorDefaults.scale.range().slice(0, 8);
    assert.ok(
      mean(highContrastScheme.light.slice(0, 8), "#ffffff") >
        mean(defaults, "#ffffff"),
    );
    assert.ok(
      mean(highContrastScheme.dark.slice(0, 8), "#000000") >
        mean(defaults, "#000000"),
    );
  });

  it("is frozen", () => {
    assert.ok(Object.isFrozen(highContrastScheme));
    assert.ok(Object.isFrozen(highContrastScheme.light));
    assert.ok(Object.isFrozen(highContrastScheme.dark));
  });
});

describe("highContrastScale", () => {
  it("assigns from the palette, keeping the slots the scale has seen", () => {
    const scale = scaleOrdinal().range(["#111111", "#222222", "#333333"]);
    scale("a");
    scale("b");
    const light = highContrastScale(scale, false);
    assert.deepStrictEqual(light.range(), [...highContrastScheme.light]);
    assert.strictEqual(light("b"), highContrastScheme.light[1]);
    assert.strictEqual(light("a"), highContrastScheme.light[0]);
    assert.strictEqual(light("c"), highContrastScheme.light[2]);
    assert.strictEqual(
      scale.domain().length,
      2,
      "the scale itself is untouched",
    );
    for (let i = 3; i < 16; i++) light(`k${i}`);
    assert.strictEqual(light("k15"), highContrastScheme.light[15]);
    assert.strictEqual(
      light("k16"),
      highContrastScheme.light[0],
      "repeats after 16",
    );
  });

  it("keeps one copy per scale and palette", () => {
    const scale = scaleOrdinal().range(["#111111"]);
    assert.strictEqual(
      highContrastScale(scale, false),
      highContrastScale(scale, false),
    );
    assert.strictEqual(
      highContrastScale(scale, true),
      highContrastScale(scale, true),
    );
    assert.notStrictEqual(
      highContrastScale(scale, false),
      highContrastScale(scale, true),
    );
    assert.deepStrictEqual(highContrastScale(scale, true).range(), [
      ...highContrastScheme.dark,
    ]);
    assert.notStrictEqual(
      highContrastScale(scale, false),
      highContrastScale(scaleOrdinal().range(["#111111"]), false),
    );
  });
});

describe("contrastBetween", () => {
  it("is the WCAG ratio, either way round", () => {
    assert.strictEqual(contrastBetween("#000", "#fff"), 21);
    assert.strictEqual(contrastBetween("#fff", "#fff"), 1);
    assert.ok(
      Math.abs(contrastBetween("#767676", "#ffffff") - 4.54) < 0.01,
      "gray 767676 on white",
    );
    assert.strictEqual(
      contrastBetween("#0047b3", "#ffffff"),
      contrastBetween("#ffffff", "#0047b3"),
    );
  });
});

describe("highContrastRamp", () => {
  const bases = ["#0047b3", "#b00020", "#80bfff", "#ff7a7a", "#00701a"];

  for (const background of ["#ffffff", "#000000", "#16171b"]) {
    it(`every step clears 3:1 on ${background}, moving away from it`, () => {
      const dark = background !== "#ffffff";
      for (const base of bases) {
        const steps = highContrastRamp(base, 6, background);
        assert.strictEqual(steps.length, 6);
        for (const c of steps)
          assert.ok(
            contrastBetween(c, background) >= 2.95,
            `${c} (from ${base}) on ${background}`,
          );
        const ls = steps.map(c => hcl(c).l);
        for (let i = 1; i < ls.length; i++)
          assert.ok(
            dark ? ls[i] > ls[i - 1] : ls[i] < ls[i - 1],
            `${base}: step ${i} moves away from the background`,
          );
        assert.ok(
          dark
            ? ls[ls.length - 1] >= hcl(base).l - 1
            : ls[ls.length - 1] <= hcl(base).l + 1,
          `${base}: the far end reaches the base`,
        );
      }
    });
  }

  it("keeps the base's hue", () => {
    const steps = highContrastRamp("#0047b3", 4, "#ffffff");
    for (const c of steps)
      assert.ok(Math.abs(hcl(c).h - hcl("#0047b3").h) < 12, c);
  });

  it("returns the base alone for one step, and nothing for none", () => {
    assert.deepStrictEqual(highContrastRamp("#0047b3", 1, "#ffffff"), [
      "#0047b3",
    ]);
    assert.deepStrictEqual(highContrastRamp("#0047b3", 0, "#ffffff"), []);
  });
});
