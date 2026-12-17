/**
    A tooltip's chart (`tooltipConfig.chart`): a small chart drawn under the
    tooltip's table, such as the trend behind a bar. The first tooltip shown
    holds it; its box is sized before the tooltip is placed, so the tooltip
    opens at its full size, and the chart is kept while the tooltip stays
    up and torn down once it hides. Unless its config sizes it, it is as
    wide as the tooltip and 120 pixels tall.

    @module
*/
import type {DataPoint} from "@d3plus/data";
import type {D3Selection} from "@d3plus/dom";

import {
  destroyNestedChart,
  drawNestedChart,
  nestedChartClass,
  nestedChartConfig,
  nestedChartSpec,
  nestedSize,
  themeOnBackground,
  withNestedColor,
} from "../charts/nested/nestedChart.js";
import type {
  NestedChartDraw,
  NestedChartSlot,
} from "../charts/nested/nestedChart.js";
import {nestedColorAccessor} from "../charts/nested/nestedColor.js";
import type {NestedColors} from "../charts/nested/nestedColor.js";
import {warnConfigOnce} from "../utils/configWarnings.js";
import type {DefaultChartDraw} from "../charts/nested/tooltipDefaultCharts.js";

/** The class on the element a tooltip's chart draws into. */
export const TOOLTIP_CHART_CLASS = "d3plus-tooltip-chart";

/** The class on the line of text under a default chart ("+ 3 more"). */
export const TOOLTIP_CHART_NOTE_CLASS = "d3plus-tooltip-chart-note";

/** The height of the line of text under a default chart, in pixels. */
const NOTE_HEIGHT = 16;

/** A tooltip chart's height when its config gives none, in pixels. */
export const TOOLTIP_CHART_HEIGHT = 120;

/** A tooltip chart's width when its config gives none and the tooltip can't be measured, in pixels. */
export const TOOLTIP_CHART_WIDTH = 240;

/** The space between the tooltip's table and its chart, in pixels. */
const CHART_GAP = 6;

/** What the chart showing a tooltip tells it, for the tooltip's chart. */
export interface TooltipChartHost {
  /** The raw rows behind a hovered row. */
  rows: (d: DataPoint, i: number) => DataPoint[];
  /** What the tooltip's chart takes from the chart showing it. */
  inherited: () => Record<string, unknown>;
  /** The color of the mark a hovered row draws as. */
  color?: (d: DataPoint, i: number) => string | undefined;
  /** The chart showing the tooltip, given to a config function. */
  viz?: unknown;
}

/** The parts of a Tooltip its chart reads and keeps. */
export interface TooltipChartOwner {
  _data: DataPoint[];
  schema: Record<string, unknown> & {chart?: unknown};
  /** The tooltip chart, kept between renders. */
  _chartSlot: NestedChartSlot;
  /** Set by the chart showing the tooltip. */
  _chartHost?: TooltipChartHost;
  /** Rows a tooltip that stands for several marks (a Plot's shared tooltip) draws in place of the hovered row's. */
  _chartRows?: DataPoint[];
  /** The colors those rows (or the hovered mark) draw in, for this render. */
  _chartColors?: NestedColors;
  /** The chart this render's hovered mark shows when `chart` is unset (see `tooltipDefaults.ts`). */
  _chartDefault?: () => DefaultChartDraw | undefined;
  /** The width of the chart this render shows, or 0. */
  _chartWidth: number;
}

/** What a tooltip's chart draws: its chart, and whether the tooltip sizes it, with any line of text under it. */
export type TooltipChartPlan = NestedChartDraw & {auto: boolean; note?: string};

/**
    The plan for a default chart (see `tooltipDefaults.ts`): as wide as the
    tooltip, at its own height, in the hovered mark's color unless its
    config colors it.
*/
function defaultPlan(
  that: TooltipChartOwner,
  d: DataPoint,
  drawn: DefaultChartDraw | undefined,
  presetColors: NestedColors | undefined,
): TooltipChartPlan | undefined {
  const Chart = drawn && nestedChartClass(drawn.type);
  if (!drawn || !Chart) return undefined;
  const colors = presetColors ?? {color: that._chartHost?.color?.(d, 0)};
  return {
    Chart,
    config: drawn.config,
    data: drawn.data,
    width: TOOLTIP_CHART_WIDTH,
    height: drawn.height,
    inherited: withNestedColor(
      tooltipInherited(that, d),
      drawn.config,
      nestedColorAccessor(colors),
    ),
    auto: true,
    ...(drawn.note ? {note: drawn.note} : {}),
    key: [Chart, ...drawn.key, colors.color],
  };
}

