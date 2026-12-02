/**
    Dashboard: one legend for every chart. The dashboard gathers the rows of
    its charts (all of them, or those `legendChart` names) and draws one
    legend of their entries: each row's entry is the value it is colored by
    (its `color`, else its top `groupBy` level), so an entry two charts share
    shows once. It hides the charts' own legends, and joins their link
    group, so clicking or hovering an entry hides, solos, or highlights it in
    every chart, and its colors match theirs.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {isPlainObject, mergeConfig} from "../../fluent.js";
import {constantValue} from "../../utils/constant.js";
import {registerLink, unregisterLink} from "../viz/linkGroup.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {DashboardChild} from "./dashboardCharts.js";
import {dashboardLinkGroup} from "./dashboardLink.js";

/** The field holding each gathered row's legend entry. */
export const ENTRY_KEY = "__d3plusLegendEntry";

/** The field holding each gathered row's id in its own chart. */
export const ID_KEY = "__d3plusLegendId";

/** The style keys the dashboard takes from its charts when they set them. */
export const STYLE_KEYS = [
  "legendConfig",
  "legendTooltip",
  "shape",
  "shapeConfig",
] as const;

type RowFn = (d: DataPoint, i: number) => unknown;

/** What the shared legend keeps between renders. */
export interface DashboardLegendState {
  /** The charts whose entries the legend holds. */
  sources: DashboardChild[];
  /** What the gathered rows were made from, so they are made again only once it changes. */
  signature: unknown[];
  /** The style values the dashboard last wrote, to tell them from the user's own. */
  written: Record<string, unknown>;
  /** The user's own style values on the dashboard. */
  own: Record<string, unknown>;
  /** The entries the legend's rows hold (see `entryKey`). */
  shown?: Set<string>;
  /** Entries a dashboard this one is nested in already shows (see `entryKey`), which this one leaves out. */
  covered?: Set<string>;
}

/** The dashboard, as the shared legend reads and writes it. */
export type LegendHost = Viz & {
  _dashboard: {children: DashboardChild[]; legend: DashboardLegendState};
  _linkBy?: RowFn;
};

/** An entry's value as text, for telling entries apart across dashboards. */
export function entryKey(value: unknown): string {
  return value instanceof Date ? `${+value}` : `${value}`;
}

/** Orders legend entries by their text, the same way in every dashboard. */
export function entrySort(a: DataPoint, b: DataPoint): number {
  return entryKey(a[ENTRY_KEY]).localeCompare(entryKey(b[ENTRY_KEY]));
}

/** A new, empty shared legend state. */
export function legendState(): DashboardLegendState {
  return {sources: [], signature: [], written: {}, own: {}};
}

/** Whether a `legend` value never shows a legend (`false`, or a constant false). */
export function legendOff(value: unknown): boolean {
  if (value === false) return true;
  const constant = constantValue(value);
  return !!constant && !constant.value;
}

/** Whether a config object sets `legend`. */
function setsLegend(config: unknown): boolean {
  return !!config && typeof config === "object" && "legend" in config;
}

/** Whether a chart is itself a dashboard. */
function isDashboard(chart: unknown): boolean {
  return !!chart && typeof chart === "object" && "_dashboard" in chart;
}

