/**
    The attribution credit in a saved image. On the page the credit is an
    HTML element in its own strip under the chart (see
    `attributionFeature.ts`), outside the `<svg>` or `<canvas>` the download
    button saves, so a saved file draws it again in that strip: right-aligned
    the same way, in the credit's resting color and font size. A saved SVG
    keeps the credit's http(s) and mailto links; everything else, and the
    whole credit in a PNG or JPG, is plain text. A credit too wide for the
    strip (a collapsed badge's full text, say) is cut short with an ellipsis.

    @module
*/
import {textWidth} from "@d3plus/dom";

import {
  attributionElement,
  attributionRight,
} from "../features/attributionFeature.js";
import type {VizInstance} from "../viz/vizTypes.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const XML_NS = "http://www.w3.org/XML/1998/namespace";

/** A run of the credit's text, and the link it was on the page, if any. */
export interface CreditSegment {
  text: string;
  href?: string;
}

/** The credit as a saved image draws it, in chart pixels. */
export interface SavedCredit {
  text: string;
  /** `text` in runs, with the links a saved SVG keeps. */
  segments: CreditSegment[];
  /** The text's right edge. */
  x: number;
  /** The text's baseline. */
  y: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  color: string;
}

/** The schemes a saved link may use. */
const SAFE_HREF = /^(https?:|mailto:)/i;

/** An href that names its own scheme. */
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
    `href` when it is an http(s) or mailto link, else undefined. A relative
    href (`/about`, `//host/x`) is resolved against `base`, the page's URL,
    and kept when that makes it an http(s) link.
*/
export function safeHref(
  href: string | null | undefined,
  base?: string,
): string | undefined {
  const value = href?.trim();
  if (!value) return undefined;
  if (HAS_SCHEME.test(value)) return SAFE_HREF.test(value) ? value : undefined;
  if (!base) return undefined;
  try {
    const url = new URL(value, base);
    return /^https?:$/.test(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Elements whose content is never credit text. */
const SKIPPED = new Set(["script", "style", "template", "noscript"]);

/**
    An HTML credit as runs of text, each with the safe link it sat on (see
    `safeHref`, which resolves a relative link against `base`, the page's
    URL by default): tags dropped, entities decoded, whitespace collapsed,
    and neighboring runs on the same link merged.
*/
export function creditSegments(
  html: string,
  base: string | undefined = globalThis.document?.baseURI,
): CreditSegment[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const raw: CreditSegment[] = [];
  const walk = (node: Node, href: string | undefined): void => {
    node.childNodes.forEach(child => {
      if (child.nodeType === 3) raw.push({text: child.textContent || "", href});
      else if (child.nodeType === 1) {
        const el = child as Element;
        if (SKIPPED.has(el.localName)) return;
        if (el.localName === "br") raw.push({text: " ", href});
        else
          walk(
            el,
            el.localName === "a"
              ? safeHref(el.getAttribute("href"), base)
              : href,
          );
      }
    });
  };
  walk(doc.body, undefined);
  const out: CreditSegment[] = [];
  let space = true;
  for (const seg of raw) {
    let text = seg.text.replace(/\s+/g, " ");
    if (space) text = text.replace(/^ /, "");
    if (!text) continue;
    space = text.endsWith(" ");
    const last = out[out.length - 1];
    if (last && last.href === seg.href) last.text += text;
    else out.push(seg.href ? {text, href: seg.href} : {text});
  }
  const last = out[out.length - 1];
  if (last) {
    last.text = last.text.replace(/ $/, "");
    if (!last.text) out.pop();
  }
  return out;
}

/** An HTML credit as plain text: tags dropped, entities decoded, whitespace collapsed. */
export function creditText(html: string): string {
  return creditSegments(html)
    .map(s => s.text)
    .join("");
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

/**
    `segments` cut short like `fitCredit` cuts their text, the ellipsis a
    run of its own (outside any link).
*/
export function fitSegments(
  segments: CreditSegment[],
  width: number,
  style: Record<string, string | number>,
): CreditSegment[] {
  const full = segments.map(s => s.text).join("");
  const fit = fitCredit(full, width, style);
  if (fit === full) return segments;
  if (!fit) return [];
  let left = fit.length - 1;
  const out: CreditSegment[] = [];
  for (const seg of segments) {
    if (left <= 0) break;
    const text = seg.text.slice(0, left);
    left -= text.length;
    out.push({...seg, text});
  }
  out.push({text: "…"});
  return out;
}

/**
    Where a cut-short credit may start, in chart pixels: the left edge of a
    chart's plot area (where its axes start), or of the leftmost panel's in
    a small-multiples grid, and the chart area's for a chart without axes.
*/
export function attributionLeft(viz: VizInstance): number {
  const panels = viz._facetPanels;
  if (panels?.length) {
    const lefts = panels.flatMap(p =>
      p.plotArea ? [p.area.x + p.plotArea.x] : [],
    );
    if (lefts.length) return Math.min(...lefts);
  } else if (viz._plotArea) return viz._margin.left + viz._plotArea.x;
  return viz._margin.left;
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
  const segments = fitSegments(
    creditSegments(String(viz.schema.attribution), node.ownerDocument.baseURI),
    right - attributionLeft(viz),
    {
      "font-size": fontSize,
      "font-family": fontFamily,
      "font-weight": fontWeight,
    },
  );
  const text = segments.map(s => s.text).join("");
  if (!text) return null;
  // The credit's line box ends at the strip's bottom; its baseline sits a
  // descent (about a fifth of the font size) above the box's lower half-leading.
  const bottom = viz.schema.height - (parseFloat(node.style.bottom) || 0);
  const y = bottom - (lineHeight - fontSize) / 2 - fontSize * 0.2;
  return {
    text,
    segments,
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
  text.setAttributeNS(XML_NS, "xml:space", "preserve");
  for (const seg of credit.segments) {
    const span = svg.ownerDocument.createElementNS(SVG_NS, "tspan");
    span.textContent = seg.text;
    if (seg.href) {
      const link = svg.ownerDocument.createElementNS(SVG_NS, "a");
      link.setAttribute("href", seg.href);
      link.appendChild(span);
      text.appendChild(link);
    } else text.appendChild(span);
  }
  const chart =
    svg.querySelector('[data-key="legend-target-export-chart"]') ?? svg;
  chart.appendChild(text);
}

/**
    A copy of a Canvas chart's `<canvas>` with its credit painted in its
    strip as plain text, or null when the chart shows no credit.
*/
export function canvasWithCredit(
  canvas: HTMLCanvasElement,
  viz: VizInstance,
): HTMLCanvasElement | null {
  const credit = savedCredit(viz);
  if (!credit) return null;
  const copy = canvas.ownerDocument.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const ctx = copy.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(canvas, 0, 0);
  const box = canvas.getBoundingClientRect();
  const scale = box.width ? canvas.width / box.width : 1;
  ctx.scale(scale, scale);
  ctx.font = `${credit.fontWeight} ${credit.fontSize}px ${credit.fontFamily}`;
  ctx.fillStyle = credit.color;
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(credit.text, credit.x, credit.y);
  copy.style.width = `${box.width}px`;
  copy.style.height = `${box.height}px`;
  return copy;
}
