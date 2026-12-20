/**
    The tile/data credit, an HTML element in a strip of its own directly under
    the chart area, right-aligned to the plot area on a chart with axes, and
    to the chart area otherwise. It sits
    outside the SVG plane (so its links stay clickable), so rather than encode
    it into the scene graph these features create it imperatively from inside
    `layout()` and emit no panel.

    Two features share the element. `attributionFeature` runs in `vizDraw`'s
    margin-claiming pass, as the bottom claim nearest the chart area (above
    the timeline, a bottom legend or colorScale, and the bottom-right corner
    panel): it builds the element, measures the strip, and claims it.
    `attributionPlacementFeature` runs after the draw, once the left and right
    margins and a Plot's axes are final: it right-aligns the credit (to where
    the x axis ends on a chart with axes) and decides whether it collapses.

    A credit that would take up more than half the chart's width collapses to
    an ⓘ badge that expands upward over the chart on hover, focus, or click
    (the compact attribution modern web maps use), so a long required credit
    (Esri's basemap credit, for one) doesn't lay a banner across a small map.
    The strip is as tall as the taller of the credit's single line and the
    badge, so collapsing never moves the chart.

    The badge is an inline SVG by default; `attributionIcon` overrides it with
    raw HTML or a mount function (a live component escape hatch — see its doc
    and `zoomControlsMarkup.ts`'s matching `zoomControlIcons`, which this
    mirrors).

    @module
*/

import {select} from "d3-selection";

import {stylize} from "@d3plus/dom";
import type {D3Selection} from "@d3plus/dom";

import type {FeatureModule} from "./features.js";
import {chartBounds} from "./chartGeometry.js";
import {attributionStyleDefault} from "../viz/vizDefaults.js";
import {chartWidth} from "../viz/letterbox.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {themeLight, themed, themeStyle} from "../../utils/theme.js";

/** An "i" in a circle, drawn like the zoom-control icons (see `zoomControlsMarkup.ts`). */
const INFO_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:12px;height:12px;display:block"><circle cx="12" cy="12" r="10"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="12" y1="7" x2="12" y2="7.01"/></svg>';

/** Markup for a mount-function icon — see `zoomControlsMarkup.ts`'s `iconSlot`. */
const CUSTOM_ICON_SLOT =
  '<span class="d3plus-attribution-icon" style="display:inline-block;width:12px;height:12px;vertical-align:middle;flex-shrink:0"></span>';

/** The credit wider than this share of the chart area collapses to a badge. */
const COMPACT_SHARE = 0.5;

/** The space between the chart area and the credit beneath it. */
export const ATTRIBUTION_GAP = 4;

/** The widest an expanded compact credit wraps to. */
const EXPANDED_MAX_WIDTH = 280;

/** The padding of an expanded compact credit, when `attributionStyle` sets none. */
const EXPANDED_PADDING = "4px 6px";

/** The toggle button's glyph markup: a custom override, or the built-in "i". */
function toggleIcon(viz: VizInstance): string {
  const icon = viz.schema.attributionIcon;
  if (typeof icon === "string") return icon;
  if (typeof icon === "function") return CUSTOM_ICON_SLOT;
  return INFO_ICON;
}

/**
    Mounts a custom `attributionIcon` mount function into the toggle's
    reserved slot, running any previous mount's cleanup first. Called only
    when the credit's html was JUST rewritten (see the `__d3plusHTML` diff in
    `attributionNode`), i.e. once per fresh slot element, not on every draw.
*/
function mountCustomAttributionIcon(viz: VizInstance, node: HTMLElement): void {
  const icon = viz.schema.attributionIcon;
  if (typeof icon !== "function") return;
  const slot = node.querySelector<HTMLElement>(".d3plus-attribution-icon");
  if (!slot) return;
  viz._attributionIconCleanup?.();
  viz._attributionIconCleanup = icon(slot) || undefined;
}

