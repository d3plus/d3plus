/**
    A chart's accessible description: the `svgDesc` it was given, or one it
    writes from its data on each draw, in the SVG's `<desc>` and the Canvas
    renderer's accessible label.

    @module
*/

import {chartName} from "../viz/keyboardNavHost.js";
import {chartDesc, describesItself} from "./chartDesc.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {describeFacts} from "./describeFacts.js";
import {describeText} from "./describeText.js";

/**
    The description a chart writes from its drawn data (see `describeFacts`
    and `describeText`), in its locale; `""` when its data can't be read.
    @param viz The chart, after a draw.
*/
export function chartDescription(viz: VizInstance): string {
  try {
    const t = (key: string, ...args: unknown[]): string =>
      viz.schema.translate(key, undefined, ...args);
    return describeText(describeFacts(viz), t);
  } catch {
    return "";
  }
}

/**
    Writes this draw's description onto the chart (`_description`), when it
    writes its own. Run once per draw, after layout.
*/
export function updateChartDescription(viz: VizInstance): void {
  viz._description = describesItself(viz) ? chartDescription(viz) : undefined;
}

/**
    Puts the chart's description in its root SVG's `<desc>` and, on the Canvas
    renderer, labels the `<canvas>` as an image named by the chart and
    described by it (hidden from assistive technology with the SVG while
    `ariaHidden` is on).
*/
export function applyChartDescription(viz: VizInstance): void {
  const desc = chartDesc(viz);
  const svg = viz._select?.node?.() as Element | null | undefined;
  const el = svg?.querySelector?.(`:scope > desc`);
  if (el && el.textContent !== desc) el.textContent = desc;
  if (viz._renderer !== "canvas") return;
  const canvas = viz._sceneRenderer
    ?.elements?.()
    .find((e: Element) => e.localName === "canvas");
  if (!canvas) return;
  const name = chartName(viz);
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", desc ? `${name}. ${desc}` : name);
  if (viz.schema.ariaHidden) canvas.setAttribute("aria-hidden", "true");
  else canvas.removeAttribute("aria-hidden");
}