/**
    The parts of `value` that differ from `base`: plain objects compared key
    by key at every depth, anything else by identity. Undefined when nothing
    differs.
*/
export function userSet(value: unknown, base: unknown): unknown {
  if (isPlainObject(value) && isPlainObject(base)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      const diff = userSet(value[key], base[key]);
      if (diff !== undefined) out[key] = diff;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return value === base ? undefined : value;
}

/**
    One style value from what each chart set (`sets`, in reading order) over
    the dashboard's default: an object merges key by key with the earlier
    chart winning where two set the same key; anything else is the first
    chart's. The dashboard's own (`own`) wins over every chart's.
*/
export function combineStyle(
  base: unknown,
  sets: unknown[],
  own: unknown,
): unknown {
  const given = sets.filter(v => v !== undefined);
  if (isPlainObject(base)) {
    let out = mergeConfig(base, {});
    for (const v of given.slice().reverse())
      if (isPlainObject(v)) out = mergeConfig(out, v);
    return isPlainObject(own) ? mergeConfig(out, own) : out;
  }
  return own !== undefined ? own : given.length ? given[0] : base;
}

/**
    The value each of a chart's rows is a legend entry for: the chart's
    `color` when the user sets one (a chart's own default color, such as
    KPI's single sparkline color, names no category), else its top
    `groupBy` level.
*/
export function entryAccessor(chart: {
  schema: Record<string, unknown>;
  _defaultConfig?: () => Record<string, unknown>;
}): RowFn {
  const {color, groupBy} = chart.schema;
  const fallback = chart._defaultConfig?.().color;
  if (typeof color === "function" && color !== fallback) return color as RowFn;
  const levels = Array.isArray(groupBy) ? (groupBy as RowFn[]) : [];
  return levels[0] ?? ((d: DataPoint) => d.id);
}

/** A chart's id for each of its rows: its deepest `groupBy` level. */
export function idAccessor(chart: {schema: Record<string, unknown>}): RowFn {
  const levels = Array.isArray(chart.schema.groupBy)
    ? (chart.schema.groupBy as RowFn[])
    : [];
  return levels[levels.length - 1] ?? ((d: DataPoint) => d.id);
}

/** The rows a chart draws from: its data as given, or as loaded when it was given a URL. */
export function chartRows(chart: {_userData?: unknown; _data?: unknown}) {
  if (Array.isArray(chart._userData)) return chart._userData as DataPoint[];
  return Array.isArray(chart._data) ? (chart._data as DataPoint[]) : [];
}

/**
    Every chart's rows, each with its legend entry (`ENTRY_KEY`) and its id
    in its own chart (`ID_KEY`). Rows without an entry are left out.
*/
export function gatherRows(
  charts: {
    schema: Record<string, unknown>;
    _userData?: unknown;
    _data?: unknown;
  }[],
): DataPoint[] {
  const out: DataPoint[] = [];
  for (const chart of charts) {
    const entry = entryAccessor(chart),
      id = idAccessor(chart);
    chartRows(chart).forEach((d, i) => {
      const value = entry(d, i);
      if (value === undefined || value === null) return;
      out.push({
        ...d,
        [ENTRY_KEY]: value,
        [ID_KEY]: id(d, i),
      } as unknown as DataPoint);
    });
  }
  return out;
}

/**
    The charts whose entries the legend holds: those `pick` names (an index
    or a list of indices into `charts`), else every chart whose own legend
    is on. A chart that is itself a dashboard draws its own legend, and a
    chart colored by a `colorScale` is keyed by its colorScale, so neither
    is ever one.
*/
export function legendSources(
  owns: {
    legend: unknown;
    eligible: boolean;
    dashboard: boolean;
    scaled?: boolean;
  }[],
  pick: unknown,
): number[] {
  const picked = (Array.isArray(pick) ? pick : [pick]).filter(
    (i): i is number => typeof i === "number" && !!owns[i],
  );
  const all = owns.map((_, i) => i);
  const chosen = picked.length
    ? picked
    : all.filter(i => owns[i].eligible && !legendOff(owns[i].legend));
  return chosen.filter(i => !owns[i].dashboard && !owns[i].scaled);
}

/** A chart's own `legend`, whether or not the dashboard is standing in for it. */
function ownLegend(child: DashboardChild): unknown {
  return child.ownLegend ? child.ownLegend.value : child.chart.schema.legend;
}

/**
    Takes the style the source charts set (`STYLE_KEYS`) onto the dashboard,
    under any the user set on the dashboard itself.
*/
function adoptStyle(dashboard: LegendHost, sources: Viz[]): void {
  const state = dashboard._dashboard.legend;
  const schema = dashboard.schema as Record<string, unknown>;
  const mine = dashboard._defaultConfig() as Record<string, unknown>;
  for (const key of STYLE_KEYS) {
    if (key in state.written && schema[key] !== state.written[key])
      state.own[key] = schema[key];
    else if (!(key in state.written)) state.own[key] = schema[key];
    const own = userSet(state.own[key], mine[key]);
    const sets = sources.map(chart =>
      userSet(
        chart.schema[key],
        (chart._defaultConfig() as Record<string, unknown>)[key],
      ),
    );
    const value = combineStyle(mine[key], sets, own);
    schema[key] = value;
    state.written[key] = schema[key];
  }
}

/**
    Gives the dashboard the gathered rows of `charts`, less the entries in
    `covered`, when what they are made from has changed. Returns the
    entries the rows hold.
*/
function adoptRows(
  dashboard: LegendHost,
  charts: Viz[],
  covered: Set<string>,
): Set<string> {
  const state = dashboard._dashboard.legend;
  const signature = [
    [...covered].sort().join("\u0000"),
    ...charts.flatMap(chart => [
      chartRows(chart as never),
      entryAccessor(chart),
      idAccessor(chart),
    ]),
  ];
  const same =
    signature.length === state.signature.length &&
    signature.every((v, i) => v === state.signature[i]);
  if (same && state.shown) return state.shown;
  const rows = gatherRows(charts).filter(
    d => !covered.has(entryKey(d[ENTRY_KEY])),
  );
  state.signature = signature;
  state.shown = new Set(rows.map(d => entryKey(d[ENTRY_KEY])));
  dashboard.data(rows);
  return state.shown;
}

/**
    Hides `dashboard`'s charts' own legends (unless their own config or
    `chartConfig` sets `legend`, or the dashboard's `legend` is off; a
    nested dashboard keeps its own) and returns the charts whose entries its
    legend holds, split into charts and nested dashboards.
*/
export function legendCharts(dashboard: LegendHost): {
  charts: DashboardChild[];
  nested: DashboardChild[];
} {
  const on = !legendOff(dashboard.schema.legend);
  const shared = dashboard.schema.chartConfig;
  const children = dashboard._dashboard.children;
  const owns = children.map(child => {
    const pinned = setsLegend(child.config) || setsLegend(shared);
    const nested = isDashboard(child.chart);
    const hide = on && !pinned && !nested;
    if (hide && !child.ownLegend) {
      child.ownLegend = {value: child.chart.schema.legend};
      child.chart.legend(false);
      child.dirty = true;
    } else if (!hide && child.ownLegend) {
      child.chart.legend(child.ownLegend.value as never);
      child.ownLegend = undefined;
      child.dirty = true;
    }
    return {
      legend: ownLegend(child),
      eligible: !pinned,
      dashboard: nested,
      scaled: Boolean(child.chart.schema.colorScale),
    };
  });
  if (!on) return {charts: [], nested: []};
  const picked = legendSources(owns, dashboard.schema.legendChart);
  return {
    charts: picked.map(i => children[i]),
    nested: nestedSources(owns, dashboard.schema.legendChart).map(
      i => children[i],
    ),
  };
}

/**
    The nested dashboards whose charts a legend gathers too: those `pick`
    names, else every nested dashboard whose own legend is on.
*/
export function nestedSources(
  owns: {legend: unknown; dashboard: boolean}[],
  pick: unknown,
): number[] {
  const picked = (Array.isArray(pick) ? pick : [pick]).filter(
    (i): i is number => typeof i === "number" && !!owns[i],
  );
  const pool = picked.length ? picked : owns.map((_, i) => i);
  return pool.filter(i => owns[i].dashboard && !legendOff(owns[i].legend));
}

/**
    Every chart whose entries `dashboard`'s legend gathers: its own legend
    charts and, through each nested dashboard it gathers from, that
    dashboard's (readied first by `prepare`), at any depth.
*/
export function treeCharts(
  dashboard: LegendHost,
  prepare: (nested: LegendHost) => void,
): Viz[] {
  const {charts, nested} = legendCharts(dashboard);
  return [
    ...charts.map(c => c.chart),
    ...nested.flatMap(n => {
      const inner = n.chart as unknown as LegendHost;
      prepare(inner);
      return treeCharts(inner, prepare);
    }),
  ];
}

/**
    Readies the shared legend for a render: hides the charts' own legends,
    gathers the rows of every chart its legend holds (a nested dashboard's
    included) less the entries a dashboard it sits in already shows, takes
    the style those charts set, tells each nested dashboard which entries it
    needn't repeat, and joins the charts' link group, matching rows on their
    entry and on their chart's id. `prepare` readies a nested dashboard's
    charts before their rows are read.
*/
export function syncDashboardLegend(
  dashboard: LegendHost,
  prepare: (nested: LegendHost) => void = () => undefined,
): void {
  const state = dashboard._dashboard.legend;
  const charts = treeCharts(dashboard, prepare);
  state.sources = legendCharts(dashboard).charts;
  const covered = state.covered ?? new Set<string>();
  const shown = adoptRows(dashboard, charts, covered);
  adoptStyle(dashboard, charts);
  for (const child of dashboard._dashboard.children)
    if (isDashboard(child.chart))
      (child.chart as unknown as LegendHost)._dashboard.legend.covered =
        new Set([...covered, ...shown]);
  dashboard._linkBy = (d: DataPoint) => [d[ENTRY_KEY], d[ID_KEY]];
  const group = dashboardLinkGroup(dashboard.schema.link);
  if (group && charts.length && dashboard._linkGroup !== group)
    registerLink(dashboard as unknown as VizInstance);
  else if (!group || !charts.length)
    unregisterLink(dashboard as unknown as VizInstance);
}

/**
    Sets up the dashboard to draw its gathered rows as legend entries:
    grouped by entry, then by each chart's id, colored by entry, and sorted
    by entry (so the dashboards in one tree list entries alike), with the
    legend shown by `dashboardLegendRule`.
*/
export function legendGrouping(dashboard: {
  groupBy(_: string[]): unknown;
  color(_: string): unknown;
  legendSort(_: (a: DataPoint, b: DataPoint) => number): unknown;
  legend(_: LegendRule): unknown;
}): void {
  dashboard.groupBy([ENTRY_KEY, ID_KEY]);
  dashboard.color(ENTRY_KEY);
  dashboard.legendSort(entrySort);
  dashboard.legend(dashboardLegendRule);
}

/** A legend rule: whether the legend shows, given its entries. */
type LegendRule = (this: unknown, config: unknown, arr: DataPoint[]) => unknown;

/**
    The dashboard's `legend` rule: the chart default (two or more entries),
    except that a dashboard nested in one whose legend already shows some
    entries shows even a single entry of its own, so every entry in the tree
    is named somewhere.
*/
export function dashboardLegendRule(
  this: unknown,
  config: unknown,
  arr: DataPoint[],
): unknown {
  const viz = this as Partial<LegendHost> & {_defaultLegend?: LegendRule};
  if (viz._dashboard?.legend.covered?.size && arr.length) return true;
  const fallback = viz._defaultLegend;
  return fallback ? fallback.call(viz, config, arr) : arr.length > 1;
}
