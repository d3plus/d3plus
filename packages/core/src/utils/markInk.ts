import {colorContrast, type ColorDefaults} from "@d3plus/color";

import type {ResolvedTheme} from "./theme.js";

/** The text colors a label on a mark picks between under high contrast. */
export const HIGH_CONTRAST_INK: Readonly<
  Pick<ColorDefaults, "dark" | "light">
> = Object.freeze({dark: "#000000", light: "#ffffff"});

/** The parts of a chart or component `markInk` reads. */
export interface InkHost {
  schema: {colorDefaults?: Partial<ColorDefaults>};
  _theme?: ResolvedTheme;
}

/**
    The text colors a label drawn on a mark picks between (with
    `colorContrast`, against the mark's fill): pure black and white under a
    high-contrast theme, else the host's own `colorDefaults`, as given.
    @param host The chart or component drawing the label.
*/
export function markInk(host: InkHost): Partial<ColorDefaults> | undefined {
  return host._theme?.highContrast
    ? HIGH_CONTRAST_INK
    : host.schema.colorDefaults;
}

/**
    The text color that reads on a background (with `colorContrast`): the
    theme's own text on the chart's background under high contrast, pure
    black or white on any other, else whichever of the host's `colorDefaults`
    contrasts more.
    @param host The chart or component drawing the text.
    @param background The color behind the text.
*/
export function textOn(host: InkHost, background: string): string {
  const theme = host._theme;
  return theme?.highContrast && background === theme.background
    ? theme.text
    : colorContrast(background, markInk(host));
}

/**
    The color of a label drawn in its series' color on the chart's background:
    the theme's text under high contrast, else that color.
    @param host The chart drawing the label.
    @param color The series' label color.
*/
export function seriesLabelInk(
  host: Pick<InkHost, "_theme">,
  color: string,
): string {
  return host._theme?.highContrast ? host._theme.text : color;
}
