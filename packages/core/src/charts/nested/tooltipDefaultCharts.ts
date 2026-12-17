/**
    The default tooltip charts as chart configs (see `tooltipDefaults.ts`):
    a sparkline of a mark's history, and a bar per member or series. Each is
    small and bare: no axis titles, few ticks, values in the chart's own
    format.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import type {VizInstance} from "../viz/vizTypes.js";
import {sourceRow} from "./rowsBehind.js";
import {cachedTooltipDefault, legendDefault} from "./tooltipDefaults.js";
import type {
  DefaultBar,
  HistoryPoint,
  TooltipDefault,
} from "./tooltipDefaults.js";

/** A sparkline's height, in pixels. */
export const SPARKLINE_HEIGHT = 90;

/** A default bar chart's height per bar, in pixels. */
export const BAR_ROW_HEIGHT = 22;

/** The fewest rows of bars a default bar chart's height makes room for. */
const MIN_BAR_ROWS = 3;

/** The longest member or series name a bar's label shows whole, in characters. */
const LABEL_LENGTH = 18;

/** The opacity of the fill under a sparkline's line. */
const SPARKLINE_FILL_OPACITY = 0.15;

/** The opacity of the bars beside the hovered series'. */
const OTHER_SERIES_OPACITY = 0.4;

/** A default chart, ready to draw: its chart, config, rows, and what identifies it. */
export interface DefaultChartDraw {
  /** The registered name of the chart it draws. */
  type: "LinePlot" | "BarChart";
  config: Record<string, unknown>;
  data: DataPoint[];
  height: number;
  /** A line of text under the chart ("+ 3 more"), if any. */
  note?: string;
  /** What identifies it: the same key draws the same chart. */
  key: unknown[];
}

/** An axis that draws no title, gridlines, tick marks, or axis line. */
const bareAxis = {
  title: false,
  gridConfig: {"stroke-width": 0},
  barConfig: {"stroke-width": 0},
  tickSize: 0,
};

/** What keeps a Plot this small drawing its axes. */
const smallPlot = {discreteCutoff: 0, xCutoff: 0, yCutoff: 0};

/** `text` cut to `LABEL_LENGTH` characters, with an ellipsis when cut. */
export function shortLabel(text: string): string {
  return text.length > LABEL_LENGTH
    ? `${text.slice(0, LABEL_LENGTH - 1).trimEnd()}\u2026`
    : text;
}

/**
    The fill under a sparkline's `line`: one area per run of periods with a
    value (`fill-0`, `fill-1`, …), so a gap breaks the fill as it does the
    line.
*/
function fillRuns(line: DataPoint[]): DataPoint[] {
  let run = 0;
  const fill: DataPoint[] = [];
  line.forEach((d, k) => {
    if (d.value === null) {
      if (k && line[k - 1].value !== null) run++;
      return;
    }
    fill.push({...d, id: `fill-${run}`});
  });
  return fill;
}

/**
    The sparkline of `points`: a line in the mark's color over a light fill
    of it, with a dot at the shown period, its first and last periods below
    it, and its least and greatest values beside it. A period without a
    value (`NaN`) is a gap in the line.
*/
export function sparklineDraw(
  points: HistoryPoint[],
  format: (v: number) => string,
): Omit<DefaultChartDraw, "key"> {
  const values = points.map(p => p.value).filter(Number.isFinite);
  const gaps = values.length < points.length;
  const lo = Math.min(...values),
    hi = Math.max(...values);
  // Room below the least value and above the greatest keeps their labels
  // clear of the period labels and the chart's top.
  const span = hi - lo || Math.abs(hi) * 0.1 || 1;
  const ends = [points[0].period, points[points.length - 1].period];
  const line = points.map(
    p =>
      ({
        id: "history",
        period: p.period,
        value: Number.isFinite(p.value) ? p.value : null,
        current: p.current,
      }) as unknown as DataPoint,
  );
  return {
    type: "LinePlot",
    height: SPARKLINE_HEIGHT,
    data: [...fillRuns(line), ...line],
    config: {
      ...smallPlot,
      groupBy: "id",
      x: "period",
      y: "value",
      shape: (d: DataPoint) => (d.id === "history" ? "Line" : "Area"),
      ...(gaps ? {connectGaps: false} : {}),
      lineMarkers: true,
      lineMarkerConfig: {r: (d: DataPoint) => (d.current ? 3.5 : 0)},
      shapeConfig: {
        Area: {
          curve: "linear",
          fillOpacity: SPARKLINE_FILL_OPACITY,
          strokeWidth: 0,
        },
        Line: {curve: "linear", strokeWidth: 2},
      },
      xConfig: {...bareAxis, scale: "time", ticks: ends, labels: ends},
      yConfig: {
        ...bareAxis,
        domain: [lo - span * 0.25, hi + span * 0.1],
        rounding: "none",
        ticks: lo === hi ? [lo] : [lo, hi],
        labels: lo === hi ? [lo] : [lo, hi],
        tickFormat: format,
      },
    },
  };
}

