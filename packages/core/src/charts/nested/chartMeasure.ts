/**
    A chart's main measure: the value its marks are sized, placed, or
    colored by, which the default tooltip charts plot (see
    `tooltipDefaults.ts`), and the formatter the chart shows it with.

    @module
*/
import type {DataPoint} from "@d3plus/data";
import {formatAbbreviate} from "@d3plus/format";

import {colorScaleValueFormat} from "../../components/ColorScale/bivariateRender.js";
import {binMeasure} from "../Hexbin/binning.js";
import {hexbinMeta, hexbinSettings} from "../Hexbin/settings.js";
import {vizDiscrete} from "../viz/discrete.js";
import type {VizInstance} from "../viz/vizTypes.js";

/**
    Where a chart keeps its measure: a schema accessor (`sum`, `value`,
    `colorScale`, `y`), the `size` accessor, the continuous axis of a Plot,
    what a Hexbin bin measures (`bin`, its `binValue`), or `false` for a
    chart with none.
*/
export type MeasureField =
  "sum" | "value" | "colorScale" | "size" | "y" | "plot" | "bin" | false;

/**
    Each chart's measure, by chart name. A chart not listed takes its
    nearest listed base class's (a Donut a Pie's, a BarChart a Plot's).
*/
export const MEASURE_FIELDS: Record<string, MeasureField> = {
  Alluvial: "value",
  ArcDiagram: "size",
  Bullet: "value",
  Calendar: "colorScale",
  Chord: "value",
  Dashboard: false,
  DensityPlot: false,
  Funnel: "value",
  Gantt: false,
  Gauge: "value",
  Geomap: "colorScale",
  Hexbin: "bin",
  Histogram: false,
  HorizonChart: false,
  Icicle: "sum",
  KPI: false,
  Matrix: "colorScale",
  Network: "size",
  Pack: "sum",
  ParallelCoordinates: false,
  Pie: "value",
  Plot: "plot",
  PolarArea: "value",
  Priestley: false,
  Radar: "value",
  RadialBar: "value",
  RadialLine: "y",
  RadialMatrix: "colorScale",
  Ridgeline: false,
  Rings: "size",
  Sankey: "value",
  ScatterMatrix: false,
  Sunburst: "sum",
  Table: false,
  Tree: false,
  Treemap: "sum",
  Venn: "value",
  Violin: false,
  Waffle: "sum",
  WordCloud: "size",
};

/** A chart's measure: how to read it from a row, and how to show it. */
export interface ChartMeasure {
  field: Exclude<MeasureField, false>;
  /** The measure of a row (a merged one included). */
  value: (d: DataPoint, i: number) => number;
  /** The measure of a group of raw rows, when it isn't their merged row's. */
  rows?: (rows: DataPoint[]) => number;
  /** A value as the chart shows it. */
  format: (v: number) => string;
  /** The Plot axis it is plotted on, for a Plot. */
  axis?: "x" | "y";
}

type ChartClass = {_displayName?: string} & object;

/** Where `viz` keeps its measure: its class's entry in `MEASURE_FIELDS`, else its nearest base class's. */
export function measureField(viz: object): MeasureField | undefined {
  let ctor = (viz as {constructor?: ChartClass})
    .constructor as ChartClass | null;
  while (ctor) {
    if (Object.prototype.hasOwnProperty.call(ctor, "_displayName")) {
      const name = ctor._displayName as string;
      if (name in MEASURE_FIELDS) return MEASURE_FIELDS[name];
    }
    ctor = Object.getPrototypeOf(ctor) as ChartClass | null;
  }
  return undefined;
}

type Accessor = (d: DataPoint, i: number) => unknown;

/** `value` as an accessor, if it is one. */
const asAccessor = (value: unknown): Accessor | undefined =>
  typeof value === "function" ? (value as Accessor) : undefined;

/** The accessor `field` names on `viz`, and the Plot axis it plots on. */
function measureAccessor(
  viz: VizInstance,
  field: Exclude<MeasureField, false | "bin">,
): {read?: Accessor; axis?: "x" | "y"} {
  const schema = viz.schema as Record<string, unknown>;
  if (field === "plot") {
    const axis = vizDiscrete(viz) === "y" ? "x" : "y";
    return {read: asAccessor(viz[`_${axis}`]), axis};
  }
  if (field === "size") return {read: asAccessor(viz._size)};
  return {read: asAccessor(schema[field])};
}

/** The formatter `viz` shows its `field` values with. */
function measureFormat(
  viz: VizInstance,
  field: Exclude<MeasureField, false | "bin">,
): (v: number) => string {
  const locale = viz.schema.locale as string;
  if (field === "plot" && viz._thresholdMemberFormat)
    return viz._thresholdMemberFormat;
  if (field === "colorScale" && viz._colorScaleClass) {
    const cs = viz._colorScaleClass;
    const read = cs.schema.value as Accessor;
    const values = (cs._data ?? [])
      .map((row: DataPoint, k: number) => read(row, k))
      .filter((v: unknown): v is number => typeof v === "number");
    return colorScaleValueFormat(cs, values);
  }
  const own = asAccessor((viz.schema as Record<string, unknown>).valueFormat);
  if (own) return v => `${(own as unknown as (v: number) => unknown)(v)}`;
  return v => formatAbbreviate(v, locale);
}

/**
    `viz`'s main measure (see `MEASURE_FIELDS`), or undefined for a chart
    with none, or whose measure isn't set (a Geomap without a `colorScale`).
    @param viz The chart.
*/
export function chartMeasure(viz: VizInstance): ChartMeasure | undefined {
  const field = measureField(viz);
  if (!field) return undefined;
  if (field === "bin") {
    const {agg, weight} = hexbinSettings(viz);
    return {
      field,
      value: d => {
        const meta = hexbinMeta(d);
        return meta?.kind === "bin" ? meta.value : NaN;
      },
      rows: rows =>
        binMeasure(
          rows.map((row, i) => ({
            x: 0,
            y: 0,
            row,
            weight: weight ? Number(weight(row, i)) : undefined,
          })),
          agg,
        ),
      // A bin's value is what its color shows.
      format: measureFormat(viz, "colorScale"),
    };
  }
  const {read, axis} = measureAccessor(viz, field);
  if (!read) return undefined;
  return {
    field,
    value: (d, i) => {
      const v = read(d, i);
      return typeof v === "number"
        ? v
        : v === null || v === undefined || v === ""
          ? NaN
          : Number(v);
    },
    format: measureFormat(viz, field),
    ...(axis ? {axis} : {}),
  };
}
