/**
    Markup, styling, and measurement for the zoom-control button panel —
    shared by the zoom feature (which renders and wires the panel) and the
    top-positioned layout features (title, subtitle, total, legend), which
    measure the panel so their content can leave room for it.

    @module
*/

import type Viz from "../viz/Viz.js";
import {
  zoomControlStyleActiveDefault,
  zoomControlStyleDefault,
  zoomControlStyleHoverDefault,
} from "../viz/vizDefaults.js";
import {
  controlButtonStyles,
  escapeHtml,
  kebab,
  paintControlButton,
  type ControlButtonStyles,
} from "./controlButtonStyle.js";
import {paintZoomMenuItem} from "./zoomMenuStyle.js";
import {
  estimatedRangeRowWidth,
  paintRangeButton,
  RANGE_BUTTON_GAP,
  rangeRowHtml,
} from "./zoomRangeRow.js";
import {chartWidth} from "../viz/letterbox.js";
import {showsNoData} from "../viz/noData.js";
import {controlPanelHtml, estimatedControlWidth} from "./controlsMarkup.js";
import {chartControls, placedControls} from "./controlsState.js";
export {kebab};

/**
    Brush mode is per-chart, not global: it lives on `viz._brushing` and is
    read/written via these helpers.
*/
export function isBrushing(viz: Viz): boolean {
  return Boolean(viz._brushing);
}
export function setBrushing(viz: Viz, value: boolean): void {
  viz._brushing = value;
}

/**
    Resets the select tool a drag uses to `selectMode` whenever `selectMode`
    changes, so the config sets the tool a chart starts with and the
    toolbar buttons switch it from there.
*/
export function syncSelectTool(
  viz: Pick<Viz, "schema"> &
    Partial<Pick<Viz, "_selectTool" | "_selectModeSeen">>,
): void {
  const mode = viz.schema.selectMode || false;
  if (mode === viz._selectModeSeen) return;
  viz._selectModeSeen = mode;
  viz._selectTool = mode || null;
}

/** The resolved base / active / hover button styles for a chart. */
function buttonStyles(viz: Viz): ControlButtonStyles {
  return controlButtonStyles(viz.schema, "zoomControl", {
    base: zoomControlStyleDefault,
    active: zoomControlStyleActiveDefault,
    hover: zoomControlStyleHoverDefault,
  });
}

/** Paints a zoom-control button's inline style for its current state (base/hover/active) — see `paintControlButton`. */
export function paintZoomButton(
  viz: Viz,
  btn: HTMLElement,
  hovered = false,
): void {
  paintControlButton(
    btn,
    buttonStyles(viz),
    hovered,
    btn.classList.contains("active"),
  );
}

