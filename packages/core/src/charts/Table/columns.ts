/**
    A Table's `columns`, read: each column's type, header, value, format,
    alignment, and type-specific settings, with defaults filled in. Columns
    the user gives none of are read from the data: the rows' labels, then
    each numeric field.

    @module
*/
import type {DataPoint} from "@d3plus/data";
import {formatAbbreviate} from "@d3plus/format";

import {isPlainObject} from "../../fluent.js";
import {fieldAccessor, fieldNameOf} from "../../utils/fieldAccessor.js";
import {isInternalKey} from "../features/shareKey.js";
import type {SparklineType} from "../KPI/tileLayout.js";
import {distributionType} from "../nested/microCharts.js";
import type {DistributionType} from "../nested/microCharts.js";
import {nestedChartSpec} from "../nested/nestedChart.js";
import type {NestedChartSpec} from "../nested/nestedChart.js";

type RowFn = (d: DataPoint, i: number) => unknown;

/** What a column's cells draw. */
export type TableColumnType =
  "text" | "number" | "bar" | "sparkline" | "distribution" | "chart";

const TYPES: TableColumnType[] = [
  "text",
  "number",
  "bar",
  "sparkline",
  "distribution",
  "chart",
];

/** Where a cell's text sits in its cell. */
export type TableAlign = "left" | "center" | "right";

/** A column, read: what `tableColumns` gives the layout and the cells. */
export interface TableColumn {
  /** The column's place in the table, from 0. */
  index: number;
  type: TableColumnType;
  /** The header's text. */
  label: string;
  /**
      The cell's value: read from the drawn row for text, number, and bar
      columns, and from each raw row behind it for sparkline and
      distribution columns.
  */
  value: RowFn;
  /** The value as text. */
  format: (value: unknown, d: DataPoint, i: number) => string;
  align: TableAlign;
  /** A fixed width, in pixels. */
  width?: number;
  /** Whether a header click sorts by it. */
  sortable: boolean;
  /** The user's own order for the column's sort. */
  compare?: (a: DataPoint, b: DataPoint) => number;
  /** A sparkline's order: what sorts its points (the chart's `time` by default). */
  x?: RowFn;
  sparkline: SparklineType;
  distribution: DistributionType;
  /** A chart column's chart. */
  chart?: NestedChartSpec;
  /** The column's config as given, which a chart cell's chart is kept for. */
  source: unknown;
  /** The marks' color, in place of the row's. */
  color?: RowFn;
  /** A bar or distribution column's extent, in place of the one its values span. */
  domain?: [number, number];
}

/** A data key or accessor read as a row accessor. */
function rowAccessor(value: unknown): RowFn | undefined {
  if (typeof value === "function") return value as RowFn;
  if (typeof value === "string" && value) return fieldAccessor(value) as RowFn;
  return undefined;
}

/** A value as cell text: lists joined, nothing for nothing. */
export function valueText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(valueText).join(", ");
  if (value instanceof Date) return value.toLocaleDateString();
  return `${value}`;
}

/** A number for a cell: the value, or `NaN` when it doesn't read as one. */
export function cellNumber(value: unknown): number {
  if (value === null || value === undefined || value === "") return NaN;
  return typeof value === "number" ? value : Number(value);
}

/** Whether a column type draws from the raw rows behind each row. */
export const readsRawRows = (type: TableColumnType): boolean =>
  type === "sparkline" || type === "distribution";

/** A `[min, max]` pair of finite numbers, else undefined. */
function domainOf(value: unknown): [number, number] | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const [lo, hi] = value.map(Number);
  return Number.isFinite(lo) && Number.isFinite(hi) ? [lo, hi] : undefined;
}

/** What a Table's columns read from the chart. */
export interface ColumnHost {
  locale: string;
  /** The chart's `time` accessor, a sparkline's default order. */
  time?: RowFn;
  /** The rows' label, the default first column's value. */
  label: RowFn;
  /** The default first column's header. */
  labelHeader: string;
}

