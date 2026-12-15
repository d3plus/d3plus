import type {ColorDefaults} from "@d3plus/color";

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
