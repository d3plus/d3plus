/**
    A Hexbin bin's count in every period, for its default tooltip chart:
    each period's rows binned again on the grid the chart last painted (its
    scales, origin, shape, and size), counting those that fall in the
    hovered bin's hexagon (or square).

    The grid is anchored at the smallest observation the chart draws, which
    is the shown period's, so every period is binned on the shown period's
    grid: the same cell, at the same place on the chart.

    @module
*/

import type {DataPoint} from "@d3plus/data";

import {facetActive} from "../facet/facetConfig.js";
import {dataFilter} from "../pipeline/preDrawData.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {binPoints} from "./binning.js";
import {hexbinState} from "./layers.js";
import {hexbinMeta, unwrapHexbinRow} from "./settings.js";

/** One period of a bin's history: the period (ms), its count there, and the rows counted. */
export interface BinPeriod {
  period: number;
  count: number;
  rows: DataPoint[];
}

/**
    The hovered bin's count in each of `periods` (milliseconds, in order),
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
    }));
    const cell = binPoints(points, {
      shape: grid.shape,
      size: grid.size,
      origin: grid.origin,
    }).find(b => b.key === key);
    const held = cell ? cell.points.map(p => p.row) : [];
    return {period, count: held.length, rows: held};
  });
}