/** The element the chart's HTML chrome mounts in, or null before the chart has one. */
function chromeHost(viz: VizInstance): Element | null {
  const node = viz._select?.node?.() as Element | null | undefined;
  return (node?.parentNode as Element | null | undefined) ?? null;
}

/** The chart's credit element, or null when it shows none. */
export function attributionElement(viz: VizInstance): HTMLElement | null {
  return (
    chromeHost(viz)?.querySelector<HTMLElement>("div.d3plus-attribution") ??
    null
  );
}

/**
    The credit's style: `attributionStyle`, with a theme's text color in
    place of the default color.
*/
export function attributionStyle(viz: VizInstance): Record<string, unknown> {
  return themeStyle(
    viz.schema.attributionStyle as Record<string, unknown>,
    attributionStyleDefault,
    {color: themed(viz._theme, t => t.text, undefined)},
  );
}

/** The credit's text and toggle elements. */
function parts(node: HTMLElement): {text: HTMLElement; toggle: HTMLElement} {
  return {
    text: node.querySelector<HTMLElement>(".d3plus-attribution-text")!,
    toggle: node.querySelector<HTMLElement>(".d3plus-attribution-toggle")!,
  };
}

/**
    Builds (or removes) the credit element and brings its style and markup up
    to date. Returns the element, or null when the chart shows no credit.
*/
function attributionNode(viz: VizInstance): HTMLElement | null {
  const host = chromeHost(viz);
  if (!host) return null;
  let attr: D3Selection = select(host)
    .selectAll("div.d3plus-attribution")
    .data(viz.schema.attribution ? [0] : []) as unknown as D3Selection;

  const attrEnter = attr
    .enter()
    .append("div")
    .attr("class", "d3plus-attribution");

  attr.exit().remove();

  attr = attr
    .merge(attrEnter as never)
    .style("position", "absolute")
    .call(stylize as never, attributionStyle(viz));

  // Rewrite the markup — and remount a custom icon — only when it actually
  // changed (the credit text, locale, or icon override), the same
  // `__d3plusHTML`-diff idiom `@d3plus/render`'s overlay host uses, so a
  // mounted `attributionIcon` (a React root, say) survives ordinary redraws.
  const html =
    `<span class="d3plus-attribution-text">${viz.schema.attribution}</span>` +
    `<button type="button" class="d3plus-attribution-toggle" aria-label="${viz.schema.translate("Attribution")}" aria-expanded="true">${toggleIcon(viz)}</button>`;
  const node = attr.node() as (HTMLElement & {__d3plusHTML?: string}) | null;
  if (node && node.__d3plusHTML !== html) {
    node.innerHTML = html;
    node.__d3plusHTML = html;
    node.querySelectorAll<HTMLElement>("a").forEach(a => {
      a.style.color = "inherit";
      a.style.textDecoration = "none";
    });
    const toggleEl = parts(node).toggle;
    toggleEl.style.border = "0";
    toggleEl.style.background = "transparent";
    toggleEl.style.color = "inherit";
    toggleEl.style.margin = "0";
    toggleEl.style.padding = "0";
    toggleEl.style.flexShrink = "0";
    mountCustomAttributionIcon(viz, node);
  }
  return node;
}

/**
    Shows the credit on one line (`"line"`), as the collapsed badge
    (`"badge"`), or as the badge's expanded credit (`"open"`), which floats
    over the chart: it takes the theme's background, a thin border, and some
    padding, unless `attributionStyle` sets a background (or padding) of
    its own.
*/
function setState(
  viz: VizInstance,
  node: HTMLElement,
  state: "line" | "badge" | "open",
): void {
  const {text, toggle} = parts(node);
  const style = attributionStyle(viz);
  const open = state === "open";
  text.style.display = state === "badge" ? "none" : "";
  text.style.whiteSpace = open ? "" : "nowrap";
  toggle.style.display = state === "line" ? "none" : "";
  toggle.setAttribute("aria-expanded", String(state !== "badge"));
  const own = (key: string): string =>
    style[key] === undefined ? "" : String(style[key]);
  // The expanded credit's backing, unless `attributionStyle` sets its own.
  const backed = open && !own("background");
  const theme = viz._theme ?? themeLight;
  node.style.background = backed ? theme.background : own("background");
  node.style.border = backed
    ? `1px solid ${theme.overlay.border}`
    : own("border");
  node.style.borderRadius = backed ? "3px" : own("border-radius");
  node.style.padding =
    open && !own("padding") ? EXPANDED_PADDING : own("padding");
}