/**
    What the tooltip's chart draws this render, or undefined when it shows
    none: no `chart` set and no default for the hovered mark, `chart: false`,
    no data, a config function that returned `false`, or a `type` that
    names no chart.
*/
export function planTooltipChart(
  that: TooltipChartOwner,
): TooltipChartPlan | undefined {
  // Rows, colors, and a default set for one render (a shared or selection
  // tooltip, or a hovered mark) last that render.
  const preset = that._chartRows;
  const presetColors = that._chartColors;
  const fallback = that._chartDefault;
  that._chartRows = undefined;
  that._chartColors = undefined;
  that._chartDefault = undefined;
  const d = that._data[0];
  if (that.schema.chart === undefined && fallback && d)
    return defaultPlan(that, d, fallback(), presetColors);
  const spec = nestedChartSpec(that.schema.chart);
  if (!spec || !d) return undefined;
  const Chart = nestedChartClass(spec.type);
  if (!Chart) {
    warnConfigOnce(
      that,
      `tooltipChart:${String(spec.type)}`,
      `Tooltip: chart.type ${typeof spec.type === "string" ? `"${spec.type}" ` : ""}is not a d3plus chart; the tooltip shows no chart.`,
    );
    return undefined;
  }
  const host = that._chartHost;
  const rows = preset ?? host?.rows(d, 0) ?? [d];
  if (!rows.length) return undefined;
  const config = nestedChartConfig(spec, {d, i: 0, rows, viz: host?.viz});
  if (!config) return undefined;
  const colors = presetColors ?? {color: host?.color?.(d, 0)};
  const color = nestedColorAccessor(colors);
  const auto = nestedSize(config.width, 0) === 0;
  return {
    Chart,
    config,
    data: rows,
    width: nestedSize(config.width, TOOLTIP_CHART_WIDTH),
    height: nestedSize(config.height, TOOLTIP_CHART_HEIGHT),
    inherited: withNestedColor(tooltipInherited(that, d), config, color),
    auto,
    key: [Chart, that.schema.chart, d, colors.color, ...rows],
  };
}

/**
    What the tooltip's chart takes from the chart showing the tooltip, with
    its theme painting the tooltip's own background.
*/
function tooltipInherited(
  that: TooltipChartOwner,
  d: DataPoint,
): Record<string, unknown> | undefined {
  const inherited = that._chartHost?.inherited();
  if (!inherited) return undefined;
  const background =
    typeof that.schema.background === "function"
      ? (that.schema.background as (d: DataPoint, i: number) => unknown)(d, 0)
      : undefined;
  return {
    ...inherited,
    theme: themeOnBackground(inherited.theme, background),
  };
}

/**
    Adds the chart's box to each tooltip (after its table), shows and sizes
    it in the first tooltip when there is a chart to draw, and hides it
    elsewhere. Returns the step that draws the chart (or tears it down),
    to run once the tooltips are placed.
*/
export function tooltipChartBox(
  that: TooltipChartOwner,
  enter: D3Selection,
  update: D3Selection,
): () => void {
  enter.append("div").attr("class", TOOLTIP_CHART_CLASS);
  const plan = planTooltipChart(that);
  // Only a chart its config sizes widens the tooltip; one sized by default
  // takes the tooltip's own width.
  that._chartWidth = plan && !plan.auto ? plan.width : 0;
  let box: HTMLElement | undefined;
  update.select(`.${TOOLTIP_CHART_CLASS}`).each(function (
    this: HTMLElement,
    _d: unknown,
    k: number,
  ) {
    const shown = Boolean(plan) && k === 0;
    this.style.display = shown ? "block" : "none";
    if (!shown || !plan) return;
    box = this;
    this.style.position = "relative";
    this.style.width = plan.auto ? "auto" : `${plan.width}px`;
    this.style.height = `${plan.height + (plan.note ? NOTE_HEIGHT : 0)}px`;
    this.style.marginTop = `${CHART_GAP}px`;
    chartNote(this, plan);
  } as never);
  return () => {
    if (!plan || !box) return destroyNestedChart(that._chartSlot);
    const width = plan.auto ? box.clientWidth || plan.width : plan.width;
    drawNestedChart(that._chartSlot, box, {
      ...plan,
      width,
      absolute: plan.auto,
      key: [...(plan.key ?? []), width],
    });
  };
}

/** Shows the line of text under the chart (`plan.note`) in `box`, or removes it. */
function chartNote(box: HTMLElement, plan: TooltipChartPlan): void {
  let note = box.querySelector<HTMLElement>(`.${TOOLTIP_CHART_NOTE_CLASS}`);
  if (!plan.note) {
    note?.remove();
    return;
  }
  if (!note) {
    note = box.ownerDocument.createElement("div");
    note.className = TOOLTIP_CHART_NOTE_CLASS;
    box.appendChild(note);
  }
  note.textContent = plan.note;
  Object.assign(note.style, {
    position: "absolute",
    left: "0",
    top: `${plan.height}px`,
    fontSize: "11px",
    lineHeight: `${NOTE_HEIGHT}px`,
    opacity: "0.75",
  });
}

/**
    A tooltip's `max-width`, widened to its chart's width when the chart is
    wider, so the chart never spills out of the tooltip.
    @param that The tooltip.
    @param value The configured `max-width`.
    @param i The tooltip's index.
*/
export function chartMaxWidth(
  that: Pick<TooltipChartOwner, "_chartWidth">,
  value: unknown,
  i: number,
): unknown {
  if (i || !that._chartWidth) return value;
  const configured =
    typeof value === "number"
      ? `${value}px`
      : typeof value === "string" && value && value !== "none"
        ? value
        : undefined;
  return configured
    ? `max(${configured}, ${that._chartWidth}px)`
    : (value ?? "none");
}
