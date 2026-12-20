/**
    Saves a chart as a PNG, SVG, or JPG file through `@d3plus/export`'s
    `saveElement`, for the top-left download button (`saveControl.ts`).

    Only the drawing is saved: the chart's `<svg>` on the SVG backend, its
    `<canvas>` on the Canvas backend. The controls, the open menu, and
    tooltips live in HTML outside that element, so they never reach the
    file; the attribution credit does, drawn as text into a copy of the
    `<svg>` (or of the scene, re-rendered as SVG), or, for a Canvas chart's
    PNG or JPG, painted onto a copy of its `<canvas>`. An SVG file from a Canvas chart re-renders the retained scene
    through the SVG backend (`viz.toSVGString()`), and a Dashboard is always
    saved from that scene, which holds its charts, as is a chart whose
    legend is drawn in a `legendTarget` element (composed back in).

    @module
*/
import {saveElement} from "@d3plus/export";

import type {SaveControlConfig, SaveFormat} from "../../utils/D3plusConfig.js";
import {hasTargetLegend} from "../features/legendExport.js";
import {
  addSavedCredit,
  canvasWithCredit,
  savedCredit,
} from "./saveAttribution.js";
import {chartBackground} from "../viz/backgroundInk.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";

const SVG_NS = "http://www.w3.org/2000/svg";

/**
    Whether the chart saves from its scene re-rendered as SVG on either
    renderer: a Dashboard, whose charts draw outside its own surface, or a
    chart whose legend is drawn in a `legendTarget` element, composed back
    in (see `withTargetLegend`).
*/
function savesFromScene(viz: Viz): boolean {
  return (
    Boolean(viz._vectorSave) ||
    hasTargetLegend(viz as unknown as Pick<VizInstance, "_legendTarget">)
  );
}

/** Every format the download button can save, in its default menu order. */
export const SAVE_FORMATS: SaveFormat[] = ["png", "svg", "jpg"];

/** The valid, de-duplicated formats in `value`, or every format when `value` isn't an array. */
export function saveFormats(value: unknown): SaveFormat[] {
  if (!Array.isArray(value)) return SAVE_FORMATS.slice();
  const formats: SaveFormat[] = [];
  for (const v of value) {
    const format = String(v).toLowerCase().replace("jpeg", "jpg");
    if (
      SAVE_FORMATS.includes(format as SaveFormat) &&
      !formats.includes(format as SaveFormat)
    )
      formats.push(format as SaveFormat);
  }
  return formats;
}

