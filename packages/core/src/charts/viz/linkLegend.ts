/**
    The legend of a chart its link group filters (see `linkFilter.ts`)
    keeps every entry, so it holds still while picks come and go; an entry
    with no rows left after the filter draws faded, as a hidden entry does,
    and stays clickable.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {linkKeys} from "./linkGroup.js";
import type {VizInstance} from "./vizTypes.js";

/**
    The ids of the legend rows a filtered draw kept, which `linkLegendEmpty`
    reads entries against.
    @param viz The chart.
    @param rows The legend rows the link group's filter kept.
*/
export function linkLegendIds(
  viz: Pick<VizInstance, "_id">,
  rows: DataPoint[],
): Set<string> {
  const ids = new Set<string>();
  rows.forEach((d, i) => {
    for (const key of linkKeys(viz._id(d, i))) ids.add(key);
  });
  return ids;
}

/**
    Whether a legend entry has no rows left after the link group's filter
    (see `linkLegendIds`). A threshold bucket's entry never fades.
    @param viz The chart.
    @param d The entry's row.
    @param i Its index.
*/
export function linkLegendEmpty(
  viz: Pick<VizInstance, "_id" | "_linkLegendIds">,
  d: DataPoint,
  i: number,
): boolean {
  const ids = viz._linkLegendIds;
  if (!ids || d._isAggregation) return false;
  return !linkKeys(viz._id(d, i)).some(key => ids.has(key));
}
