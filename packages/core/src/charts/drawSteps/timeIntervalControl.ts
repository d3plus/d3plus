/**
    The switcher `timeInterval` adds to a chart's `controls`: a row of
    buttons, labeled "Interval", listing the periods the chart can roll its
    dates up to (see `offeredIntervals`); choosing one sets `timeInterval`
    and redraws. It follows the chart's own controls, shows where
    `timeIntervalConfig.position` (else `controlsConfig.position`) puts it,
    and `timeIntervalConfig.control: false` leaves it out.

    @module
*/

import {isTimeInterval, offeredIntervals} from "../viz/timeInterval.js";
import type {
  TimeIntervalConfig,
  TimeIntervalName,
} from "../viz/timeIntervalTypes.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {ChartControl} from "./controlsTypes.js";

/** Each period's label, as the locale dictionaries name it. */
export const TIME_INTERVAL_LABELS: Record<TimeIntervalName, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
  quarter: "Quarter",
  year: "Year",
};

/** The switchers `timeIntervalControl` made, so the controls can tell one apart. */
const switchers = new WeakSet<ChartControl>();

/** Whether `control` is a `timeInterval` switcher. */
export function isTimeIntervalControl(control: ChartControl): boolean {
  return switchers.has(control);
}

/**
    The chart's `timeInterval` switcher, or undefined when it sets no
    `timeInterval` or turns the switcher off.
    @param viz The chart.
*/
export function timeIntervalControl(
  viz: VizInstance,
): ChartControl | undefined {
  const current = viz.schema.timeInterval;
  if (!isTimeInterval(current)) return undefined;
  const config = (viz.schema.timeIntervalConfig ?? {}) as TimeIntervalConfig;
  if (config.control === false) return undefined;
  const t = viz.schema.translate as (text: string) => string;
  const control: ChartControl = {
    type: "buttons",
    label: t("Interval"),
    options: offeredIntervals(viz).map(name => ({
      label: t(TIME_INTERVAL_LABELS[name]),
      value: name,
      config: {timeInterval: name},
    })),
    value: current,
    ...(config.position ? {position: config.position} : {}),
  };
  switchers.add(control);
  return control;
}
