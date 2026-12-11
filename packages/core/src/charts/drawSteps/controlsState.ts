/**
    What a chart's `controls` hold and do: each control's current value, the
    config its value merges into the chart, and the row filter the controls
    add on top of the chart's own `filter`.

    A control's `filter` never replaces the chart's `filter` (nor the one a
    drill-down sets): every control's filter applies on top of it, so a row
    shows only when it passes them all, and a checkbox's checked options'
    filters keep the rows that pass any of them. Every other key merges into
    the chart's config with `config()`; a key a checkbox option set goes back
    to its earlier value once no checked option sets it. On a Dashboard, a
    control's `chartConfig` applies over each chart's own config (see
    `applyChartConfig`), so the reader's latest choice wins.

    Every change goes on the chart's Back history and is announced through
    its keyboard navigation's live region (see `controlsAnnounce.ts`).

    @module
*/

import type {DataPoint} from "@d3plus/data";

import {mergeConfig} from "../../fluent.js";
import {isControlsEntry} from "../viz/history.js";
import type {HistoryEntry, VizInstance} from "../viz/vizTypes.js";
import {announceControl} from "./controlsAnnounce.js";
import {
  isTimeIntervalControl,
  timeIntervalControl,
} from "./timeIntervalControl.js";
import type {
  ChartControl,
  ControlOption,
  ControlPosition,
  ControlValue,
} from "./controlsTypes.js";

/** A config patch. */
export type ControlPatch = Record<string, unknown>;

/** A row filter. */
export type RowFilter = (d: DataPoint, i: number) => boolean;

/** A chart's controls state (see `syncControls`). */
export interface ControlsState {
  /** The `controls` list the state was set up from. */
  source: unknown;
  /** Each control's current value. */
  values: ControlValue[];
  /** Each control's row filter for its current value. */
  filters: (RowFilter | undefined)[];
  /** Each checkbox's keys, as they were before its options first set them. */
  saved: ControlPatch[];
  /** On a Dashboard, each control's `chartConfig` for its current value. */
  charts: (ControlPatch | undefined)[];
}

/** The parts of a chart the controls read and write. */
export type ControlsHost = Pick<VizInstance, "schema"> &
  Partial<
    Pick<
      VizInstance,
      | "_controls"
      | "_controlsFilter"
      | "_inheritedControlsFilter"
      | "_controlsChartConfig"
      | "_keyboardNav"
      | "_ssr"
    >
  > & {
    config?: (patch: ControlPatch) => unknown;
    render?: () => unknown;
    _history?: HistoryEntry[];
    _dashboard?: {
      children?: {chart: Partial<Pick<VizInstance, "_keyboardNav">>}[];
    };
  };

const TYPES = new Set(["buttons", "select", "checkbox", "slider", "text"]);
const POSITIONS = new Set(["menu", "top-left", "top-right"]);

/**
    The chart's controls: the entries of `controls` that name a known
    `type`, then the `timeInterval` switcher (see `timeIntervalControl`).
*/
export function chartControls(
  viz: Pick<VizInstance, "schema">,
): ChartControl[] {
  const list = viz.schema.controls as unknown;
  const own = Array.isArray(list)
    ? list.filter(
        (c): c is ChartControl =>
          Boolean(c) && typeof c === "object" && TYPES.has(c.type),
      )
    : [];
  const switcher = timeIntervalControl(viz as VizInstance);
  return switcher ? [...own, switcher] : own;
}

/** Where a control shows: its own `position`, else `controlsConfig.position`, else the menu. */
export function controlPosition(
  viz: Pick<VizInstance, "schema">,
  control: ChartControl,
): ControlPosition {
  const config = viz.schema.controlsConfig as {position?: unknown} | undefined;
  for (const value of [control.position, config?.position])
    if (typeof value === "string" && POSITIONS.has(value))
      return value as ControlPosition;
  return "menu";
}

