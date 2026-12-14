import type {ThemeTokens} from "./theme.js";

/**
    The high-contrast light theme's tokens: black text and axes on white,
    gridlines and secondary text dark enough to read at WCAG AA, a traffic
    light and sequential hue that each clear 4.5:1 on white, and a color
    scale whose midpoint is a gray that clears 3:1.
*/
export const themeHighContrast: ThemeTokens = Object.freeze({
  background: "#ffffff",
  text: "#000000",
  textMuted: "#3d3d3d",
  axis: "#000000",
  gridline: "#767676",
  accent: "#0047b3",
  hidden: "#767676",
  context: "#595959",
  link: "#595959",
  on: "#00701a",
  caution: "#8f5a00",
  off: "#b00020",
  sequential: "#0047b3",
  neutral: "#ffffff",
  colorScale: Object.freeze({max: "#0047b3", mid: "#8a8a8a", min: "#b00020"}),
  tooltip: Object.freeze({
    background: "#ffffff",
    text: "#000000",
    border: "#000000",
    shadow: "none",
    divider: "#000000",
  }),
  overlay: Object.freeze({
    background: "#ffffff",
    text: "#000000",
    border: "#000000",
  }),
  table: Object.freeze({
    background: "#ffffff",
    text: "#000000",
    header: "#ffffff",
    border: "#000000",
    rule: "#767676",
  }),
});

/** The high-contrast dark theme's tokens: the light one's, white on black. */
export const themeHighContrastDark: ThemeTokens = Object.freeze({
  background: "#000000",
  text: "#ffffff",
  textMuted: "#d6d6d6",
  axis: "#ffffff",
  gridline: "#8c8c8c",
  accent: "#80bfff",
  hidden: "#8c8c8c",
  context: "#a6a6a6",
  link: "#a6a6a6",
  on: "#4ce06a",
  caution: "#ffc233",
  off: "#ff7a7a",
  sequential: "#80bfff",
  neutral: "#000000",
  colorScale: Object.freeze({max: "#80bfff", mid: "#666666", min: "#ff7a7a"}),
  tooltip: Object.freeze({
    background: "#000000",
    text: "#ffffff",
    border: "#ffffff",
    shadow: "none",
    divider: "#ffffff",
  }),
  overlay: Object.freeze({
    background: "#000000",
    text: "#ffffff",
    border: "#ffffff",
  }),
  table: Object.freeze({
    background: "#000000",
    text: "#ffffff",
    header: "#000000",
    border: "#ffffff",
    rule: "#8c8c8c",
  }),
});

/** The theme presets a setting or a custom theme's `base` can name. */
export type ThemePresetName =
  "light" | "dark" | "high-contrast" | "high-contrast-dark";

/** Whether a preset name is one of the high-contrast pair. */
export const isHighContrastPreset = (name: unknown): boolean =>
  name === "high-contrast" || name === "high-contrast-dark";
