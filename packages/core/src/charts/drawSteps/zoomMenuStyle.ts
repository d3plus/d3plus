/**
    The fixed styles of the zoom panel's "More Controls" menu (its items,
    section headings, and dividers), shared by its markup
    (`zoomControlsMenuMarkup.ts`), the toggles' sync (`zoomControlsMarkup.ts`),
    and its keyboard handling (`zoomControlsMenu.ts`).

    @module
*/

import {fontFamily, fontFamilyStringify} from "@d3plus/text";
import {
  saveControlMenuItemStyleDefault,
  saveControlMenuItemStyleHoverDefault,
} from "../viz/vizDefaults.js";
import {escapeHtml, kebab, paintControlButton} from "./controlButtonStyle.js";

/** The menu's fixed layout while closed; the menu shows by setting `display: flex`. */
export const ZOOM_MENU_STYLE: Record<string, string> = {
  position: "absolute",
  top: "100%",
  right: "0",
  "z-index": "1",
  display: "none",
  "flex-direction": "column",
  "min-width": "max-content",
};

/** Each menu item's fixed layout: its icon beside its label. */
export const ZOOM_MENU_ITEM_STYLE: Record<string, string> = {
  display: "flex",
  "align-items": "center",
  gap: "6px",
  width: "100%",
  "text-align": "start",
  "white-space": "nowrap",
  cursor: "pointer",
};

/** A checked item (a tool that is on, the range in view): bold, with an accent bar at its start. */
export const ZOOM_MENU_ITEM_ACTIVE_STYLE: Record<string, string> = {
  "box-shadow": "inset 2px 0 0 AccentColor",
  "font-weight": "600",
};

/** A section's heading ("Zoom", "Select", "Range"): small and muted, not an item. */
export const ZOOM_MENU_HEADING_STYLE: Record<string, string> = {
  display: "block",
  font: `600 10px/1.2 ${fontFamilyStringify(fontFamily)}`,
  opacity: "0.7",
  padding: "4px 10px 2px",
  "white-space": "nowrap",
};

/** The line between two sections. */
export const ZOOM_MENU_DIVIDER_STYLE: Record<string, string> = {
  display: "block",
  height: "1px",
  margin: "2px 0",
  background: "rgba(128, 128, 128, 0.5)",
};

/** Inline style text from style objects. */
export function styleText(...styles: Record<string, unknown>[]): string {
  return styles
    .flatMap(style => Object.entries(style))
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => `${kebab(k)}:${escapeHtml(v)}`)
    .join(";");
}

/** A menu item's inline style text, checked or not. */
export function zoomMenuItemStyle(checked: boolean): string {
  return styleText(
    saveControlMenuItemStyleDefault,
    ZOOM_MENU_ITEM_STYLE,
    checked ? ZOOM_MENU_ITEM_ACTIVE_STYLE : {},
  );
}

/**
    Paints a menu item for its state: the hover style while it has focus,
    and the checked style while it has the `.active` class.
    @param item The item.
    @param focused Whether it has focus.
*/
export function paintZoomMenuItem(item: HTMLElement, focused: boolean): void {
  paintControlButton(
    item,
    {
      base: {...saveControlMenuItemStyleDefault, ...ZOOM_MENU_ITEM_STYLE},
      active: ZOOM_MENU_ITEM_ACTIVE_STYLE,
      hover: saveControlMenuItemStyleHoverDefault,
    },
    focused,
    item.classList.contains("active"),
  );
}
