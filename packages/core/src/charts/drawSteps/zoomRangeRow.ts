/**
    The row of range buttons an overview chart's zoom panel shows at its
    top-right, left of the zoom buttons ("1M", "6M", "YTD", "1Y", "All"; see
    `rangeSelector.ts`),
    styled like the zoom buttons (`zoomControlStyle`, `zoomControlClassName`)
    with room for their text. The button showing the overview's window is
    pressed.

    @module
*/

import {fontFamily, fontFamilyStringify} from "@d3plus/text";
import type Viz from "../viz/Viz.js";
import {
  zoomControlStyleActiveDefault,
  zoomControlStyleDefault,
  zoomControlStyleHoverDefault,
} from "../viz/vizDefaults.js";
import {
  controlButtonStyles,
  escapeHtml,
  paintControlButton,
} from "./controlButtonStyle.js";
import type {ZoomRangeItem} from "./zoomControlsMarkup.js";
import {paintZoomMenuItem} from "./zoomMenuStyle.js";

/**
    A range button's layout on top of the zoom buttons' style: as wide as
    its text (the zoom buttons are square), in a smaller, lighter font.
*/
export const RANGE_BUTTON_LAYOUT: Record<string, string> = {
  width: "auto",
  "min-width": "20px",
  padding: "0 5px",
  font: `600 11px/1 ${fontFamilyStringify(fontFamily)}`,
};

/** The gap between two range buttons. */
export const RANGE_BUTTON_GAP = 2;

/**
    The row's markup: a group labeled "Range" of real buttons, each with its
    text and its spelled-out `aria-label` ("Last 6 months"). Each starts
    unpressed: the panel presses the one in view on every paint (see
    `syncRangeRow`), so a change of window never rewrites the row.
    @param viz The chart.
    @param items The buttons.
*/
export function rangeRowHtml(viz: Viz, items: ZoomRangeItem[]): string {
  const extra = viz.schema.zoomControlClassName
    ? ` ${escapeHtml(viz.schema.zoomControlClassName)}`
    : "";
  const buttons = items.map(
    item =>
      `<button type="button" class="d3plus-range-button${extra}" data-range="${item.index}" aria-pressed="false" aria-label="${escapeHtml(item.ariaLabel)}">${escapeHtml(item.label)}</button>`,
  );
  return `<div class="d3plus-range-selector" role="group" aria-label="${escapeHtml(viz.schema.translate("Range"))}" style="display:inline-flex;gap:${RANGE_BUTTON_GAP}px;pointer-events:auto">${buttons.join("")}</div>`;
}

/**
    Paints a range button for its state: the zoom buttons' base, hover, and
    active (pressed) styles, with `RANGE_BUTTON_LAYOUT` over the base.
    @param viz The chart.
    @param btn The button.
    @param hovered Whether the pointer is over it.
*/
export function paintRangeButton(
  viz: Viz,
  btn: HTMLElement,
  hovered = false,
): void {
  const {base, active, hover} = controlButtonStyles(viz.schema, "zoomControl", {
    base: zoomControlStyleDefault,
    active: zoomControlStyleActiveDefault,
    hover: zoomControlStyleHoverDefault,
  });
  paintControlButton(
    btn,
    {base: {...base, ...RANGE_BUTTON_LAYOUT}, active, hover},
    hovered,
    btn.classList.contains("active"),
  );
}

/**
    Presses the button whose window the chart shows (its `.active` class,
    `aria-pressed`, and active style) and releases the rest, binding each
    button's hover style once. Runs on every paint, so the pressed button
    follows the window however it changes.
    @param viz The chart.
    @param host The element holding the row.
    @param active The `rangeSelector` index of the button in view, or -1.
*/
export function syncRangeRow(viz: Viz, host: ParentNode, active: number): void {
  host.querySelectorAll<HTMLElement>(".d3plus-range-button").forEach(btn => {
    if (!btn.dataset.rangeBound) {
      btn.dataset.rangeBound = "1";
      btn.addEventListener("mouseenter", () => {
        btn.dataset.hovered = "1";
        paintRangeButton(viz, btn, true);
      });
      btn.addEventListener("mouseleave", () => {
        delete btn.dataset.hovered;
        paintRangeButton(viz, btn, false);
      });
    }
    const on = Number(btn.dataset.range) === active;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
    paintRangeButton(viz, btn, btn.dataset.hovered === "1");
  });
}

/**
    Checks the range button folded into the "More Controls" menu whose
    window the chart shows (its `.active` class, `aria-checked`, and checked
    style) and unchecks the rest. Runs on every paint, as `syncRangeRow`
    does for the row.
    @param host The element holding the menu.
    @param active The `rangeSelector` index of the button in view, or -1.
*/
export function syncRangeMenu(host: ParentNode, active: number): void {
  host.querySelectorAll<HTMLElement>(".zoom-menu-range").forEach(item => {
    const on = Number(item.dataset.range) === active;
    item.classList.toggle("active", on);
    item.setAttribute("aria-checked", String(on));
    paintZoomMenuItem(item, item === item.ownerDocument.activeElement);
  });
}

/**
    The row's width before it has been measured, for the default 11px text:
    about 7px a character plus 10px of padding, 20px at least, per button.
    @param items The buttons.
*/
export function estimatedRangeRowWidth(items: ZoomRangeItem[]): number {
  if (!items.length) return 0;
  return (
    items.reduce(
      (sum, {label}) => sum + Math.max(20, label.length * 7 + 10),
      0,
    ) +
    (items.length - 1) * RANGE_BUTTON_GAP
  );
}
