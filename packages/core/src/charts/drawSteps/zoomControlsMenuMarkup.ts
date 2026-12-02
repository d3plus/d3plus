/**
    The zoom panel's markup: its zoom buttons and the "More Controls" (⋯)
    menu at its right end, in two labeled sections: Zoom (the zoom buttons
    that don't fit, Brush Zoom, and a Plot's range selector) and Select
    (Box Select and Lasso Select).

    @module
*/

import type Viz from "../viz/Viz.js";
import {saveControlMenuStyleDefault} from "../viz/vizDefaults.js";
import {escapeHtml} from "./controlButtonStyle.js";
import {
  buttonHtml,
  moreButtonHtml,
  zoomButtonSpecs,
  zoomControlsBox,
  zoomMenuRange,
  ZOOM_MORE_LABEL,
  ZOOM_PANEL_BUTTONS,
  type ZoomButtonSpec,
  type ZoomMenuRangeItem,
} from "./zoomControlsMarkup.js";
import {
  paintZoomMenuItem,
  styleText,
  zoomMenuItemStyle,
  ZOOM_MENU_DIVIDER_STYLE,
  ZOOM_MENU_HEADING_STYLE,
  ZOOM_MENU_STYLE,
} from "./zoomMenuStyle.js";

/** A section of the "More Controls" menu: its key, its heading, and its items' markup. */
export interface ZoomMenuSection {
  key: "zoom" | "select";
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
    A range choice's menu item: a `menuitemradio` showing its text (in line
    with the labels of the items with icons), with its spelled-out label for
    screen readers. It starts unchecked: the panel checks the one in view on
    every paint (see `syncZoomMenuRange`), so a change of window never
    rewrites the menu.
*/
function rangeItemHtml(item: ZoomMenuRangeItem): string {
  return `<button type="button" role="menuitemradio" tabindex="-1" class="zoom-menu-item zoom-menu-range" data-range="${item.index}" aria-checked="false" aria-label="${escapeHtml(item.ariaLabel)}" style="${zoomMenuItemStyle(false)}">${ICON_SPACE}<span class="zoom-menu-label">${escapeHtml(item.label)}</span></button>`;
}

/**
    The range choices as one group of radio items labeled "Range", with no
    heading of its own: it sits in the Zoom section, below Brush Zoom.
*/
function rangeGroupHtml(viz: Viz, items: ZoomMenuRangeItem[]): string {
  const label = escapeHtml(viz.schema.translate("Range"));
  return `<span role="group" class="zoom-menu-range-group" aria-label="${label}" style="display:flex;flex-direction:column">${items.map(rangeItemHtml).join("")}</span>`;
}

/**
    The menu's sections, in order, leaving out any with no items: "Zoom"
    (the zoom buttons past `visible`, Brush Zoom, and the range selector's
    choices) and "Select" (the box and lasso tools). With `zoomControls:
    false`, a Zoom section of the range choices alone.
    @param viz The chart.
    @param visible How many zoom buttons show in the panel.
*/
export function zoomMenuSections(
  viz: Viz,
  visible: number = ZOOM_PANEL_BUTTONS,
): ZoomMenuSection[] {
  const controls = viz.schema.zoomControls !== false;
  const specs = controls ? zoomButtonSpecs(viz) : [];
  const tool = (spec: ZoomButtonSpec): string => toolItemHtml(viz, spec);
  const brush = specs.filter(spec => spec.key === "zoomBrush");
  const select = specs.filter(
    spec => spec.key === "selectBox" || spec.key === "selectLasso",
  );
  const range = zoomMenuRange().items(viz) ?? [];
  const sections: ZoomMenuSection[] = [
    {
      key: "zoom",
      label: "Zoom",
      items: [
        ...specs.slice(visible, ZOOM_PANEL_BUTTONS).map(tool),
        ...brush.map(tool),
        ...(range.length ? [rangeGroupHtml(viz, range)] : []),
      ],
    },
    {key: "select", label: "Select", items: select.map(tool)},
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
    The panel's markup: as many of the zoom buttons (zoom in, zoom out,
    reset) as fit beside the top-left controls (`visible`, see
    `zoomControlsBox`), in order, then the "More Controls" button, whose menu
    holds the rest (see `zoomMenuSections`). Real <button>s (not <div>s) so a
    host page's own button styling (Tailwind, Bootstrap, a design system's
    global `button` reset) applies through the cascade once a
    `zoomControlClassName` auto-disables the inline defaults.
    `zoomControlClassName` layers a consumer's own class onto each button
    without losing the fixed classes event delegation depends on. Each
    button takes the pointer back from the panel (`ZOOM_PANEL_STYLE`).
    @param viz The chart.
    @param visible How many zoom buttons show before the menu; all of them by default.
*/
export function zoomControlsHtml(
  viz: Viz,
  visible: number = zoomControlsBox(viz)?.visible ?? ZOOM_PANEL_BUTTONS,
): string {
  const controls = viz.schema.zoomControls !== false;
  const specs = controls ? zoomButtonSpecs(viz) : [];
  const sections = zoomMenuSections(viz, visible);
  return (
    specs
      .slice(0, Math.min(visible, ZOOM_PANEL_BUTTONS))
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

/**
    Checks the range choice whose window the chart shows (its `.active`
    class, `aria-checked`, and checked style) and unchecks the rest. Runs on
    every paint, so the check follows a zoom gesture.
    @param viz The chart.
    @param host The element holding the menu.
*/
export function syncZoomMenuRange(viz: Viz, host: ParentNode): void {
  const items = host.querySelectorAll<HTMLElement>(".zoom-menu-range");
  if (!items.length) return;
  const active = zoomMenuRange().active(viz);
  items.forEach(item => {
    const on = Number(item.dataset.range) === active;
    item.classList.toggle("active", on);
    item.setAttribute("aria-checked", String(on));
    paintZoomMenuItem(item, item === item.ownerDocument.activeElement);
  });
}
