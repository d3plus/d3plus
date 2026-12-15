import {hcl, rgb} from "d3-color";
import type {ColorDefaults} from "@d3plus/color";

/**
    The high-contrast themes' categorical palettes: darker hues for the light
    theme and brighter ones for the dark theme. Every color clears 4.5:1
    against its theme's background (white or black), and the slots are
    spread to keep every pair apart in CIELAB under normal vision,
    protanopia, deuteranopia, and tritanopia (worst pair ΔE 21 on white and
    29 on black among the first eight, against 12 for the default palette).
    Slots nine and up are a second ring of the same hues, each at least 0.1
    OKLCH lightness from its first-ring hue (worst pair across all sixteen
    ΔE 12 on white and 15 on black).
*/
export const highContrastScheme: Readonly<{
  light: readonly string[];
  dark: readonly string[];
}> = Object.freeze({
  light: Object.freeze([
    "#4059c7", // blue
    "#a96309", // orange
    "#57804a", // green
    "#712d38", // maroon
    "#513382", // purple
    "#2d7ea1", // teal
    "#6a3660", // plum
    "#4e4200", // olive
    // second ring
    "#111f8f", // navy
    "#6d3f29", // brown
    "#102e04", // forest
    "#86585a", // rosewood
    "#7b69c1", // violet
    "#005f84", // deep teal
    "#451d33", // aubergine
    "#776929", // khaki
  ]),
  dark: Object.freeze([
    "#4e79fa", // blue
    "#ea7a11", // orange
    "#aae6b4", // mint
    "#e14547", // red
    "#8b70ba", // lavender
    "#7adff5", // cyan
    "#b16c85", // rose
    "#e5dd7b", // sand
    // second ring
    "#9ab5f5", // periwinkle
    "#af600a", // amber
    "#45914f", // green
    "#d69190", // salmon
    "#ae8bfd", // lilac
    "#69a0bc", // steel blue
    "#e5b2c2", // pink
    "#c0b272", // khaki
  ]),
});

type CategoricalScale = ColorDefaults["scale"];

/** Each chart's high-contrast copies of its own categorical scale. */
const scaleCopies = new WeakMap<
  object,
  {light?: CategoricalScale; dark?: CategoricalScale}
>();

/**
    A copy of a chart's own categorical scale that assigns from the
    high-contrast palette (see `highContrastScheme`). It keeps the values the
    scale has already seen in their slots, and each chart keeps one copy per
    palette, so a value holds its color across redraws.
    @param scale The chart's own categorical scale.
    @param dark Whether to assign from the dark theme's palette.
*/
export function highContrastScale(
  scale: CategoricalScale,
  dark: boolean,
): CategoricalScale {
  const copies = scaleCopies.get(scale) ?? {};
  scaleCopies.set(scale, copies);
  const key = dark ? "dark" : "light";
  copies[key] ??= scale.copy().range(highContrastScheme[key]);
  return copies[key];
}

/** The WCAG 2.x relative luminance of a CSS color. */
function luminance(c: string): number {
  const {r, g, b} = rgb(c);
  const lin = (v: number): number => {
    const s = Math.min(255, Math.max(0, v)) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
    The WCAG 2.x contrast ratio between two CSS colors.
    @param a A CSS color.
    @param b Another CSS color.
*/
export function contrastBetween(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The contrast the near end of a high-contrast ramp keeps from the background. */
const RAMP_FLOOR = 3;
/** The CIE lightness a high-contrast ramp spans past its near end. */
const RAMP_SPAN = 30;

/**
    An `n`-step single-hue ramp toward `base` for the high-contrast themes,
    ordered low→high: its lowest step clears 3:1 against the background and
    each step after it moves further from the background (darker on a light
    background, brighter on a dark one), ending at least as far as `base`.
    @param base The ramp's high-value color.
    @param n How many steps to produce.
    @param background The theme's background.
*/
export function highContrastRamp(
  base: string,
  n: number,
  background: string,
): string[] {
  if (n <= 0) return [];
  if (n === 1) return [base];
  const {h, c} = hcl(base);
  const hue = Number.isNaN(h) ? 0 : h;
  const chroma = Number.isNaN(c) ? 0 : c;
  const dark = luminance(background) < 0.18;
  const at = (l: number, k: number): string =>
    hcl(hue, chroma * k, l).formatHex();
  // The lightness nearest the background that still clears the floor.
  let [lo, hi] = [0, 100];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const clears = contrastBetween(at(mid, 0.6), background) >= RAMP_FLOOR;
    if (clears === dark) hi = mid;
    else lo = mid;
  }
  const near = dark ? hi : lo;
  const baseL = hcl(base).l;
  const far = dark
    ? Math.min(98, Math.max(baseL, near + RAMP_SPAN))
    : Math.max(8, Math.min(baseL, near - RAMP_SPAN));
  const steps: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    steps.push(at(near + (far - near) * t, 0.6 + 0.4 * t));
  }
  return steps;
}
