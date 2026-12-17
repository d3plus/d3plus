/**
    Tooltip rendering for Plot's snapped hover (#779): the shared multi-series
    tooltip and the single-mark tooltip. Both sit at the snapped discrete
    position (the other coordinate follows the pointer) with no arrow.
*/
import {formatAbbreviate, formatDateFull} from "@d3plus/format";
import type {SceneEvent} from "@d3plus/render";

import {
  axisDateLabel,
  isValidDate,
  parseTime,
} from "../../components/Axis/timeValues.js";
import {axisIsYearLike, formatYear} from "../../components/Axis/yearValues.js";
import {configPrep} from "../../utils/index.js";
import type {ConfigPrepHost} from "../../utils/configPrep.js";
import {
  leadTitleWithSwatch,
  tooltipSwatch,
  withSwatch,
} from "../features/tooltipSwatch.js";
import {colorScaleTooltipRows} from "../features/colorScaleTooltip.js";
import {thresholdMemberRows} from "../features/thresholdMembers.js";
import {ownTbody} from "../features/tooltipRows.js";
import {
  renderSelectionTooltip,
  selectionTooltipRows,
} from "../drawSteps/selectTooltip.js";
import {hasOwnClick} from "../viz/userClick.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  confidenceRows,
  confidenceSuffix,
  rangeSuffix,
} from "./confidenceTooltip.js";
import type {SharedHover, SharedRow} from "./sharedHover.js";
import {plotAxisUtc} from "./plotRangeBreaks.js";
import {levelAxisName, levelAxisValue} from "./plotLevels.js";
import {vizDiscrete} from "../viz/discrete.js";
import {outlierRows, outlierSuffix} from "./outlierTooltip.js";
import {rowsBehind} from "../nested/rowsBehind.js";
import {colorNestedRows} from "../nested/nestedColor.js";
import {hoverDefaultChart} from "../nested/tooltipDefaultCharts.js";
import {chartsBucketMembers} from "../nested/tooltipDefaults.js";

type Axis = "x" | "y";
const other = (k: Axis): Axis => (k === "x" ? "y" : "x");

/** An axis's display name: its configured title, else its data key. */
export function axisName(viz: VizInstance, k: Axis): string {
  const config = viz[`_${k}Config`] as {title?: unknown} | undefined;
  if (config && typeof config.title === "string") return config.title;
  const key = viz[`_${k}Key`];
  return typeof key === "string" ? key : (levelAxisName(viz, k) ?? "");
}

/**
    A time axis's value (a Date, timestamp, or date string) parsed into a Date
    and labeled at the axis's tick interval, always with the year (see
    `axisDateLabel`); undefined when the axis isn't a time axis or the value
    doesn't parse.
*/
function timeValue(
  viz: VizInstance,
  k: Axis | "x2" | "y2",
  value: unknown,
): string | undefined {
  if (!viz[`_${k}Time`]) return undefined;
  const parsed = parseTime(value, plotAxisUtc(viz, k));
  if (!parsed) return undefined;
  const axis = viz[`_${k}Axis`];
  return axis && axis.schema.scale === "time"
    ? axisDateLabel(axis, parsed)
    : formatDateFull(parsed, [parsed], {utc: plotAxisUtc(viz, k)});
}

/**
    Formats a value for an axis: the axis's `tickFormat` when set, else a time
    axis's values at its tick interval with the year, other Dates (e.g. on a
    category axis) at the interval their axis's Dates step by, also with the
    year, continuous-axis numbers abbreviated (in full on an
    axis of years, matching its tick labels), and anything else (e.g. a numeric
    year on the discrete axis) as-is. A `tickFormat` that labels ticks with
    something other than their values (`viz._tickLabelFormats`) applies only
    with `ticks`, for text that stands in for a tick label; elsewhere its
    value format applies.
    @param viz The chart.
    @param k The axis.
    @param value The value.
    @param ticks Whether the text stands in for the axis's tick label.
*/
export function axisValue(
  viz: VizInstance,
  k: Axis | "x2" | "y2",
  value: unknown,
  ticks = false,
): string {
  const config = viz[`_${k}Config`] as
    {tickFormat?: (d: unknown) => string} | undefined;
  const levels = levelAxisValue(viz, k, value, ticks);
  if (levels !== undefined) return levels;
  const tickFormat = config?.tickFormat;
  const valueFormat = viz._tickLabelFormats?.get(tickFormat);
  if (valueFormat && !ticks) return valueFormat(value);
  if (typeof tickFormat === "function") return tickFormat(value);
  const time = timeValue(viz, k, value);
  if (time !== undefined) return time;
  if (isValidDate(value)) {
    const axis = viz[`_${k}Axis`];
    return axis
      ? axisDateLabel(axis, value)
      : formatDateFull(value, [value], {utc: plotAxisUtc(viz, k)});
  }
  if (typeof value === "number" && k !== vizDiscrete(viz)) {
    const axis = viz[`_${k}Axis`];
    return axis && axisIsYearLike(axis)
      ? formatYear(value, viz.schema.locale)
      : formatAbbreviate(value, viz.schema.locale);
  }
  return String(value);
}