/** The indices (into `chartControls`) of the controls that show at `position`; none in a server render. */
export function placedControls(
  viz: Pick<VizInstance, "schema"> & Partial<Pick<VizInstance, "_ssr">>,
  position: ControlPosition,
): number[] {
  if (viz._ssr) return [];
  return chartControls(viz).flatMap((control, i) =>
    controlPosition(viz, control) === position ? [i] : [],
  );
}

/** What a control's `value` names an option by: its `value`, else its `label`. */
export function optionKey(option: ControlOption): string | number {
  return option.value ?? option.label;
}

/** Whether `value` names `option` (a number matches its text too, as a `<select>` reports it). */
function names(option: ControlOption, value: unknown): boolean {
  const key = optionKey(option);
  return key === value || `${key}` === `${value}`;
}

/** A slider's range and step, with their defaults. */
export function sliderRange(control: ChartControl): {
  min: number;
  max: number;
  step: number;
} {
  const slider = control.type === "slider" ? control : undefined;
  const min = Number.isFinite(slider?.min) ? Number(slider?.min) : 0;
  const max = Number.isFinite(slider?.max) ? Number(slider?.max) : 100;
  const step =
    Number.isFinite(slider?.step) && Number(slider?.step) > 0
      ? Number(slider?.step)
      : 1;
  return {min, max: Math.max(min, max), step};
}

/**
    A value for `control`, made valid: an option's key (the first option's
    when `value` names none), the keys of the options a checkbox's `value`
    names, a number within a slider's range (its `min` when not a number), or
    text.
    @param control The control.
    @param value The value asked for.
*/
export function controlValue(
  control: ChartControl,
  value: unknown,
): ControlValue {
  if (control.type === "checkbox") {
    const asked = Array.isArray(value) ? value : value == null ? [] : [value];
    return (control.options || [])
      .filter(option => asked.some(v => names(option, v)))
      .map(optionKey);
  }
  if (control.type === "slider") {
    const {min, max} = sliderRange(control);
    const n = typeof value === "string" ? Number(value) : value;
    return typeof n === "number" && Number.isFinite(n)
      ? Math.min(max, Math.max(min, n))
      : min;
  }
  if (control.type === "text") return value == null ? "" : `${value}`;
  const options = control.options || [];
  const option = options.find(o => names(o, value)) ?? options[0];
  return option ? optionKey(option) : "";
}

/** A control's value before anyone changes it: its `value` (see `controlValue`). */
export function initialControlValue(control: ChartControl): ControlValue {
  return controlValue(control, control.value);
}

/** Whether a row passes every filter, or any, of a list; undefined when the list has none. */
export function combineFilters(
  filters: (RowFilter | undefined)[],
  mode: "all" | "any",
): RowFilter | undefined {
  const list = filters.filter((f): f is RowFilter => typeof f === "function");
  if (!list.length) return undefined;
  if (list.length === 1) return list[0];
  return mode === "all"
    ? (d, i) => list.every(f => f(d, i))
    : (d, i) => list.some(f => f(d, i));
}

/** A patch's `filter` taken out of it, when it is a function. */
function splitFilter(patch: unknown): {
  config: ControlPatch;
  filter?: RowFilter;
} {
  if (!patch || typeof patch !== "object") return {config: {}};
  const {filter, ...config} = patch as ControlPatch;
  return typeof filter === "function"
    ? {config, filter: filter as RowFilter}
    : {config: patch as ControlPatch};
}

/**
    The config a control merges into the chart for a value, and the row
    filter it adds: the chosen option's `config`; a checkbox's checked
    options' configs merged in their order, their filters keeping the rows
    any of them keeps; a slider's or text input's `config(value)`.
    @param control The control.
    @param value Its value.
*/
export function controlPatch(
  control: ChartControl,
  value: ControlValue,
): {config: ControlPatch; filter?: RowFilter} {
  if (control.type === "slider" || control.type === "text") {
    const make = control.config as ((v: unknown) => unknown) | undefined;
    return splitFilter(typeof make === "function" ? make(value) : undefined);
  }
  const options = control.options || [];
  if (control.type !== "checkbox")
    return splitFilter(options.find(o => names(o, value))?.config);
  const checked = Array.isArray(value) ? value : [];
  const parts = options
    .filter(o => checked.some(v => names(o, v)))
    .map(o => splitFilter(o.config));
  return {
    config: parts.reduce<ControlPatch>((t, p) => mergeConfig(t, p.config), {}),
    filter: combineFilters(
      parts.map(p => p.filter),
      "any",
    ),
  };
}

