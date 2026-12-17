import {colorContrast} from "@d3plus/color";
import type {DataPoint} from "@d3plus/data";

import {markInk, type InkHost} from "../utils/markInk.js";
import {themed} from "../utils/theme.js";

/** A tooltip, as its text color reads it. */
export interface TooltipInkHost extends InkHost {
  schema: InkHost["schema"] & {
    background?: (d: DataPoint, i: number) => unknown;
  };
}

/**
    The tooltip's text: the theme's while the fill is the theme's own, and
    otherwise whichever of `colorDefaults`' dark and light reads on the fill
    (pure black or white under high contrast).
    @param t The tooltip.
    @param background Its fill.
*/
export function tooltipText(t: InkHost, background: string): string {
  const contrast = colorContrast(background, markInk(t));
  return t._theme && background === t._theme.tooltip.background
    ? themed(t._theme, x => x.tooltip.text, contrast)
    : contrast;
}

/**
    A tooltip's `tooltipStyle`, with its text color its own under high
    contrast: a `color` the user set gives way to `tooltipText`.
    @param t The tooltip.
    @param style Its `tooltipStyle`.
*/
export function tooltipStyleInk<T extends Record<string, unknown>>(
  t: TooltipInkHost,
  style: T,
): T {
  if (!t._theme?.highContrast) return style;
  return {
    ...style,
    color: (d: DataPoint, i: number) =>
      tooltipText(t, `${t.schema.background?.(d, i) ?? ""}`),
  };
}