/**
    Horizontal bars for `bars`, largest at the top, each in its own color
    (or the hovered mark's), named beside its bar with its value. With a
    current bar (the hovered series), the others are lighter and its name
    is bold.
*/
export function barsDraw(
  bars: DefaultBar[],
  format: (v: number) => string,
): Omit<DefaultChartDraw, "key"> {
  const data: DataPoint[] = bars.map((b, k) => ({
    id: `bar${k}`,
    rank: k,
    value: b.value,
    ...(b.color ? {color: b.color} : {}),
    ...(b.current ? {current: true} : {}),
  }));
  const current = new Set<string>(
    bars.flatMap((b, k) => (b.current ? [`bar${k}`] : [])),
  );
  const names = new Map(
    bars.map((b, k) => [
      `bar${k}`,
      `${shortLabel(b.label)} ${format(b.value)}`,
    ]),
  );
  return {
    type: "BarChart",
    height: Math.max(MIN_BAR_ROWS, bars.length) * BAR_ROW_HEIGHT,
    data,
    config: {
      ...smallPlot,
      groupBy: "id",
      discrete: "y",
      x: "value",
      y: "id",
      ySort: (a: DataPoint, b: DataPoint) =>
        (b.rank as number) - (a.rank as number),
      ...(bars.some(b => b.color)
        ? {color: (d: DataPoint) => d.color as string}
        : {}),
      shapeConfig: current.size
        ? {
            label: false,
            opacity: (d: DataPoint) => (d.current ? 1 : OTHER_SERIES_OPACITY),
          }
        : {label: false},
      xConfig: {...bareAxis, labels: [], ticks: []},
      yConfig: {
        ...bareAxis,
        tickFormat: (id: string) => names.get(id) ?? id,
        shapeConfig: {
          labelConfig: {
            fontSize: 11,
            padding: 0,
            ...(current.size
              ? {
                  fontWeight: (d: DataPoint) =>
                    current.has(`${d.id}`) ? 700 : 400,
                }
              : {}),
          },
        },
      },
    },
  };
}

/**
    The chart `def` draws, with the line under it ("+ {0} more", through
    `translate`) when it leaves members or series out.
    @param def The default.
    @param d The hovered row, which identifies the chart with its rows.
    @param translate The chart's translator.
*/
export function defaultChartDraw(
  def: TooltipDefault,
  d: unknown,
  translate: (text: string, locale?: string, ...args: unknown[]) => string,
): DefaultChartDraw {
  const format = def.measure.format;
  const drawn =
    def.kind === "sparkline"
      ? sparklineDraw(def.points, format)
      : barsDraw(def.bars, format);
  const note =
    def.kind !== "sparkline" && def.more > 0
      ? translate("+ {0} more", undefined, def.more)
      : undefined;
  return {
    ...drawn,
    ...(note ? {note} : {}),
    key: [def.kind, d, ...def.rows],
  };
}

/**
    The default chart a hovered mark's tooltip shows when its
    `tooltipConfig.chart` is unset, worked out only when the tooltip asks.
    @param viz The chart.
    @param d The hovered row.
    @param i Its index.
*/
export function hoverDefaultChart(
  viz: VizInstance,
  d: unknown,
  i: number,
): () => DefaultChartDraw | undefined {
  return () => {
    const def = cachedTooltipDefault(viz, d, i);
    return def
      ? defaultChartDraw(def, sourceRow(d), viz.schema.translate)
      : undefined;
  };
}

/**
    The default chart a hovered legend entry's tooltip shows when its
    `tooltipConfig.chart` is unset: the entry's history beside a timeline
    showing one period (see `legendDefault`), worked out only when asked.
    @param viz The chart.
    @param d The hovered entry's row.
    @param i Its index.
*/
export function hoverLegendChart(
  viz: VizInstance,
  d: unknown,
  i: number,
): () => DefaultChartDraw | undefined {
  return () => {
    const def = cachedTooltipDefault(viz, d, i, legendDefault);
    return def
      ? defaultChartDraw(def, sourceRow(d), viz.schema.translate)
      : undefined;
  };
}