/**
    One column, read from its config (an object, or a data key for a text or
    number column).
    @param config The column's config.
    @param index Its place in the table.
    @param host What it reads from the chart.
    @param sample A drawn row, which a column without a `type` is typed by.
*/
export function tableColumn(
  config: unknown,
  index: number,
  host: ColumnHost,
  sample?: DataPoint,
): TableColumn {
  const c: Record<string, unknown> =
    typeof config === "string" || typeof config === "function"
      ? {value: config}
      : isPlainObject(config)
        ? config
        : {};
  const chart = nestedChartSpec(c.chart);
  const value = rowAccessor(c.value) ?? (() => undefined);
  const key = typeof c.value === "string" ? c.value : undefined;
  const given = TYPES.includes(c.type as TableColumnType)
    ? (c.type as TableColumnType)
    : undefined;
  const type: TableColumnType =
    given ??
    (chart
      ? "chart"
      : sample && typeof value(sample, 0) === "number"
        ? "number"
        : "text");
  const numeric = type === "number" || type === "bar";
  const userFormat =
    typeof c.format === "function"
      ? (c.format as (v: unknown, d: DataPoint, i: number) => unknown)
      : undefined;
  const format = (v: unknown, d: DataPoint, i: number): string => {
    if (userFormat) return valueText(userFormat(v, d, i));
    if (numeric) {
      const n = cellNumber(v);
      return Number.isFinite(n) ? formatAbbreviate(n, host.locale) : "";
    }
    return valueText(v);
  };
  const align =
    c.align === "left" || c.align === "center" || c.align === "right"
      ? c.align
      : type === "number"
        ? "right"
        : "left";
  const width = Number(c.width);
  return {
    index,
    type,
    label: typeof c.label === "string" ? c.label : (key ?? ""),
    value,
    format,
    align,
    width: typeof c.width === "number" && width > 0 ? width : undefined,
    sortable:
      typeof c.sort === "function" || (c.sort !== false && type !== "chart"),
    compare:
      typeof c.sort === "function"
        ? (c.sort as (a: DataPoint, b: DataPoint) => number)
        : undefined,
    x: rowAccessor(c.x) ?? host.time,
    sparkline:
      c.sparkline === "area" || c.sparkline === "bar" ? c.sparkline : "line",
    distribution: distributionType(c.distribution),
    chart: type === "chart" ? chart : undefined,
    color:
      typeof c.color === "string"
        ? () => c.color
        : typeof c.color === "function"
          ? (c.color as RowFn)
          : undefined,
    domain: domainOf(c.domain),
    source: config,
  };
}

/**
    The columns a Table shows without `columns`: the rows' labels, then a
    number column for each numeric field of the first row that isn't one of
    `skip` (the chart's groupBy and time keys) or a key d3plus adds.
*/
export function defaultColumns(
  host: ColumnHost,
  sample: DataPoint | undefined,
  skip: string[],
): TableColumn[] {
  const label = tableColumn(
    {label: host.labelHeader, value: host.label, type: "text"},
    0,
    host,
  );
  if (!sample) return [label];
  const numbers = Object.keys(sample).filter(
    key =>
      !skip.includes(key) &&
      !isInternalKey(key) &&
      typeof sample[key] === "number",
  );
  return [
    label,
    ...numbers.map((key, k) =>
      tableColumn({value: key, type: "number"}, k + 1, host),
    ),
  ];
}

/** The data keys a set of accessors (or raw keys) were made from. */
export function accessorKeys(values: unknown[]): string[] {
  return values.flatMap(v => {
    if (typeof v === "string") return [v];
    const name = fieldNameOf(v);
    return name ? [name] : [];
  });
}

/**
    The table's columns: `columns` read one by one, or the default ones
    (see `defaultColumns`) when it lists none.
*/
export function tableColumns(
  columns: unknown,
  host: ColumnHost,
  sample: DataPoint | undefined,
  skip: string[],
): TableColumn[] {
  const list = Array.isArray(columns) ? columns : [];
  return list.length
    ? list.map((c, k) => tableColumn(c, k, host, sample))
    : defaultColumns(host, sample, skip);
}
