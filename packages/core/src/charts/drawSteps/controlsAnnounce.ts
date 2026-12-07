/**
    What the chart's keyboard navigation live region says when a control
    changes: the control's label and its new choice ("Measure: GDP", "Year:
    2020"), or for a checkbox which options were checked or unchecked
    ("Americas checked").

    @module
*/

import type {VizInstance} from "../viz/vizTypes.js";
import type {ChartControl, ControlValue} from "./controlsTypes.js";

type Translate = (text: string, locale?: string, ...args: unknown[]) => string;

/** The label of the option `key` names, or the key itself. */
function optionLabel(control: ChartControl, key: unknown): string {
  const options =
    control.type === "slider" || control.type === "text"
      ? []
      : control.options || [];
  const option = options.find(o => `${o.value ?? o.label}` === `${key}`);
  return option ? option.label : `${key}`;
}

/** A slider's value as its readout, `aria-valuetext`, and announcement show it. */
export function formatSlider(control: ChartControl, value: number): string {
  if (control.type === "slider" && typeof control.format === "function")
    return `${control.format(value)}`;
  return `${value}`;
}

/**
    The announcement for control `control` changing from `prev` to `next`.
    @param control The control.
    @param prev Its value before.
    @param next Its value now.
    @param t The chart's `translate`.
*/
export function controlAnnouncement(
  control: ChartControl,
  prev: ControlValue | undefined,
  next: ControlValue,
  t: Translate,
): string {
  if (control.type === "checkbox") {
    const before = Array.isArray(prev) ? prev.map(String) : [];
    const after = Array.isArray(next) ? next.map(String) : [];
    const checked = after.filter(k => !before.includes(k));
    const unchecked = before.filter(k => !after.includes(k));
    return [
      ...checked.map(k => t("{0} checked", undefined, optionLabel(control, k))),
      ...unchecked.map(k =>
        t("{0} unchecked", undefined, optionLabel(control, k)),
      ),
    ].join(", ");
  }
  const shown =
    control.type === "slider"
      ? formatSlider(control, Number(next))
      : control.type === "text"
        ? `${next}`
        : optionLabel(control, next);
  return t("{0}: {1}", undefined, control.label, shown);
}

type LiveHost = Partial<Pick<VizInstance, "_keyboardNav">>;

/**
    Announces a control's change through the chart's keyboard navigation
    live region, when the chart has one. A Dashboard (which has no keyboard
    navigation of its own) announces through its first chart's.
    @param viz The chart.
    @param control The control.
    @param prev Its value before.
    @param next Its value now.
*/
export function announceControl(
  viz: Pick<VizInstance, "schema"> &
    LiveHost & {_dashboard?: {children?: {chart: LiveHost}[]}},
  control: ChartControl,
  prev: ControlValue | undefined,
  next: ControlValue,
): void {
  const live =
    viz._keyboardNav?.live ??
    viz._dashboard?.children?.find(c => c.chart._keyboardNav)?.chart
      ._keyboardNav?.live;
  if (!live) return;
  const t = viz.schema.translate as Translate;
  live.textContent = controlAnnouncement(control, prev, next, t);
}
