/**
    The zoom panel's markup: an overview's range buttons, the zoom buttons,
    and the "More Controls" (⋯) menu at its right end, in labeled sections:
    Zoom (the zoom buttons that don't fit, and Brush Zoom), Range (an
    overview's range buttons that don't fit), Select (Box Select and
    Lasso Select), and Controls (the chart's `controls` placed in the menu,
    and those placed at the top-right that don't fit).

    @module
*/

import type Viz from "../viz/Viz.js";
import {saveControlMenuStyleDefault} from "../viz/vizDefaults.js";
import {escapeHtml} from "./controlButtonStyle.js";
import {
  buttonHtml,
  moreButtonHtml,
  panelControlsHtml,
  showsZoomControls,
  zoomButtonSpecs,
  panelZoomButtons,
  zoomControlsBox,
  zoomRangeItems,
  ZOOM_MORE_LABEL,
  ZOOM_PANEL_BUTTONS,
  type ZoomButtonSpec,
  type ZoomRangeItem,
} from "./zoomControlsMarkup.js";
import {rangeRowHtml} from "./zoomRangeRow.js";
import {controlMenuHtml} from "./controlsMarkup.js";
import {chartControls, placedControls} from "./controlsState.js";
import {
  styleText,
  zoomMenuItemStyle,
  ZOOM_MENU_DIVIDER_STYLE,
  ZOOM_MENU_HEADING_STYLE,
  ZOOM_MENU_STYLE,
} from "./zoomMenuStyle.js";

/** A section of the "More Controls" menu: its key, its heading, and its items' markup. */
export interface ZoomMenuSection {
  key: "zoom" | "range" | "select" | "controls";
  label: string;
  items: string[];
}

/** A tool's or a zoom button's menu item: its icon and label. A toggle (brush, box, lasso) is a `menuitemcheckbox`. */
function toolItemHtml(viz: Viz, spec: ZoomButtonSpec): string {
  const {cls, label, icon, pressed} = spec;
  const role = pressed === undefined ? "menuitem" : "menuitemcheckbox";
  const checked = pressed === undefined ? "" : ` aria-checked="${pressed}"`;
  return `<button type="button" role="${role}" tabindex="-1" class="zoom-menu-item ${cls}${pressed ? " active" : ""}"${checked} style="${zoomMenuItemStyle(Boolean(pressed))}">${icon}<span class="zoom-menu-label">${escapeHtml(viz.schema.translate(label))}</span></button>`;
}

/** An empty slot the size of an item's icon, so a text-only item's text lines up with the labels beside icons. */
const ICON_SPACE = `<span class="zoom-menu-icon-space" aria-hidden="true" style="display:inline-block;width:12px;height:12px;flex-shrink:0"></span>`;

/**
    A range button folded into the menu: a `menuitemradio` showing its text
    (in line with the labels of the items with icons), with its spelled-out
    label for screen readers. It starts unchecked: the panel checks the one
    in view on every paint (see `syncRangeMenu`), so a change of window
    never rewrites the menu.
*/
function rangeItemHtml(item: ZoomRangeItem): string {
  return `<button type="button" role="menuitemradio" tabindex="-1" class="zoom-menu-item zoom-menu-range" data-range="${item.index}" aria-checked="false" aria-label="${escapeHtml(item.ariaLabel)}" style="${zoomMenuItemStyle(false)}">${ICON_SPACE}<span class="zoom-menu-label">${escapeHtml(item.label)}</span></button>`;
}

/**
    The menu's sections, in order, leaving out any with no items: "Zoom"
    (the zoom buttons past `visible`, and Brush Zoom), "Range" (an
    overview's range buttons that don't fit its row), "Select" (the box
    and lasso tools), and "Controls" (the chart's `controls` in the menu,
    each under its own label). Without the zoom controls (see
    `showsZoomControls`), only the range and the controls.
    @param viz The chart.
    @param visible How many zoom buttons show in the panel.
    @param folded The range buttons folded into the menu.
    @param controls The indices of the `controls` in the menu: those placed there by default.
*/
export function zoomMenuSections(
  viz: Viz,
  visible: number = ZOOM_PANEL_BUTTONS,
  folded: ZoomRangeItem[] = [],
  controls: number[] = placedControls(viz, "menu"),
): ZoomMenuSection[] {
  const specs = showsZoomControls(viz) ? zoomButtonSpecs(viz) : [];
  const all = chartControls(viz);
  const tool = (spec: ZoomButtonSpec): string => toolItemHtml(viz, spec);
  const brush = specs.filter(spec => spec.key === "zoomBrush");
  const select = specs.filter(
    spec => spec.key === "selectBox" || spec.key === "selectLasso",
  );
  const sections: ZoomMenuSection[] = [
    {
      key: "zoom",
      label: "Zoom",
      items: [
        ...specs.slice(visible, ZOOM_PANEL_BUTTONS).map(tool),
        ...brush.map(tool),
      ],
    },
    {key: "range", label: "Range", items: folded.map(rangeItemHtml)},
    {key: "select", label: "Select", items: select.map(tool)},
    {
      key: "controls",
      label: "Controls",
      items: controls.map(i => controlMenuHtml(all[i], i)),
    },
  ];
  return sections.filter(section => section.items.length);
}