/**
    Shared attributes for the four icon `<svg>`s below: one `viewBox`, one
    `stroke-width`, `currentColor` for the stroke (so the icon still follows
    `color` from `zoomControlStyle`/a host page's CSS, same as the glyph
    characters this replaced). Sizing and `vertical-align: middle` live in
    the `style` attribute rather than as `width`/`height` SVG attributes —
    plenty of CSS resets (Bulma's base stylesheet, for one) include a plain
    `svg { width: auto; height: auto }` rule, and *any* CSS declaration beats
    a presentation attribute. An SVG with only a `viewBox` and no definite
    CSS size can collapse to 0×0 inside a flex layout, which is exactly what
    happened here — an inline `style` has enough specificity that no host
    page's element-selector reset can strip it back out. `vertical-align:
    middle` matters because an inline `svg` defaults to `vertical-align:
    baseline` like text, which sits it a couple pixels off-center inside a
    host page's own button styling (Bootstrap/Tailwind/Bulma center *text*
    via their own line-height/padding, not a replaced element's baseline).
    `zoomControlClassName` intentionally drops our own `align-items`/
    `justify-content` centering so it doesn't fight a framework's layout —
    `vertical-align: middle` is what keeps the icon itself centered
    regardless of whose CSS is doing the centering. `flex-shrink: 0` guards
    against a different failure mode: if a host framework's own button
    (Bulma's `.button`, for one) is itself `display: flex` with padding wide
    enough to leave less than 12px of content room, the icon — a flex item
    of that button — would otherwise shrink to fit, quietly distorting it
    into a non-square sliver instead of keeping its aspect ratio.

    Text-glyph icons (`+`, `−`, a Unicode home/square symbol, …) come from
    different font fallback chains, and browsers apply synthetic bold to
    each inconsistently — no single font reliably bolds all of them to the
    same visual stroke thickness across OSes. Vector paths sidestep that
    entirely: every icon renders at the exact same stroke weight regardless
    of the visitor's font/OS/browser (and all four share the same 4–20
    bounding box within the 24x24 viewBox, so they also match in apparent
    size) — this is how icon sets like Feather/Lucide/Material Symbols do it.
*/
export const ICON_ATTRS =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:12px;height:12px;vertical-align:middle;flex-shrink:0"';
const ZOOM_IN_ICON = `<svg ${ICON_ATTRS}><line x1="12" y1="4" x2="12" y2="20"/><line x1="4" y1="12" x2="20" y2="12"/></svg>`;
const ZOOM_OUT_ICON = `<svg ${ICON_ATTRS}><line x1="4" y1="12" x2="20" y2="12"/></svg>`;
// A simple house outline — the conventional "reset to home view" icon.
const ZOOM_RESET_ICON = `<svg ${ICON_ATTRS}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
// A dashed square — a "marquee select" icon, reading as "drag a box".
const ZOOM_BRUSH_ICON = `<svg ${ICON_ATTRS} stroke-dasharray="4 3"><rect x="4" y="4" width="16" height="16" rx="1"/></svg>`;
// A dashed box with an arrow pointer at its corner: "pick the marks in a box".
const SELECT_BOX_ICON = `<svg ${ICON_ATTRS}><path stroke-dasharray="3 3" d="M15 4H4v11"/><path d="M11 11l2.5 9 1.8-3.7 3.7-1.8z"/></svg>`;
// A dashed loop with a tail: the conventional lasso.
const SELECT_LASSO_ICON = `<svg ${ICON_ATTRS}><ellipse stroke-dasharray="3 3" cx="12" cy="9.5" rx="8" ry="5.5"/><path d="M7 14c-1.5 1.5-1 4 1.5 5.5"/></svg>`;

/**
    A custom zoom-control icon: either raw markup (a string — inserted as the
    button's content in place of the built-in `<svg>`, no wrapper) or a mount
    function, the escape hatch for a live component (a React/Vue/Svelte tree,
    a canvas sprite, anything imperative). The function receives the actual
    `<span>` reserved for the icon — sized to match the built-ins, 12x12px —
    once per fresh button element (see `mountCustomIcons` below), and may
    return a cleanup function, called right before that element is discarded
    (the panel's html regenerates wholesale on a brush toggle, a `.locale(...)`
    change, or a `zoomControlClassName` change — see `zoomControlsHtml`'s own
    doc — so a mounted icon is torn down and remounted on those, not just once
    per chart). Omit the return value for icons with nothing to clean up.

    @example
      // Raw markup — a single emoji.
      viz.zoomControlIcons({zoomIn: "➕"})

      // A React tree, mounted imperatively into the reserved slot.
      viz.zoomControlIcons({
        zoomIn: el => {
          const root = createRoot(el);
          root.render(<PlusIcon />);
          return () => root.unmount();
        },
      })
*/
export type ZoomControlIconRenderer = (el: HTMLElement) => void | (() => void);
export type ZoomControlIconValue = string | ZoomControlIconRenderer;
export type ZoomControlIconKey =
  | "zoomIn"
  | "zoomOut"
  | "zoomReset"
  | "zoomBrush"
  | "selectBox"
  | "selectLasso";
export type ZoomControlIcons = Partial<
  Record<ZoomControlIconKey, ZoomControlIconValue>
>;

/**
    Markup for a mount-function icon: an empty `<span>` sized like the built-in
    `<svg>`s (so panel measurement — `zoomControlsBox` — stays correct whether
    or not the mount function has run yet; it never invokes the function
    itself, only ever renders this placeholder) and tagged with its icon key
    so `mountCustomIcons` can find it inside the button.
*/
const iconSlot = (key: ZoomControlIconKey): string =>
  `<span class="zoom-control-icon" data-icon="${key}" style="display:inline-block;width:12px;height:12px;vertical-align:middle;flex-shrink:0"></span>`;

/** Resolves one button's glyph markup: a custom override, or the built-in icon. */
function iconFor(viz: Viz, key: ZoomControlIconKey, builtin: string): string {
  const icon = (viz.schema.zoomControlIcons as ZoomControlIcons | undefined)?.[
    key
  ];
  if (typeof icon === "string") return icon;
  if (typeof icon === "function") return iconSlot(key);
  return builtin;
}

/** Which button class carries which icon key — shared with `mountCustomIcons`. */
const ICON_BUTTON_CLASS: Record<ZoomControlIconKey, string> = {
  zoomIn: "zoom-in",
  zoomOut: "zoom-out",
  zoomReset: "zoom-reset",
  zoomBrush: "zoom-brush",
  selectBox: "select-box",
  selectLasso: "select-lasso",
};

/** How far the zoom buttons sit in from the chart's top and right edges. */
export const ZOOM_PANEL_PADDING = 4;

/** How many of `zoomButtonSpecs` are buttons in the panel (zoom in, zoom out, reset); the tools after them sit in the menu. */
export const ZOOM_PANEL_BUTTONS = 3;

/**
    The panel's own layout: a right-aligned flex row. Spacing lives here, not
    on the buttons — per-button `margin` doesn't collapse between flex
    siblings, so two adjacent 4px margins would add up to an 8px gap. A
    container `gap` gives exactly one 4px gap between each pair, and
    `padding` (with `box-sizing: border-box`) one 4px inset from the chart's
    top/right edge. This isn't part of the auto-disable `zoomControlClassName`
    triggers, so a host page never has to re-add its own spacing utility.
    The panel spans the chart's width, so it lets the pointer through to
    whatever it covers (a color scale's axis, a title) and only its buttons
    (see `zoomControlsHtml`) take it.
*/
export const ZOOM_PANEL_STYLE: Record<string, string> = {
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: "4px",
  boxSizing: "border-box",
  paddingTop: `${ZOOM_PANEL_PADDING}px`,
  paddingRight: `${ZOOM_PANEL_PADDING}px`,
  pointerEvents: "none",
};

/** The width the top-left controls take (see `reserveZoomControlsLeft`). */
let leftReserve: (viz: Viz) => number = () => 0;

/**
    Registers how wide the chart's top-left controls are, which the zoom
    buttons keep clear of on a narrow chart by moving the ones that don't
    fit into the "More Controls" menu. `topLeftControls.ts` registers it: it
    can't be imported here, since the top-left controls' own modules import
    this one.
    @param fn The top-left controls' width for a chart, padding included.
*/
export function reserveZoomControlsLeft(fn: (viz: Viz) => number): void {
  leftReserve = fn;
}

/** One button of an overview chart's range selector. */
export interface ZoomRangeItem {
  /** Its index in `rangeSelector`. */
  index: number;
  /** Its text ("6M"). */
  label: string;
  /** What it does, spelled out for screen readers ("Last 6 months"). */
  ariaLabel: string;
}

/** An overview chart's range selector, as the zoom panel reads and drives it. */
export interface ZoomRange {
  /** The buttons the chart shows, or null when it shows none. */
  items: (viz: Viz) => ZoomRangeItem[] | null;
  /** The index of the button whose window the chart shows, or -1. */
  active: (viz: Viz) => number;
  /** Moves the chart's window to a button's. */
  select: (viz: Viz, index: number) => void;
}

let zoomRangeSource: ZoomRange = {
  items: () => null,
  active: () => -1,
  select: () => undefined,
};

/**
    Registers the range selector the zoom panel shows on an overview chart.
    The pipeline registers it (see `runVizPipeline.ts`): `rangeSelector.ts`
    can't be imported here, since it imports the zoom feature, which imports
    this.
    @param range The range selector.
*/
export function registerZoomRange(range: ZoomRange): void {
  zoomRangeSource = range;
}

/** The range selector the zoom panel shows (see `registerZoomRange`). */
export function zoomRange(): ZoomRange {
  return zoomRangeSource;
}

/** The range buttons a chart's zoom panel shows: an overview's, else none. */
export function zoomRangeItems(viz: Viz): ZoomRangeItem[] {
  return zoomRangeSource.items(viz) ?? [];
}

/**
    How many zoom buttons (zoom in, zoom out, reset) a chart's panel can
    show, room permitting: all three while it shows its zoom controls (see
    `showsZoomControls`; an overview's range buttons and the `controls`
    placed at the top-right sit to their left), else none.
*/
export function panelZoomButtons(viz: Viz): number {
  return showsZoomControls(viz) ? ZOOM_PANEL_BUTTONS : 0;
}

/** One zoom-control button: its icon key, class, label, icon, and pressed state (for a toggle). */
export interface ZoomButtonSpec {
  key: ZoomControlIconKey;
  cls: string;
  label: string;
  icon: string;
  pressed?: boolean;
}

/** The six controls, in their order: zoom in, zoom out, reset, then the brush, box select, and lasso select tools. */
export function zoomButtonSpecs(viz: Viz): ZoomButtonSpec[] {
  const spec = (
    key: ZoomControlIconKey,
    label: string,
    builtin: string,
    pressed?: boolean,
  ): ZoomButtonSpec => ({
    key,
    cls: ICON_BUTTON_CLASS[key],
    label,
    icon: iconFor(viz, key, builtin),
    ...(pressed === undefined ? {} : {pressed}),
  });
  return [
    spec("zoomIn", "Zoom In", ZOOM_IN_ICON),
    spec("zoomOut", "Zoom Out", ZOOM_OUT_ICON),
    spec("zoomReset", "Reset Zoom", ZOOM_RESET_ICON),
    spec("zoomBrush", "Brush Zoom", ZOOM_BRUSH_ICON, isBrushing(viz)),
    spec("selectBox", "Box Select", SELECT_BOX_ICON, viz._selectTool === "box"),
    spec(
      "selectLasso",
      "Lasso Select",
      SELECT_LASSO_ICON,
      viz._selectTool === "lasso",
    ),
  ];
}

/** The `zoomControlClassName` a chart layers onto its buttons, with a leading space. */
function extraClass(viz: Viz): string {
  return viz.schema.zoomControlClassName
    ? ` ${viz.schema.zoomControlClassName}`
    : "";
}

/** One button's markup (see `zoomControlsHtml`). */
export function buttonHtml(viz: Viz, spec: ZoomButtonSpec): string {
  const {cls, label, icon, pressed} = spec;
  return `<button type="button" style="pointer-events:auto" class="zoom-control ${cls}${pressed ? " active" : ""}${extraClass(viz)}" aria-label="${viz.schema.translate(label)}"${pressed === undefined ? "" : ` aria-pressed="${pressed}"`}>${icon}</button>`;
}

/** The "More Controls" button's icon: three dots in a row. */
export const ZOOM_MORE_ICON = `<svg ${ICON_ATTRS}><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>`;

/** The label of the button that opens the menu of the panel's other controls. */
export const ZOOM_MORE_LABEL = "More Controls";

/**
    The "More Controls" button: it shows the icon of `active` (a tool in
    the menu that is on), and otherwise three dots.
    @param viz The chart.
    @param active The tool that is on, if any.
*/
export function moreButtonHtml(viz: Viz, active?: ZoomButtonSpec): string {
  const label = escapeHtml(viz.schema.translate(ZOOM_MORE_LABEL));
  return `<button type="button" style="pointer-events:auto" class="zoom-control zoom-more${active ? " active" : ""}${extraClass(viz)}" aria-label="${label}" title="${label}" aria-haspopup="menu" aria-expanded="false" aria-controls="${viz._uuid}-zoom-menu">${active ? active.icon : ZOOM_MORE_ICON}</button>`;
}

/**
    Mounts each configured custom icon function into its button's reserved
    slot — called once per fresh button element (from the same `onUpdate`
    guard in `zoomControls.ts` that binds hover/style exactly once), so a
    remount only happens when the whole panel's html actually regenerates
    (see `ZoomControlIconRenderer`'s doc for when that is). Runs any PREVIOUS
    mount's cleanup for that icon key first — the prior button element (if
    any) is about to be discarded regardless of whether its content was
    custom-mounted, so this is the one place that teardown can happen.
*/
export function mountCustomIcons(viz: Viz, btn: HTMLElement): void {
  const icons = viz.schema.zoomControlIcons as ZoomControlIcons | undefined;
  if (!icons) return;
  const key = (Object.keys(ICON_BUTTON_CLASS) as ZoomControlIconKey[]).find(k =>
    btn.classList.contains(ICON_BUTTON_CLASS[k]),
  );
  const icon = key && icons[key];
  if (!key || typeof icon !== "function") return;
  const slot = btn.querySelector<HTMLElement>(".zoom-control-icon");
  if (!slot) return;
  const cleanups = (viz._zoomIconCleanup ||= {});
  cleanups[key]?.();
  cleanups[key] = icon(slot) || undefined;
}

/** The HTML element a chart's overlays (the zoom controls) mount in. */
export function overlayHost(viz: Viz): HTMLElement | null {
  let host =
    viz._select && viz._select.node() ? viz._select.node().parentNode : null;
  while (host && !(host instanceof HTMLElement)) host = host.parentNode;
  return host instanceof HTMLElement ? host : null;
}

/**
    Reflects the brush mode onto the Brush Zoom tool (its `.active` class,
    `aria-checked`, and checked style) and the "More Controls" button when
    the mode changes without a click on the tool itself — e.g. leaving brush
    mode after a selection.
*/
export function syncBrushButton(viz: Viz): void {
  syncToggle(viz, "zoom-brush", isBrushing(viz));
  syncMoreButton(viz);
}

/** Reflects the select tool onto the Box Select and Lasso Select tools, as `syncBrushButton` does for brush mode. */
export function syncSelectButtons(viz: Viz): void {
  syncToggle(viz, "select-box", viz._selectTool === "box");
  syncToggle(viz, "select-lasso", viz._selectTool === "lasso");
  syncMoreButton(viz);
}

/**
    Shows the icon of a tool in the "More Controls" menu that is on (brush,
    box, or lasso) on that menu's button (pressed), or three dots. A checked
    range folded into the menu, or a control's chosen option, leaves the
    dots.
*/
export function syncMoreButton(viz: Viz): void {
  const host = overlayHost(viz);
  const btn = host?.querySelector<HTMLElement>(
    ".d3plus-zoom-control .zoom-more",
  );
  if (!host || !btn) return;
  const active = host.querySelector<HTMLElement>(
    ".d3plus-zoom-menu .zoom-menu-item.active:not(.zoom-menu-range):not(.d3plus-control-option)",
  );
  btn.innerHTML = active
    ? [...active.childNodes]
        .filter(
          n =>
            !(n instanceof Element && n.classList.contains("zoom-menu-label")),
        )
        .map(n => (n instanceof Element ? n.outerHTML : n.textContent))
        .join("")
    : ZOOM_MORE_ICON;
  btn.classList.toggle("active", Boolean(active));
  paintZoomButton(viz, btn, btn.matches(":hover"));
}

/** Sets a toggle's `.active` class and `aria-pressed` (or a menu item's `aria-checked`), and its style. */
function syncToggle(viz: Viz, cls: string, pressed: boolean): void {
  overlayHost(viz)
    ?.querySelectorAll<HTMLElement>(`.d3plus-zoom-control .${cls}`)
    .forEach(el => {
      el.classList.toggle("active", pressed);
      if (el.classList.contains("zoom-menu-item")) {
        el.setAttribute("aria-checked", String(pressed));
        paintZoomMenuItem(el, el === el.ownerDocument.activeElement);
        return;
      }
      el.setAttribute("aria-pressed", String(pressed));
      paintZoomButton(viz, el, el.matches(":hover"));
    });
}

/** Whether a chart shows the zoom controls (the zoom buttons, and the tools in the menu): it zooms, `zoomControls` isn't false, and it has data to show (see `showsNoData`). */
export function showsZoomControls(viz: Viz): boolean {
  return (
    Boolean(viz.schema.zoom) &&
    viz.schema.zoomControls !== false &&
    !viz._ssr &&
    !showsNoData(viz)
  );
}

/**
    Whether a chart shows the zoom panel: its zoom controls (see
    `showsZoomControls`), or, with `zoomControls: false`, an overview's
    range buttons on their own, or `controls` placed in the "More Controls"
    menu or at the top-right, which show whether or not the chart zooms or
    has data left to show (a control's filter may be what left it none).
*/
export function showsZoomPanel(viz: Viz): boolean {
  if (showsZoomControls(viz)) return true;
  if (
    placedControls(viz, "menu").length ||
    placedControls(viz, "top-right").length
  )
    return true;
  return (
    Boolean(viz.schema.zoom) &&
    !viz._ssr &&
    !showsNoData(viz) &&
    zoomRangeItems(viz).length > 0
  );
}

/**
    The zoom panel's measured size (padding included); how many of its zoom
    buttons, of an overview's range buttons, and of the `controls` placed at
    the top-right show (the rest sit in the "More Controls" menu); and the
    width of the panel's range row and buttons as they show when every
    button fits, which the minimap matches.
*/
export interface ZoomControlsBox {
  width: number;
  height: number;
  visible: number;
  ranges: number;
  controls: number;
  zoomWidth: number;
}

/**
    A measured panel: the widths of the `controls` placed at the top-right
    (`controls`), an overview's range buttons' widths (`ranges`, 2px
    apart by default, see `rangeGap`), its zoom buttons' widths, the "More
    Controls" button's, whether that button shows with nothing folded into
    it (`menu`, true by default: it holds the tools), and its spacing.
*/
export interface ZoomPanelMetrics {
  controls?: number[];
  ranges?: number[];
  rangeGap?: number;
  widths: number[];
  more: number;
  menu?: boolean;
  gap: number;
  padLeft: number;
  padRight: number;
  height: number;
}

/**
    Lays the panel out in `available` pixels: the top-right controls, the
    range row (if any), every zoom button, and the "More Controls" button
    when they all fit. Else the zoom buttons fold into the menu first, from
    the end; once they all have, the controls fold, from the last; then the
    range buttons that still don't fit fold too, from the end of the row
    ("All" first), so the row keeps its leading buttons in order. The menu
    button shows whenever anything is folded into it. When even the menu
    button alone doesn't fit, the panel keeps it and runs past `available`.
    Returns the panel's size and how many zoom buttons, range buttons, and
    controls show.
    @param m The measured panel (see `ZoomPanelMetrics`).
    @param available The room from the chart's right edge to the top-left controls.
*/
export function fitZoomPanel(
  m: ZoomPanelMetrics,
  available: number,
): ZoomControlsBox {
  const ranges = m.ranges ?? [];
  const controls = m.controls ?? [];
  const rangeGap = m.rangeGap ?? 2;
  const all = m.widths.length;
  const sum = (list: number[]): number => list.reduce((t, w) => t + w, 0);
  const width = (k: number, r: number, c: number): number => {
    const row = r ? sum(ranges.slice(0, r)) + (r - 1) * rangeGap : 0;
    const menu =
      m.menu !== false || k < all || r < ranges.length || c < controls.length;
    const items = c + (r ? 1 : 0) + k + (menu ? 1 : 0);
    return (
      m.padLeft +
      sum(controls.slice(0, c)) +
      row +
      sum(m.widths.slice(0, k)) +
      (menu ? m.more : 0) +
      Math.max(0, items - 1) * m.gap +
      m.padRight
    );
  };
  const zoomWidth = Math.ceil(
    width(all, ranges.length, controls.length) -
      m.padLeft -
      sum(controls) -
      controls.length * m.gap,
  );
  let visible = all,
    shown = ranges.length,
    placed = controls.length;
  while (visible > 0 && width(visible, shown, placed) > available) visible--;
  if (!visible)
    while (placed > 0 && width(0, shown, placed) > available) placed--;
  if (!visible && !placed)
    while (shown > 0 && width(0, shown, 0) > available) shown--;
  return {
    width: Math.ceil(width(visible, shown, placed)),
    height: Math.ceil(m.height),
    visible,
    ranges: shown,
    controls: placed,
    zoomWidth,
  };
}

/**
    The panel's contents: the `controls` placed at the top-right, an
    overview's range buttons, the zoom buttons it can show, and whether the
    "More Controls" button shows with nothing folded into it (it holds the
    tools, and the controls placed in the menu).
*/
function panelContents(viz: Viz): {
  controls: number[];
  range: ZoomRangeItem[];
  buttons: number;
  menu: boolean;
} {
  return {
    controls: placedControls(viz, "top-right"),
    range: zoomRangeItems(viz),
    buttons: panelZoomButtons(viz),
    menu: showsZoomControls(viz) || placedControls(viz, "menu").length > 0,
  };
}

/** The markup of the `controls` placed at the top-right, in the panel. */
export function panelControlsHtml(viz: Viz, indices: number[]): string {
  const controls = chartControls(viz);
  return indices.map(i => controlPanelHtml(viz, controls[i], i)).join("");
}

/** The panel's metrics before it has been measured (the default 20px buttons, 4px apart). */
function estimatedMetrics(viz: Viz): ZoomPanelMetrics {
  const {controls, range, buttons, menu} = panelContents(viz);
  const all = chartControls(viz);
  return {
    controls: controls.map(i => estimatedControlWidth(all[i])),
    ranges: range.map(item => estimatedRangeRowWidth([item])),
    rangeGap: RANGE_BUTTON_GAP,
    widths: Array(buttons).fill(20),
    more: 20,
    menu,
    gap: 4,
    padLeft: 0,
    padRight: ZOOM_PANEL_PADDING,
    height: 20 + ZOOM_PANEL_PADDING,
  };
}

/**
    The zoom panel's size (padding included) as it will render in the
    chart's page, so top-positioned content can leave room for it, and how
    many zoom and range buttons fit beside the top-left controls (see
    `fitZoomPanel`). Measured by mounting a hidden copy of the panel's range
    row, zoom buttons, and "More Controls" button beside the chart — the
    buttons' size depends on the host page's CSS (a `zoomControlClassName`,
    a global `button` reset) — and cached until the markup, styling, or room
    changes. Returns null when the chart shows no panel (see
    `showsZoomPanel`).
*/
export function zoomControlsBox(viz: Viz): ZoomControlsBox | null {
  if (!showsZoomPanel(viz)) return null;
  const {controls, range, buttons, menu} = panelContents(viz);
  const html =
    panelControlsHtml(viz, controls) +
    (range.length ? rangeRowHtml(viz, range) : "") +
    zoomButtonSpecs(viz)
      .slice(0, buttons)
      .map(spec => buttonHtml(viz, spec))
      .join("") +
    moreButtonHtml(viz);
  const {base} = buttonStyles(viz);
  const reserve = leftReserve(viz);
  const width = chartWidth(viz);
  const available = width
    ? width - (reserve ? reserve + ZOOM_PANEL_PADDING : 0)
    : Infinity;
  const signature = `${html}|${menu}|${JSON.stringify(base)}|${reserve}|${width}`;
  const cached = viz._zoomControlsBox;
  if (cached && cached.signature === signature) return cached;

  let box = fitZoomPanel(estimatedMetrics(viz), available);
  const host = overlayHost(viz);
  if (host) {
    const probe = document.createElement("div");
    probe.className = "d3plus-zoom-control";
    for (const key in ZOOM_PANEL_STYLE)
      probe.style.setProperty(kebab(key), ZOOM_PANEL_STYLE[key]);
    // Shrink-wrapped and invisible, so it measures without affecting layout.
    probe.style.setProperty("display", "inline-flex");
    probe.style.setProperty("position", "absolute");
    probe.style.setProperty("visibility", "hidden");
    probe.style.setProperty("pointer-events", "none");
    probe.innerHTML = html;
    const zoomEls = [
      ...probe.querySelectorAll<HTMLElement>(".zoom-control:not(.zoom-more)"),
    ];
    const moreEl = probe.querySelector<HTMLElement>(".zoom-more");
    const rowEl = probe.querySelector<HTMLElement>(".d3plus-range-selector");
    const rangeEls = [
      ...probe.querySelectorAll<HTMLElement>(".d3plus-range-button"),
    ];
    [...zoomEls, ...(moreEl ? [moreEl] : [])].forEach(btn =>
      paintZoomButton(viz, btn),
    );
    rangeEls.forEach(btn => paintRangeButton(viz, btn));
    const controlEls = [
      ...probe.querySelectorAll<HTMLElement>(":scope > .d3plus-control"),
    ];
    probe
      .querySelectorAll<HTMLElement>(".d3plus-control-option")
      .forEach(btn => paintRangeButton(viz, btn));
    host.appendChild(probe);
    const rect = probe.getBoundingClientRect();
    const parts = [...controlEls, rowEl, ...zoomEls, moreEl]
      .filter((el): el is HTMLElement => Boolean(el))
      .map(el => el.getBoundingClientRect());
    const zoomRects = zoomEls.map(el => el.getBoundingClientRect());
    const rangeRects = rangeEls.map(el => el.getBoundingClientRect());
    const moreRect = moreEl?.getBoundingClientRect();
    const controlRects = controlEls.map(el => el.getBoundingClientRect());
    host.removeChild(probe);
    if (parts.length && rect.width && rect.height) {
      const first = parts[0];
      const last = parts[parts.length - 1];
      box = fitZoomPanel(
        {
          controls: controlRects.map(r => r.width),
          ranges: rangeRects.map(r => r.width),
          rangeGap:
            rangeRects.length > 1
              ? rangeRects[1].left - rangeRects[0].right
              : RANGE_BUTTON_GAP,
          widths: zoomRects.map(r => r.width),
          more: moreRect?.width ?? 0,
          menu,
          gap: parts.length > 1 ? parts[1].left - parts[0].right : 0,
          padLeft: first.left - rect.left,
          padRight: rect.right - last.right,
          height: rect.height,
        },
        available,
      );
    }
  }
  viz._zoomControlsBox = {...box, signature};
  return viz._zoomControlsBox;
}

/**
    The box the minimap hangs beneath: as wide as the zoom panel's zoom
    buttons and "More Controls" button (it sits flush with the panel's right
    edge) and as tall as the panel, or, with the zoom controls hidden
    (`zoomControls: false`), a strip as wide as the default buttons down to
    the chart area's top, so the minimap overlays the chart area rather than
    the title and other top content that take the buttons' room. Null when
    the chart doesn't zoom.
*/
export function minimapAnchor(
  viz: Viz,
): {width: number; height: number} | null {
  const box = showsZoomControls(viz) ? zoomControlsBox(viz) : null;
  if (box) return {width: box.zoomWidth, height: box.height};
  return viz.schema.zoom && !viz._ssr
    ? {
        width: 4 * 20 + 3 * 4 + ZOOM_PANEL_PADDING,
        height: viz._margin?.top ?? 0,
      }
    : null;
}

/**
    How far down the chart content must start to clear the zoom buttons
    with the same gap below them as above: the panel's height (its top
    padding included) plus that padding again. Zero when the chart shows no
    controls.
*/
export function zoomControlsReach(viz: Viz): number {
  const box = zoomControlsBox(viz);
  return box && box.height ? box.height + ZOOM_PANEL_PADDING : 0;
}