/**
    A filename (without extension) from a title: markup and characters that
    file systems reject are dropped, whitespace collapsed, and the result
    capped at 100 characters. `"download"` when nothing is left.
*/
export function saveFilename(title: unknown): string {
  const name =
    typeof title === "string" || typeof title === "number"
      ? String(title)
          .replace(/<[^>]*>/g, "")
          .replace(/[\\/:*?"<>|\p{Cc}]/gu, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 100)
          .trim()
      : "";
  return name || "download";
}

/** The page color behind the chart. */
function pageBackground(viz: Viz): string {
  return chartBackground({_select: viz._select});
}

/** The chart's resolved title text, or `undefined` when it has none. */
function chartTitle(viz: Viz): unknown {
  const title = viz.schema.title;
  return typeof title === "function"
    ? title(viz._filteredData || [])
    : undefined;
}

export interface ResolvedSaveConfig {
  filename: string;
  formats: SaveFormat[];
  background: string | false;
  callback?: (error?: Error) => void;
  renderOptions: Record<string, unknown>;
}

/** `saveControlConfig` with its defaults applied. */
export function resolveSaveConfig(viz: Viz): ResolvedSaveConfig {
  const {
    filename,
    formats,
    background,
    callback,
    ...renderOptions
  }: SaveControlConfig = viz.schema.saveControlConfig || {};
  return {
    filename:
      typeof filename === "string" && filename.trim()
        ? saveFilename(filename)
        : saveFilename(chartTitle(viz)),
    formats: saveFormats(formats),
    background:
      background === false
        ? false
        : typeof background === "string" && background
          ? background
          : pageBackground(viz),
    callback: typeof callback === "function" ? callback : undefined,
    renderOptions,
  };
}

/** The chart's drawing surface: its `<canvas>` on the Canvas backend, else its `<svg>`. */
export function saveTarget(viz: Viz): HTMLElement | SVGElement | null {
  const node =
    viz._renderer === "canvas" ? viz.toCanvas() : viz._select?.node?.();
  const tag = viz._renderer === "canvas" ? "canvas" : "svg";
  return (node as Element | null)?.localName === tag
    ? (node as HTMLElement | SVGElement)
    : null;
}

/** Page-placement attributes and styles a saved file has no use for. */
const PAGE_STYLES = [
  "position",
  "top",
  "left",
  "content-visibility",
  "touch-action",
];

/** Drops the on-page placement from a copy of the chart's `<svg>`. */
function standalone(svg: SVGSVGElement): void {
  svg.removeAttribute("aria-hidden");
  for (const prop of PAGE_STYLES) svg.style?.removeProperty(prop);
}

/**
    A detached copy of the chart's `<svg>` to save as a file, with a rect
    filling `background` behind everything (none when `false`). The SVG
    backend copies its live `<svg>`; the Canvas backend parses the scene
    re-rendered as SVG markup. The attribution credit, which the page shows
    outside the drawing, is drawn into the copy (see `saveAttribution.ts`).
*/
export function svgForSave(
  viz: Viz,
  background: string | false,
): SVGSVGElement | null {
  let svg: Element | null = null;
  if (viz._renderer === "canvas" || savesFromScene(viz)) {
    const markup = viz.toSVGString();
    if (markup) {
      const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
      svg = doc.querySelector("parsererror") ? null : doc.documentElement;
    }
  } else {
    const node = saveTarget(viz);
    svg = node ? (node.cloneNode(true) as Element) : null;
    if (svg) standalone(svg as SVGSVGElement);
  }
  if (!svg || svg.localName !== "svg") return null;
  addSavedCredit(svg as SVGSVGElement, viz as unknown as VizInstance);
  if (background) {
    const rect = svg.ownerDocument.createElementNS(SVG_NS, "rect");
    rect.setAttribute("class", "d3plus-save-background");
    rect.setAttribute("width", "100%");
    rect.setAttribute("height", "100%");
    rect.setAttribute("fill", background);
    svg.insertBefore(rect, svg.firstChild);
  }
  return svg as SVGSVGElement;
}

/** The pixel density a PNG or JPG is drawn at: `pixelRatio`, else the screen's. */
export function savePixelRatio(renderOptions: Record<string, unknown>): number {
  const ratio = renderOptions.pixelRatio;
  if (typeof ratio === "number" && ratio > 0) return ratio;
  return typeof devicePixelRatio === "number" && devicePixelRatio > 0
    ? devicePixelRatio
    : 1;
}

/**
    Whether a canvas has fewer backing pixels per CSS pixel than
    `pixelRatio`, so drawing an image from it would come out blurry.
*/
export function canvasTooCoarse(
  canvas: {width: number; getBoundingClientRect(): {width: number}},
  pixelRatio: number,
): boolean {
  const cssWidth = canvas.getBoundingClientRect().width;
  return cssWidth > 0 && canvas.width / cssWidth < pixelRatio - 0.01;
}

/**
    Rasterizes the scene re-rendered as SVG, for a Canvas chart whose canvas
    is too coarse for the requested density. The copy is mounted off-screen
    while it renders, since html-to-image measures and styles live nodes.
*/
function saveFromVector(
  viz: Viz,
  canvas: HTMLElement | SVGElement,
  options: {filename: string; type: SaveFormat},
  renderOptions: Record<string, unknown>,
  done: (error?: Error) => void,
): boolean {
  const backgroundColor = renderOptions.backgroundColor;
  const svg = svgForSave(
    viz,
    typeof backgroundColor === "string" ? backgroundColor : false,
  );
  if (!svg) return false;
  return saveOffscreen(canvas, svg, options, renderOptions, done);
}

/**
    Saves `node`, a copy made for the file, mounted off-screen (in the
    document `source` is in) while it renders, since html-to-image measures
    and styles live nodes. False when there's no document body to mount in.
*/
function saveOffscreen(
  source: HTMLElement | SVGElement,
  node: HTMLElement | SVGElement,
  options: {filename: string; type: SaveFormat},
  renderOptions: Record<string, unknown>,
  done: (error?: Error) => void,
): boolean {
  const doc = source.ownerDocument;
  if (!doc.body) return false;
  const holder = doc.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:fixed;left:-100000px;top:0;";
  // A canvas's pixels don't survive `importNode`, so a node already in the
  // document mounts as it is.
  const copy = node.ownerDocument === doc ? node : doc.importNode(node, true);
  holder.appendChild(copy);
  doc.body.appendChild(holder);
  saveElement(
    copy as HTMLElement | SVGElement,
    {
      ...options,
      callback: error => {
        holder.remove();
        done(error);
      },
    },
    renderOptions,
  );
  return true;
}

/**
    The html-to-image options a PNG or JPG is drawn with: `renderOptions` and
    the background, with the copied `<svg>` or `<canvas>` taken out of its
    on-page placement. The chart sits at its container's padding
    (`position: absolute` with a `top` and `left`), and a Canvas chart's
    `sizeRatio` letterbox centers it with a margin; either would shift the
    image inside its own frame, cropping its far edges.
*/
export function rasterOptions(
  renderOptions: Record<string, unknown>,
  backgroundColor: unknown,
): Record<string, unknown> {
  return {
    ...renderOptions,
    backgroundColor,
    style: {
      ...(renderOptions.style as object),
      position: "static",
      margin: "0",
    },
  };
}

/**
    Saves the chart as a `format` file, named and styled by
    `saveControlConfig`. Errors go to its `callback`, or to the console.
*/
export function saveChart(viz: Viz, format: SaveFormat): void {
  const {filename, background, callback, renderOptions} =
    resolveSaveConfig(viz);
  const done = (error?: Error): void => {
    if (callback) callback(error);
    else if (error) console.error(error);
  };
  const unrendered = (): void =>
    done(new Error("The chart has not been rendered, so it cannot be saved."));

  if (format === "svg") {
    const svg = svgForSave(viz, background);
    if (!svg) return unrendered();
    saveElement(svg, {filename, type: "svg", callback: done});
    return;
  }
  const target = saveTarget(viz);
  if (!target) return unrendered();
  // A JPG has no transparency: without a background its empty pixels are black.
  const backgroundColor =
    background || (format === "jpg" ? pageBackground(viz) : undefined);
  const raster = rasterOptions(renderOptions, backgroundColor);
  const options = {filename, type: format};
  // A Canvas chart's pixels are fixed at its own density, so a sharper
  // image comes from the scene re-rendered as SVG.
  // A chart drawn partly outside its own surface (a Dashboard) only has all of
  // itself in that scene. The attribution credit, drawn outside the chart's
  // surface, is drawn into its SVG copy, or into a copy of its canvas.
  const canvas = viz._renderer === "canvas";
  const credited = savedCredit(viz as unknown as VizInstance) !== null;
  if (
    (savesFromScene(viz) ||
      (canvas &&
        canvasTooCoarse(target as HTMLCanvasElement, savePixelRatio(raster))) ||
      (credited && !canvas)) &&
    saveFromVector(viz, target, options, raster, done)
  )
    return;
  const painted =
    credited && canvas
      ? canvasWithCredit(
          target as HTMLCanvasElement,
          viz as unknown as VizInstance,
        )
      : null;
  if (painted && saveOffscreen(target, painted, options, raster, done)) return;
  saveElement(target, {...options, callback: done}, raster);
}
