/**
    BarChart — Plot with `baseline: 0`, `baselineBreak: true`, and
    `shape: "Bar"`, whose bars stand on the axis of text values (`discrete`
    unset infers it: text on `y` lays them along `x`, anything else stands
    them on `x`).
*/

import type {DataPoint} from "@d3plus/data";

import constant from "../../utils/constant.js";
import type {ChartDefinition} from "../definition/ChartDefinition.js";
import {makeChart} from "../definition/makeChart.js";
import Plot from "../Plot/index.js";
import {barWidthAccessor, barWidthTooltipRows} from "../Plot/barWidth.js";
import {stackShareTooltipConfig} from "../Plot/stackShareTooltip.js";
import type {VizInstance} from "../viz/vizTypes.js";

/** Tooltip rows for a bar: its width and width share (with `barWidth`), then its stack share. */
function barTooltipConfig(viz: VizInstance) {
  const share = stackShareTooltipConfig(viz);
  return {
    tbody: (d: DataPoint) => [...barWidthTooltipRows(viz, d), ...share.tbody()],
  };
}

export const barChartDef: ChartDefinition = {
  name: "BarChart",
  paintDriven: true,

  ctx: {},

  fields: [
    /**
        Makes each bar as wide as its own measure (a data key or accessor),
        read off the merge of the bar's rows, so stacked segments add up
        unless `aggs` says otherwise. The bars sit end to end along a
        continuous discrete axis of cumulative width, labeled at their centers.
        Off (`undefined`) by default.
    */
    {key: "barWidth", coerce: barWidthAccessor},
    /**
        With `barWidth`, adds each bar's share of the total width to its
        category's axis label ("Retail" over "50%"). `"opposite"` puts the
        shares on the axis across from the names (`x2Config`/`y2Config`).
        Off (`false`) by default.
    */
    {key: "barWidthShare", default: false},
    /**
        With `barWidthShare`, returns each bar's width-share label in place
        of its percentage. Called with the merge of the bar's rows' data
        and `{share, size, total, text}`: the bar's share of the total width
        (0–1), its width measure, every bar's combined width, and the
        default label (such as "23%"). Unset by default.
    */
    {key: "barWidthShareFormat"},
    {key: "baseline", default: 0},
    {key: "baselineBreak", default: true},
    {key: "shape", default: constant("Bar"), coerce: "const"},
    /**
        Centers a diverging stack on a neutral series, as a Likert chart
        does: the series' id (matched against each row's `groupBy` ids), or
        an accessor that is truthy for its rows. Each stack's neutral
        segment straddles the baseline, half on each side; series listed
        before it (in the data, or in `stackOrder`) stack outward on the
        negative side and series after it on the positive side, each at its
        absolute value. Unset by default.
    */
    {key: "stackNeutral"},
    {key: "tooltipConfig", merge: true, factory: barTooltipConfig},
    {
      key: "legend",
      coerce: "const",
      factory: (viz: VizInstance) => {
        const base = viz.schema.legend as (
          config: VizInstance,
          arr: DataPoint[],
        ) => unknown;
        return (config: VizInstance, arr: DataPoint[]) => {
          // Color-category entries never repeat the bars' own ids.
          if (viz._legendCategories) return base.call(viz, config, arr);
          const legendIds = arr
            .map(viz.schema.groupBy[viz._legendDepth!].bind(viz))
            .sort()
            .join();
          // A chart its link group filters keeps the legend its
          // unfiltered bars would.
          const bars = viz._linkUnfilteredRows ?? viz._filteredData;
          const barIds = bars
            .map(viz.schema.groupBy[viz._legendDepth!].bind(viz))
            .sort()
            .join();
          if (legendIds === barIds) return false;
          return base.call(viz, config, arr);
        };
      },
    },
  ],
};

/**
    Creates a bar chart based on an array of data. When stacked, each bar's
    fraction of its stack total is available to tooltip accessors as `share`
    (unless the data has its own `share` field).
*/
export default makeChart(barChartDef, Plot);