/** The row filter a chart's controls add, with the one a Dashboard passes down to its charts. */
export function controlsRowFilter(
  viz: Partial<
    Pick<VizInstance, "_controlsFilter" | "_inheritedControlsFilter">
  >,
): RowFilter | undefined {
  return combineFilters(
    [viz._controlsFilter, viz._inheritedControlsFilter],
    "all",
  );
}

/** The value a getter returns for `key`, when the chart has one. */
function current(viz: ControlsHost, key: string): unknown {
  const fn = (viz as unknown as Record<string, unknown>)[key];
  return typeof fn === "function" ? (fn as () => unknown).call(viz) : undefined;
}

/**
    Merges control `index`'s config for its current value into the chart: a
    checkbox first puts back the keys its unchecked options set that no
    checked option sets (see `ControlsState.saved`), and saves the ones its
    checked options set for the first time.
*/
function applyControl(
  viz: ControlsHost,
  state: ControlsState,
  index: number,
  control: ChartControl,
): void {
  const patch = controlPatch(control, state.values[index]);
  const {filter} = patch;
  let {config} = patch;
  state.filters[index] = filter;
  if (viz._dashboard) {
    const {chartConfig, ...own} = config;
    state.charts[index] =
      chartConfig && typeof chartConfig === "object"
        ? (chartConfig as ControlPatch)
        : undefined;
    config = own;
  }
  if (control.type === "checkbox") {
    const saved = (state.saved[index] ||= {});
    const restore: ControlPatch = {};
    for (const key of Object.keys(saved))
      if (!(key in config)) {
        restore[key] = saved[key];
        delete saved[key];
      }
    for (const key of Object.keys(config))
      if (!(key in saved)) saved[key] = current(viz, key);
    if (Object.keys(restore).length) viz.config?.(restore);
  }
  if (Object.keys(config).length) viz.config?.(config);
}

/**
    Sets the chart's controls up when its `controls` list is new (or was
    replaced): each control takes its first value (see `initialControlValue`)
    and merges its config into the chart, ready for the coming draw. Runs
    before every render; a no-op while the list is the same.
*/
export function syncControls(viz: ControlsHost): void {
  const source = viz.schema.controls;
  const controls = chartControls(viz);
  if (viz._controls && viz._controls.source === source) {
    syncSwitchers(viz._controls, controls);
    return;
  }
  const state: ControlsState = {
    source,
    values: controls.map(initialControlValue),
    filters: [],
    saved: [],
    charts: [],
  };
  if (viz._controls && viz._history)
    viz._history = viz._history.filter(e => !isControlsEntry(e));
  viz._controls = state;
  controls.forEach((control, i) => applyControl(viz, state, i, control));
  settle(viz, state);
}

/**
    Gives the `timeInterval` switcher (see `timeIntervalControl`), which
    can come and go without `controls` changing, the period the chart
    draws at.
*/
function syncSwitchers(state: ControlsState, controls: ChartControl[]): void {
  controls.forEach((control, i) => {
    if (isTimeIntervalControl(control))
      state.values[i] = initialControlValue(control);
  });
}

/** Combines every control's filter, and on a Dashboard their `chartConfig`s in order. */
function settle(viz: ControlsHost, state: ControlsState): void {
  viz._controlsFilter = combineFilters(state.filters, "all");
  if (!viz._dashboard) return;
  const charts = state.charts.filter((c): c is ControlPatch => Boolean(c));
  viz._controlsChartConfig = charts.length
    ? charts.reduce<ControlPatch>((t, c) => mergeConfig(t, c), {})
    : undefined;
}

