/**
    Dashboard: readying its charts before it draws — reading `charts` into
    chart instances, passing its settings down, linking them, and standing
    one legend in for theirs.

    @module
*/
import {applyChartConfig, syncDashboardCharts} from "./dashboardCharts.js";
import {syncDashboardLegend} from "./dashboardLegend.js";
import type {LegendHost} from "./dashboardLegend.js";
import {linkChild} from "./dashboardLink.js";
import {removeDashboardChart} from "./dashboardRender.js";
import {passControlsFilter} from "../drawSteps/controlsState.js";
import type {VizInstance} from "../viz/vizTypes.js";

/**
    What every chart in a dashboard takes from it, before `chartConfig` and
    its own config: the dashboard's renderer, theme, and locale.
*/
export function inheritedConfig(dashboard: {
  _renderer?: string;
  schema: Record<string, unknown>;
}): Record<string, unknown> {
  return {
    renderer: dashboard._renderer ?? "svg",
    theme: dashboard.schema.theme,
    locale: dashboard.schema.locale,
  };
}

/**
    Readies the dashboard's charts: reads `charts` (tearing down the charts
    no longer listed), applies the dashboard's settings (and, to a nested
    dashboard, its `legendSort`, so one tree lists legend entries alike),
    `chartConfig`, each chart's own config, and the `chartConfig` its
    `controls` set, and links the charts.
*/
export function prepareCharts(dashboard: LegendHost): void {
  const state = dashboard._dashboard;
  const charts = dashboard.schema.charts;
  const {children, removed} = syncDashboardCharts(
    dashboard,
    Array.isArray(charts) ? charts : [],
    state.children,
  );
  removed.forEach(removeDashboardChart);
  state.children = children;
  const inherited = inheritedConfig(dashboard);
  const shared = dashboard.schema.chartConfig as
    Record<string, unknown> | undefined;
  for (const child of children) {
    const nested = "_dashboard" in child.chart;
    if (nested)
      (child.chart as unknown as LegendHost)._dashboard.parent = dashboard;
    applyChartConfig(
      child,
      nested
        ? {...inherited, legendSort: dashboard.schema.legendSort}
        : inherited,
      shared,
      (dashboard as unknown as VizInstance)._controlsChartConfig,
    );
    linkChild(dashboard, child);
    // The dashboard's controls filter every chart's rows.
    if (
      passControlsFilter(
        dashboard as unknown as VizInstance,
        child.chart as unknown as VizInstance,
      )
    )
      child.dirty = true;
  }
}

/**
    Readies the dashboard for a render: its charts (see `prepareCharts`),
    then its shared legend, which readies any nested dashboard it gathers
    entries from.
*/
export function prepareDashboard(dashboard: LegendHost): void {
  prepareCharts(dashboard);
  syncDashboardLegend(dashboard, prepareCharts);
}