/** `[axis name, formatted value]` for one axis of a hovered row. */
function axisRow(viz: VizInstance, k: Axis, hover: SharedHover): string[] {
  const row = hover.rows[0];
  const own = row.projected
    ? undefined
    : viz._tooltipAxisLabel?.(k, row.datum, row.index);
  if (typeof own === "string") return [axisName(viz, k), own];
  const accessor = viz[`_${k}`];
  // A projected row's datum is a source row of its series, not this column.
  const raw =
    accessor && !row.projected ? accessor(row.datum, row.index) : hover.value;
  return [axisName(viz, k), axisValue(viz, k, raw)];
}

/**
    The tooltip's client position: the discrete-axis coordinate locked to the
    snapped position (surface space → client space via the pointer's own
    offset), the other following the pointer.
*/
export function snappedPosition(
  viz: VizInstance,
  hover: SharedHover,
  event: SceneEvent,
): number[] {
  const native = event.nativeEvent as MouseEvent & TouchEvent;
  const client =
    native && native.touches && native.touches.length
      ? [native.touches[0].clientX, native.touches[0].clientY]
      : native
        ? [native.clientX, native.clientY]
        : event.point;
  const t = viz._zoomTransform;
  const c = viz._chartTransform;
  const k = hover.axis;
  const surface = (hover.px + (c?.[k] ?? 0)) * (t?.scale ?? 1) + (t?.[k] ?? 0);
  const i = k === "x" ? 0 : 1;
  const position = [client[0], client[1]];
  position[i] = client[i] - event.point[i] + surface;
  return position;
}

/**
    Holds the tooltip's own arrow/thead/tbody to restore once the snapped
    hover ends (see `restoreTooltip`), so the next legend or default tooltip
    isn't left with these rows — and resets thead/tbody to them before each
    render so rows never accumulate. It holds the `tbody` without the rows a
    point's hover adds (see `addTooltipRows`), which these tooltips list
    themselves. Also restores the default title swatch, which
    `tooltipConfig` may then turn off.
*/
export function prepareTooltip(viz: VizInstance) {
  const tip = viz._tooltipClass!;
  if (!viz._sharedTooltipSaved)
    viz._sharedTooltipSaved = {
      arrow: tip.arrow(),
      thead: tip.thead(),
      tbody: ownTbody(tip.tbody()),
    };
  const saved = viz._sharedTooltipSaved;
  return tip.thead(saved.thead).tbody(saved.tbody).titleSwatch(true);
}

/** Puts back what `prepareTooltip` held. */
export function restoreTooltip(viz: VizInstance): void {
  const saved = viz._sharedTooltipSaved;
  if (saved)
    viz._tooltipClass!.arrow(saved.arrow).thead(saved.thead).tbody(saved.tbody);
  viz._sharedTooltipSaved = undefined;
}

/**
    A row's range after its value, as " (low – high)": a projected row's band
    bounds, or a plotted row's `confidence` bounds; empty otherwise.
*/
function bounds(viz: VizInstance, k: Axis, row: SharedRow): string {
  const format = (v: number): string => axisValue(viz, k, v);
  const band = row.projected;
  if (band)
    return band.lci === undefined || band.hci === undefined
      ? ""
      : rangeSuffix(band.lci, band.hci, format);
  return confidenceSuffix(viz, row.datum, row.index, format);
}

/**
    Marks a shared column's projected values (`trendLineConfig.projection`):
    on the discrete value in the header when every row is projected, or on
    each projected row's name when the column mixes in plotted values.
*/
function markProjected(
  viz: VizInstance,
  hover: SharedHover,
): {header: string[]; names: string[]} {
  const label = ` (${viz.schema.translate("Projected")})`;
  const header = axisRow(viz, hover.axis, hover);
  const all = hover.rows.every(r => r.projected);
  return {
    header: all ? [header[0], `${header[1]}${label}`] : header,
    names: hover.rows.map(r =>
      r.projected && !all ? `${r.name}${label}` : r.name,
    ),
  };
}

/**
    How many of a threshold bucket's series the shared tooltip lists under
    its row: fewer than a single-mark tooltip, since every other series has
    a row of its own beside them.
*/
export const SHARED_MEMBER_LIMIT = 5;

