/**
    The attribution credit in a saved image. On the page the credit is an
    HTML element in its own strip under the chart (see
    `attributionFeature.ts`), outside the `<svg>` or `<canvas>` the download
    button saves, so a saved file draws it again as plain SVG text in that
    strip: right-aligned the same way, in the credit's resting color and font
    size, with its markup stripped. A credit too wide for the strip (a
    collapsed badge's full text, say) is cut short with an ellipsis.

    @module
*/
import {textWidth} from "@d3plus/dom";

import {
  attributionElement,
  attributionRight,
} from "../features/attributionFeature.js";
import type {VizInstance} from "../viz/vizTypes.js";

const SVG_NS = "http://www.w3.org/2000/svg";

/** The credit as a saved image draws it, in chart pixels. */
export interface SavedCredit {
  text: string;
  /** The text's right edge. */
  x: number;
  /** The text's baseline. */
  y: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  color: string;
}

/** An HTML credit as plain text: tags dropped, entities decoded, whitespace collapsed. */
export function creditText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

/**
    `text` cut short with an ellipsis to fit `width` pixels in `style`, or
    as-is when it fits; empty when not even the ellipsis fits.
*/
export function fitCredit(
  text: string,
  width: number,
  style: Record<string, string | number>,
): string {
  if (textWidth(text, style) <= width) return text;
  let lo = 0,
    hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const cut = `${text.slice(0, mid).trimEnd()}…`;
    if (textWidth(cut, style) <= width) lo = mid;
    else hi = mid - 1;
  }
  return lo ? `${text.slice(0, lo).trimEnd()}…` : "";
}

/** A computed `line-height` in pixels: a length, a multiple of the font size, or `normal`. */
export function lineHeightPx(value: string, fontSize: number): number {
  const n = parseFloat(value);
  if (Number.isNaN(n)) return fontSize * 1.2;
  return value.trim().endsWith("px") ? n : n * fontSize;
}

/** The chart's credit as a saved image draws it, or null when it shows none. */
export function savedCredit(viz: VizInstance): SavedCredit | null {
  const node = attributionElement(viz);
  if (!node || !viz.schema.attribution) return null;
  const computed = getComputedStyle(node);
  const fontSize = parseFloat(computed.fontSize) || 10;
  const lineHeight = lineHeightPx(computed.lineHeight, fontSize);
  const fontFamily = computed.fontFamily;
  const fontWeight = computed.fontWeight || "400";
  const right = attributionRight(viz);
  const text = fitCredit(
    creditText(String(viz.schema.attribution)),
    right - viz._margin.left,
    {
      "font-size": fontSize,
      "font-family": fontFamily,
      "font-weight": fontWeight,
    },
  );
  if (!text) return null;
  // The credit's line box ends at the strip's bottom; its baseline sits a
  // descent (about a fifth of the font size) above the box's lower half-leading.
  const bottom = viz.schema.height - (parseFloat(node.style.bottom) || 0);
  const y = bottom - (lineHeight - fontSize) / 2 - fontSize * 0.2;
  return {
    text,
    x: right,
    y,
    fontSize,
    fontFamily,
    fontWeight,
    color: computed.color,
  };
}

/**
    Draws the chart's credit into a saved copy of its `<svg>`, inside the
    group holding the chart when the copy composes in more (a `legendTarget`
    legend), so it lines up with the chart.
*/
export function addSavedCredit(svg: SVGSVGElement, viz: VizInstance): void {
  const credit = savedCredit(viz);
  if (!credit) return;
  const text = svg.ownerDocument.createElementNS(SVG_NS, "text");
  text.setAttribute("class", "d3plus-attribution-save");
  text.setAttribute("x", String(credit.x));
  text.setAttribute("y", String(credit.y));
  text.setAttribute("text-anchor", "end");
  text.setAttribute("font-family", credit.fontFamily);
  text.setAttribute("font-size", `${credit.fontSize}px`);
  text.setAttribute("font-weight", credit.fontWeight);
  text.setAttribute("fill", credit.color);
  text.textContent = credit.text;
  const chart =
    svg.querySelector('[data-key="legend-target-export-chart"]') ?? svg;
  chart.appendChild(text);
}