/** The control's current value (see `syncControls`), or its first value before the chart has drawn. */
export function currentControlValue(
  viz: ControlsHost,
  index: number,
): ControlValue | undefined {
  const control = chartControls(viz)[index];
  if (!control) return undefined;
  const state = viz._controls;
  return state && state.source === viz.schema.controls
    ? state.values[index]
    : initialControlValue(control);
}

/** The one checkbox option a change toggled, or undefined when it toggled several. */
function toggledOption(
  prev: ControlValue,
  next: ControlValue,
): string | undefined {
  const before = Array.isArray(prev) ? prev.map(String) : [];
  const after = Array.isArray(next) ? next.map(String) : [];
  const changed = [
    ...after.filter(k => !before.includes(k)),
    ...before.filter(k => !after.includes(k)),
  ];
  return changed.length === 1 ? changed[0] : undefined;
}

/**
    Puts a control's earlier value on the Back history. Changes in a row to
    the same control (to the same option, for a checkbox) are one step,
    and a run that ends where it started is dropped.
*/
function recordControl(
  viz: ControlsHost,
  control: ChartControl,
  index: number,
  prev: ControlValue,
  next: ControlValue,
): void {
  const history = (viz._history ??= []);
  const checkbox = control.type === "checkbox";
  const option = checkbox ? toggledOption(prev, next) : undefined;
  const last = history[history.length - 1];
  if (
    last &&
    isControlsEntry(last) &&
    last.index === index &&
    last.option === option &&
    (!checkbox || option !== undefined)
  ) {
    if (JSON.stringify(last.value) === JSON.stringify(next)) history.pop();
    return;
  }
  history.push({
    kind: "controls",
    index,
    ...(option !== undefined ? {option} : {}),
    value: prev,
  });
}

/**
    Gives control `index` a new value (made valid, see `controlValue`),
    merges its config into the chart, announces it, and redraws the chart.
    The value it replaces goes on the Back history, unless `record` is
    false (Back itself putting a value back) or the control sets
    `history: false`. Changes in a row to the same control (the same
    option, for a checkbox) are one Back step, back to the value before the
    first of them, and dropped when they end where they started. A value
    that changes nothing does nothing.
    @param viz The chart.
    @param index The control's index in `controls`.
    @param value Its new value.
    @param record Whether the change goes on the Back history.
*/
export function setControlValue(
  viz: ControlsHost,
  index: number,
  value: unknown,
  record = true,
): void {
  syncControls(viz);
  const state = viz._controls!;
  const control = chartControls(viz)[index];
  if (!control) return;
  const next = controlValue(control, value);
  const prev = state.values[index];
  if (JSON.stringify(prev) === JSON.stringify(next)) return;
  state.values[index] = next;
  applyControl(viz, state, index, control);
  settle(viz, state);
  if (record && control.history !== false)
    recordControl(viz, control, index, prev, next);
  announceControl(viz, control, prev, next);
  viz.render?.();
}

/** Toggles a checkbox option on or off (see `setControlValue`). */
export function toggleControlOption(
  viz: ControlsHost,
  index: number,
  key: string | number,
  checked: boolean,
): void {
  const value = currentControlValue(viz, index);
  const list = Array.isArray(value)
    ? value.filter(v => `${v}` !== `${key}`)
    : [];
  setControlValue(viz, index, checked ? [...list, key] : list);
}

/**
    Passes a Dashboard's controls' filter (with the one passed down to the
    Dashboard itself, when it sits in another) down to one of its charts.
    Returns whether that changed the chart's filter, so it needs a redraw.
    @param parent The Dashboard.
    @param child One of its charts.
*/
export function passControlsFilter(
  parent: Partial<
    Pick<VizInstance, "_controlsFilter" | "_inheritedControlsFilter">
  >,
  child: Partial<Pick<VizInstance, "_inheritedControlsFilter">>,
): boolean {
  const filter = controlsRowFilter(parent);
  if (child._inheritedControlsFilter === filter) return false;
  child._inheritedControlsFilter = filter;
  return true;
}