/**
    The shared tooltip: title from the continuous axis, a header row naming
    the hovered discrete value, then one `[name, value]` row per series, the
    name led by its mark's swatch and the value followed by its
    `confidence` range, and a threshold bucket's series listed under its row.
    A chart's own value column (`viz._sharedTooltipValue`) replaces the
    axis's title and values, and its own rows (`viz._sharedTooltipRows`)
    follow the series'. User `tooltipConfig` styles apply first; the shared
    title/rows win.
*/
export function renderSharedTooltip(
  viz: VizInstance,
  hover: SharedHover,
  event: SceneEvent,
): void {
  const cont = other(hover.axis);
  const {header, names} = markProjected(viz, hover);
  const own = viz._sharedTooltipValue?.();
  const tip = prepareTooltip(viz);
  // A tooltip chart draws the rows behind every series at this value, each
  // in its series' color.
  const colors = new Map<object, string>();
  tip._chartRows = hover.rows.flatMap(r => {
    const behind = rowsBehind(viz, r.datum, r.index);
    colorNestedRows(colors, behind, r.color);
    return behind;
  });
  tip._chartColors = {color: hover.rows[0]?.color, rows: colors};
  tip
    .data([hover.rows[0].datum])
    .config(
      configPrep.bind(viz as unknown as ConfigPrepHost)(
        viz.schema.tooltipConfig,
      ),
    )
    .title(() => (own ? own.title : axisName(viz, cont)))
    .thead(header)
    .tbody(
      hover.rows
        .flatMap((r, i) => [
          [
            withSwatch(
              tooltipSwatch(r, r.shape),
              `${names[i]}${outlierSuffix(viz, r.datum)}`,
            ),
            own
              ? own.value(r.datum, r.index)
              : `${axisValue(viz, cont, r.value)}${bounds(viz, cont, r)}`,
          ],
          // A threshold bucket's series, under its row.
          ...thresholdMemberRows(viz, r.datum, SHARED_MEMBER_LIMIT),
        ])
        .concat(viz._sharedTooltipRows?.(hover.value) ?? []),
    )
    .footer(false)
    .arrow(false)
    .position(snappedPosition(viz, hover, event))
    .render();
}

/**
    The single-mark tooltip's click hint: "Click to Expand" while the chart's
    own `click.shape` handler is installed and a deeper `groupBy` level
    exists for a click to drill into, else none.
*/
export function singleTooltipFooter(viz: VizInstance): string | false {
  const deeper = viz._drawDepth < viz.schema.groupBy.length - 1;
  return deeper && hasOwnClick(viz, "click.shape")
    ? viz.schema.translate("Click to Expand")
    : false;
}

/**
    The single-mark tooltip (one series, `tooltipShared(false)`, or a
    side-by-side bar): the default title (the mark's label, unless
    `tooltipConfig` sets one), its x and y values, its `confidence` bounds,
    its colorScale value, then any rows the chart's `tooltipConfig` adds, and a threshold bucket's
    series. A selected mark shows the selection's tooltip instead (see
    `selectionTooltipRows`).
*/
export function renderSingleTooltip(
  viz: VizInstance,
  hover: SharedHover,
  event: SceneEvent,
): void {
  const row = hover.rows[0];
  const selected = selectionTooltipRows(viz, row.datum);
  if (selected) {
    prepareTooltip(viz).arrow(false);
    renderSelectionTooltip(viz, selected, snappedPosition(viz, hover, event));
    return;
  }
  const tip = prepareTooltip(viz)
    .data([row.datum])
    .title(() => viz._drawLabel(row.datum, row.index))
    .footer(singleTooltipFooter(viz))
    .config(
      configPrep.bind(viz as unknown as ConfigPrepHost)(
        viz.schema.tooltipConfig,
      ),
    );
  // Unless `tooltipConfig.chart` is set, the data may give it a chart.
  tip._chartDefault = hoverDefaultChart(viz, row.datum, row.index);
  // A `tbody` accessor resolves against the hovered datum, like any other cell.
  const tbody = tip.tbody();
  const extra =
    typeof tbody === "function" ? tbody(row.datum, row.index) : tbody;
  leadTitleWithSwatch(tip, tooltipSwatch(row, row.shape))
    .tbody([
      ...(viz._tooltipAxisRows === false
        ? []
        : (["x", "y"] as const)
            .filter(
              k => viz._tooltipAxisLabel?.(k, row.datum, row.index) !== null,
            )
            .map(k => axisRow(viz, k, hover))),
      ...(row.projected
        ? []
        : confidenceRows(viz, row.datum, row.index, v =>
            axisValue(viz, other(hover.axis), v),
          )),
      ...outlierRows(viz, row.datum),
      ...colorScaleTooltipRows(viz, row.datum, row.index),
      ...(Array.isArray(extra) ? extra : []),
      // A bucket's chart draws its members in place of these rows.
      ...(chartsBucketMembers(viz, tip.schema.chart, row.datum, row.index)
        ? []
        : thresholdMemberRows(viz, row.datum)),
    ])
    .arrow(false)
    .position(snappedPosition(viz, hover, event))
    .render();
}
