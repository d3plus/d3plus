/**
    A Hexbin bin's value in every period, for its default tooltip chart:
    each period's rows binned again on the grid the chart last painted (its
    scales, origin, shape, and size), and those that fall in the hovered
    bin's hexagon (or square) measured as the bins are (`binValue`).

    The grid is anchored at the smallest observation the chart draws, which
    is the shown period's, so every period is binned on the shown period's
    grid: the same cell, at the same place on the chart.

    @module
*/

import type {DataPoint} from "@d3plus/data";

import {facetActive} from "../facet/facetConfig.js";
import {dataFilter} from "../pipeline/preDrawData.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {binMeasure, binPoints} from "./binning.js";
import {hexbinState} from "./layers.js";
import {hexbinMeta, hexbinSettings, unwrapHexbinRow} from "./settings.js";

/** One period of a bin's history: the period (ms), the cell's rows there, how many, and their measure. */
export interface BinPeriod {
  period: number;
  count: number;
  /** The cell's `binValue` there: `NaN` for a mean of no rows. */
  value: number;
  rows: DataPoint[];
}

/**
    The hovered bin's value in each of `periods` (milliseconds, in order),
    or undefined for a row that isn't a bin, before a paint has binned, or
    with small multiples (each panel bins on its own grid).
    @param viz The chart.
    @param d The hovered row (or a shape's wrapper around it).
    @param periods Every period, in order.
    @param periodOf A row's period, in milliseconds.
*/
export function binHistory(
  viz: VizInstance,
  d: DataPoint,
  periods: number[],
  periodOf: (d: DataPoint, i: number) => number,
): BinPeriod[] | undefined {
  if (hexbinMeta(d)?.kind !== "bin") return undefined;
  const grid = hexbinState(viz)?.grid;
  if (!grid || facetActive(viz)) return undefined;
  const key = String(unwrapHexbinRow(d).id).replace(/^bin-/, "");
  const {agg, weight} = hexbinSettings(viz);
  const filter = dataFilter(viz);
  const byPeriod = new Map<number, DataPoint[]>();
  (viz._data ?? []).forEach((r, i) => {
    if (filter && !filter(r, i)) return;
    const ms = periodOf(r, i);
    const list = byPeriod.get(ms);
    if (list) list.push(r);
    else byPeriod.set(ms, [r]);
  });
  return periods.map(period => {
    const rows = byPeriod.get(period) ?? [];
    const points = rows.map((row, i) => ({
      x: grid.x(viz._x!(row, i)),
      y: grid.y(viz._y!(row, i)),
      row,
      weight: weight ? Number(weight(row, i)) : undefined,
    }));
    const cell = binPoints(points, {
      shape: grid.shape,
      size: grid.size,
      origin: grid.origin,
    }).find(b => b.key === key);
    const held = cell ? cell.points : [];
    return {
      period,
      count: held.length,
      value: binMeasure(held, agg),
      rows: held.map(p => p.row),
    };
  });
}