/**
    The strip the credit needs: the taller of its single line and its badge,
    plus the gap above it. Zero when there's no layout engine to measure it
    with (a server render), so nothing is reserved for a credit that won't
    show.
*/
function stripHeight(viz: VizInstance, node: HTMLElement): number {
  setState(viz, node, "line");
  const line = node.getBoundingClientRect().height;
  setState(viz, node, "badge");
  const badge = node.getBoundingClientRect().height;
  const height = Math.ceil(Math.max(line, badge));
  return height ? height + ATTRIBUTION_GAP : 0;
}

/**
    Claims the credit's strip at the bottom of the margin laid out so far,
    so it sits directly under the chart area (see the module docs).
*/
export const attributionFeature: FeatureModule = {
  name: "attribution",
  configFields: ["attribution", "attributionIcon", "attributionStyle"],
  layout: ({viz, layoutMargin}) => {
    const node = attributionNode(viz);
    if (!node) return {panel: null, margin: {}};
    node.style.bottom = `${layoutMargin.bottom}px`;
    node.style.maxWidth = "";
    return {panel: null, margin: {bottom: stripHeight(viz, node)}};
  },
};

/**
    Where the credit's right edge sits, in chart pixels: the right edge of a
    chart's plot area (where its x axis ends), or of the rightmost panel's
    in a small-multiples grid, and the chart area's for a chart without
    axes.
*/
export function attributionRight(viz: VizInstance): number {
  const panels = viz._facetPanels;
  if (panels?.length) {
    const rights = panels.flatMap(p =>
      p.plotArea ? [p.area.x + p.plotArea.x + p.plotArea.width] : [],
    );
    if (rights.length) return Math.max(...rights);
  } else if (viz._plotArea) {
    const area = viz._plotArea;
    return viz._margin.left + area.x + area.width;
  }
  return chartWidth(viz) - viz._margin.right;
}

/**
    Right-aligns the credit (see `attributionRight`), and collapses it to a
    badge when it's wider than half the chart.
*/
export const attributionPlacementFeature: FeatureModule = {
  name: "attributionPlacement",
  layout: ({viz}) => {
    const node = attributionElement(viz);
    if (!node) return {panel: null, margin: {}};
    const {width} = chartBounds(viz);
    node.style.right = `${chartWidth(viz) - attributionRight(viz)}px`;

    setState(viz, node, "line");
    const {text, toggle} = parts(node);
    const compact = text.getBoundingClientRect().width > width * COMPACT_SHARE;

    if (!compact) {
      select(node).on(".compact", null);
      select(toggle).on(".compact", null);
      node.style.maxWidth = "";
      return {panel: null, margin: {}};
    }

    node.style.maxWidth = `${Math.min(EXPANDED_MAX_WIDTH, width)}px`;
    // Hover or focus previews the credit; a click pins it open (or closed).
    const show = (open: boolean) =>
      setState(viz, node, open ? "open" : "badge");
    const settle = () =>
      show(
        Boolean(
          viz._attributionPinned || node.matches(":hover, :focus-within"),
        ),
      );
    select(node)
      .on("mouseenter.compact focusin.compact", () => show(true))
      .on("mouseleave.compact focusout.compact", () =>
        window.setTimeout(settle, 0),
      );
    select(toggle).on("click.compact", () => {
      viz._attributionPinned = !viz._attributionPinned;
      show(viz._attributionPinned);
    });
    show(Boolean(viz._attributionPinned));
    return {panel: null, margin: {}};
  },
};
