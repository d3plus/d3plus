/**
    A small chart drawn inside a box of another chart: a tooltip's chart, or
    a table cell's. One helper makes, configures, draws, and tears down the
    chart for both, so it behaves the same wherever it sits: no tooltips,
    controls, legend, timeline or animation of its own, at a fixed size, in
    the renderer, theme, and locale of the chart around it.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {isPlainObject} from "../../fluent.js";
import {chartClass} from "../definition/chartRegistry.js";
import type Viz from "../viz/Viz.js";

/** A chart class a nested chart can be made from. */
export type NestedChartClass = new () => Viz;

/** What a nested chart's config function is given: the row it is drawn for, its index, the raw rows behind it, and the chart around it. */
export interface NestedChartArgs {
  d: DataPoint;
  i: number;
  rows: DataPoint[];
  viz?: unknown;
}

/** The config of a nested chart, or a function of the row it is drawn for. */
export type NestedChartOptions =
  | Record<string, unknown>
  | ((
      args: NestedChartArgs,
    ) => Record<string, unknown> | false | null | undefined);

/**
    A chart drawn inside a box: `type` names the chart (a class, or a
    registered class name such as `"LinePlot"`), and `config` is its config,
    or a function `({d, i, rows, viz})` of the row it is drawn for (the raw
    rows behind it, and the chart around it) returning one.
*/
export interface NestedChartSpec {
  type: string | NestedChartClass;
  config?: NestedChartOptions;
}

/**
    What every nested chart is drawn with before its own config: nothing that
    would draw a second layer of chrome or interaction inside the box.
*/
export const NESTED_CHART_DEFAULTS: Record<string, unknown> = {
  ariaHidden: true,
  attribution: false,
  detectResize: false,
  detectVisible: false,
  duration: 0,
  keyboardNav: false,
  legend: false,
  loadingMessage: false,
  saveControl: false,
  search: false,
  tableView: false,
  timeline: false,
  tooltip: false,
  zoom: false,
  zoomControls: false,
};

/**
    What a chart drawn inside another takes from it, before its own config:
    the outer chart's renderer, theme, and locale.
*/
export function inheritedConfig(host: {
  _renderer?: string;
  schema: Record<string, unknown>;
}): Record<string, unknown> {
  return {
    renderer: host._renderer ?? "svg",
    theme: host.schema.theme,
    locale: host.schema.locale,
  };
}

/**
    A chart's `theme` setting, painting `background` in place of its own: a
    nested chart drawn on a box of another color (a tooltip) blends into it.
    A theme that follows the page (`"auto"`, or none) is left as it is, as
    it reads the background behind the chart anyway.
*/
export function themeOnBackground(
  setting: unknown,
  background: unknown,
): unknown {
  if (typeof background !== "string" || !background) return setting;
  if (setting === "light" || setting === "dark")
    return {base: setting, background};
  if (isPlainObject(setting)) return {...setting, background};
  return setting;
}

/** The class a `type` names (a class, or a registered class name), if any. */
export function nestedChartClass(type: unknown): NestedChartClass | undefined {
  if (typeof type === "function") return type as NestedChartClass;
  if (typeof type === "string")
    return chartClass(type) as NestedChartClass | undefined;
  return undefined;
}

/** `value` read as a nested chart spec (an object with a `type`), or undefined. */
export function nestedChartSpec(value: unknown): NestedChartSpec | undefined {
  if (!isPlainObject(value) || !value.type) return undefined;
  const type = value.type;
  if (typeof type !== "string" && typeof type !== "function") return undefined;
  const config = value.config;
  return {
    type: type as NestedChartSpec["type"],
    config:
      typeof config === "function" || isPlainObject(config)
        ? (config as NestedChartOptions)
        : undefined,
  };
}

/**
    The config a spec gives a row: its object, or what its function returns
    for `{d, i, rows, viz}`. Undefined when the function returns `false` (or
    nothing that is an object), which leaves the chart out for that row.
*/
export function nestedChartConfig(
  spec: NestedChartSpec,
  args: NestedChartArgs,
): Record<string, unknown> | undefined {
  const config =
    typeof spec.config === "function" ? spec.config(args) : (spec.config ?? {});
  return isPlainObject(config) ? config : undefined;
}