/**
    The "More Controls" button and its menu, styled like the download menu:
    each section a labeled group under a heading that isn't an item, with a
    divider between sections. The button shows the icon of a tool that is
    on (see `moreButtonHtml`).
    @param viz The chart.
    @param sections The menu's sections (see `zoomMenuSections`).
    @param active The tool that is on, if any.
*/
export function zoomMenuHtml(
  viz: Viz,
  sections: ZoomMenuSection[],
  active?: ZoomButtonSpec,
): string {
  const t = (text: string): string => escapeHtml(viz.schema.translate(text));
  const divider = `<span role="separator" class="zoom-menu-divider" style="${styleText(ZOOM_MENU_DIVIDER_STYLE)}"></span>`;
  const groups = sections.map(
    ({key, label, items}) =>
      `<span role="group" class="zoom-menu-section zoom-menu-${key}-section" aria-label="${t(label)}" style="display:flex;flex-direction:column"><span class="zoom-menu-heading" role="presentation" aria-hidden="true" style="${styleText(ZOOM_MENU_HEADING_STYLE)}">${t(label)}</span>${items.join("")}</span>`,
  );
  return (
    `<span class="zoom-more-root" style="position:relative;display:inline-flex;align-items:center;pointer-events:auto">` +
    moreButtonHtml(viz, active) +
    `<span class="d3plus-zoom-menu" id="${viz._uuid}-zoom-menu" role="menu" aria-label="${t(ZOOM_MORE_LABEL)}" style="${styleText(saveControlMenuStyleDefault, ZOOM_MENU_STYLE)}">${groups.join(divider)}</span></span>`
  );
}

/**
    The panel's markup: the `controls` placed at the top-right that fit
    (past `placed` they fold into the menu), an overview's range buttons
    (see `zoomRangeRow.ts`), then as many of the zoom buttons (zoom in, zoom out, reset) as fit beside
    the top-left controls (`visible`, see `zoomControlsBox`), in order, then
    the "More Controls" button, whose menu holds the rest (see
    `zoomMenuSections`), the range buttons that don't fit (past `ranges`)
    among them. Real <button>s (not <div>s) so a host page's own button
    styling (Tailwind, Bootstrap, a design system's global `button` reset)
    applies through the cascade once a `zoomControlClassName` auto-disables
    the inline defaults. `zoomControlClassName` layers a consumer's own class
    onto each button without losing the fixed classes event delegation
    depends on. Each button takes the pointer back from the panel
    (`ZOOM_PANEL_STYLE`).
    @param viz The chart.
    @param visible How many zoom buttons show before the menu; as many as fit by default.
    @param ranges How many range buttons show in the row; as many as fit by default.
    @param placed How many top-right controls show in the panel; as many as fit by default.
*/
export function zoomControlsHtml(
  viz: Viz,
  visible?: number,
  ranges?: number,
  placed?: number,
): string {
  const range = zoomRangeItems(viz);
  const topRight = placedControls(viz, "top-right");
  const box =
    visible === undefined || ranges === undefined || placed === undefined
      ? zoomControlsBox(viz)
      : null;
  const shown = Math.min(
    visible ?? box?.visible ?? ZOOM_PANEL_BUTTONS,
    panelZoomButtons(viz),
  );
  const row = Math.min(ranges ?? box?.ranges ?? range.length, range.length);
  const own = Math.min(
    placed ?? box?.controls ?? topRight.length,
    topRight.length,
  );
  const specs = zoomButtonSpecs(viz);
  const menuControls = [
    ...topRight.slice(own),
    ...placedControls(viz, "menu"),
  ].sort((a, b) => a - b);
  const sections = zoomMenuSections(viz, shown, range.slice(row), menuControls);
  return (
    panelControlsHtml(viz, topRight.slice(0, own)) +
    (row ? rangeRowHtml(viz, range.slice(0, row)) : "") +
    specs
      .slice(0, shown)
      .map(spec => buttonHtml(viz, spec))
      .join("") +
    (sections.length
      ? zoomMenuHtml(
          viz,
          sections,
          specs.slice(ZOOM_PANEL_BUTTONS).find(spec => spec.pressed),
        )
      : "")
  );
}