/**
    What a nested chart inherits, with `color` added when its own config
    colors nothing (no `color` or `colorScale`) and there is a color to give.
*/
export function withNestedColor(
  inherited: Record<string, unknown> | undefined,
  config: Record<string, unknown>,
  color: unknown,
): Record<string, unknown> | undefined {
  if (!color || config.color !== undefined || config.colorScale !== undefined)
    return inherited;
  return {...inherited, color};
}

/** A positive pixel size from `value`, else `fallback`. */
export function nestedSize(value: unknown, fallback: number): number {
  const n = Number(value);
  return typeof value === "number" && Number.isFinite(n) && n > 0
    ? n
    : fallback;
}

/** One box's nested chart, kept between draws so a redraw reuses it. */
export interface NestedChartSlot {
  chart?: Viz;
  /** The element the chart draws into, moved into whichever box shows it. */
  node?: HTMLDivElement;
  /** What the chart last drew, so the same content isn't drawn twice. */
  drawn?: unknown[];
}

/** What `drawNestedChart` draws. */
export interface NestedChartDraw {
  Chart: NestedChartClass;
  /** The chart's own config. */
  config: Record<string, unknown>;
  /** The rows it draws, unless its config gives `data`. */
  data: DataPoint[];
  width: number;
  height: number;
  /** What it takes from the chart around it (see `inheritedConfig`). */
  inherited?: Record<string, unknown>;
  /** Whether its element sits out of the box's flow, so the box's own size never grows to hold it. */
  absolute?: boolean;
  /**
      What identifies this draw: when it matches the slot's last draw item by
      item, the chart is left as it is.
  */
  key?: unknown[];
}

/** Whether two draw keys hold the same items. */
export function sameDrawKey(a?: unknown[], b?: unknown[]): boolean {
  return (
    !!a &&
    !!b &&
    a.length === b.length &&
    a.every((item, k) => Object.is(item, b[k]))
  );
}

/** The class on the element a nested chart draws into. */
export const NESTED_CHART_CLASS = "d3plus-nested-chart";

/**
    Draws a nested chart into `parent` (in the element `slot` keeps for it),
    reusing the slot's chart when it is of the same class, and leaving it be
    when `draw.key` matches the slot's last draw. Returns the chart.
*/
export function drawNestedChart(
  slot: NestedChartSlot,
  parent: HTMLElement,
  draw: NestedChartDraw,
): Viz {
  const {Chart, width, height} = draw;
  if (slot.chart && Object.getPrototypeOf(slot.chart) !== Chart.prototype)
    destroyNestedChart(slot);
  let node = slot.node;
  if (!node) {
    node = parent.ownerDocument.createElement("div");
    node.className = NESTED_CHART_CLASS;
    slot.node = node;
  }
  node.style.position = draw.absolute ? "absolute" : "relative";
  node.style.left = draw.absolute ? "0" : "";
  node.style.top = draw.absolute ? "0" : "";
  node.style.width = `${width}px`;
  node.style.height = `${height}px`;
  if (node.parentNode !== parent) parent.appendChild(node);
  if (slot.chart && sameDrawKey(slot.drawn, draw.key)) return slot.chart;
  let chart = slot.chart;
  if (!chart) {
    chart = new Chart();
    chart.select(node);
    slot.chart = chart;
  }
  const {data, ...config} = draw.config;
  chart.config({
    ...NESTED_CHART_DEFAULTS,
    ...draw.inherited,
    ...config,
    width,
    height,
  });
  chart.data((data as DataPoint[] | string | undefined) ?? draw.data);
  slot.drawn = draw.key;
  chart.render();
  return chart;
}

/** Tears down a slot's chart and removes its element. */
export function destroyNestedChart(slot: NestedChartSlot): void {
  const chart = slot.chart;
  if (chart) {
    chart.destroy();
    // A destroyed chart clears its tooltips through a portal of its own.
    chart._tooltipClass?._portalEl?.remove();
  }
  slot.node?.remove();
  slot.chart = undefined;
  slot.node = undefined;
  slot.drawn = undefined;
}
