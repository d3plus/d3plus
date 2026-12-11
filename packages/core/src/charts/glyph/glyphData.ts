/**
    Pie and donut glyphs: a Plot or Matrix mark whose `shape` is `"Pie"` or
    `"Donut"` draws a small pie (or ring) of the rows it merges, split by
    `glyphBy` (or the `groupBy` level below the one drawn). The rollup keeps
    each glyph's wedge rows (see `glyphRollup`): the glyph itself is the
    merge of its visible wedges, and the legend keys the wedges, so hiding a
    legend entry drops that wedge from every glyph. Every glyph draws its
    wedges in the legend's order (see `glyphLegendOrder`).

    @module
*/

import {merge} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";

import {fieldAccessor} from "../../utils/fieldAccessor.js";
import {
  INTERNAL_KEY_PREFIX,
  stampShare,
  unwrapRow,
} from "../features/shareKey.js";
import {keepGroupLevels} from "../viz/groupByLevels.js";
import {glyphPlaceKeys, placeMergedRow} from "./glyphPlace.js";
import type {VizInstance} from "../viz/vizTypes.js";

/** A row accessor. */
type Accessor = (d: DataPoint, i: number) => DataPoint[keyof DataPoint];

/** A chart's glyph state. */
export interface GlyphState {
  /** Whether the chart draws `"Pie"`/`"Donut"` glyphs (Plot, Matrix). */
  _glyphChart?: boolean;
  /** The accessor this draw splits glyphs into wedges by, if it draws any. */
  _glyphKey?: Accessor;
  /** Each glyph row's visible wedge rows. */
  _glyphWedges?: WeakMap<DataPoint, DataPoint[]>;
  /** Each wedge value's place in the legend, which orders every glyph's wedges. */
  _glyphOrder?: Map<string, number>;
}

/** A chart with its glyph state. */
export type GlyphViz = VizInstance & GlyphState;

/** The shapes that draw as glyphs. */
export const GLYPH_SHAPES: readonly string[] = ["Pie", "Donut"];

/** The share of a Donut glyph's radius its hole takes. */
export const DONUT_HOLE = 0.5;

/** The row key a wedge row keeps its wedge value under, as text. */
export const GLYPH_WEDGE_KEY = `${INTERNAL_KEY_PREFIX}GlyphWedge`;

/**
    How `glyphBy` stores what it is given: a function as is, a data key as
    its accessor, and anything else as unset.
    @param value The setting.
*/
export function coerceGlyphBy(value: unknown): unknown {
  if (typeof value === "function") return value;
  return typeof value === "string" && value ? fieldAccessor(value) : undefined;
}

/**
    Whether a shape name draws as a glyph.
    @param shape A shape name.
*/
export const isGlyphShape = (shape: unknown): boolean =>
  GLYPH_SHAPES.includes(shape as string);

/**
    The accessor a chart splits its glyphs into wedges by: `glyphBy`, else
    the `groupBy` level below `drawDepth`. Undefined when the chart draws no
    glyphs (it takes none, or no row's `shape` is a glyph), or there is
    nothing to split by.
    @param viz The chart.
    @param drawDepth The `groupBy` level the chart draws.
*/
export function glyphWedgeAccessor(
  viz: VizInstance,
  drawDepth: number,
): Accessor | undefined {
  if (!(viz as GlyphViz)._glyphChart) return undefined;
  const shape = viz.schema.shape as
    ((d: DataPoint, i: number) => unknown) | undefined;
  if (typeof shape !== "function") return undefined;
  if (!(viz._data ?? []).some((d, i) => isGlyphShape(shape(d, i))))
    return undefined;
  const glyphBy = viz.schema.glyphBy as Accessor | undefined;
  if (typeof glyphBy === "function") return glyphBy;
  return viz.schema.groupBy[drawDepth + 1] as Accessor | undefined;
}

/**
    The wedge values a row (or a legend entry merging wedge rows) stands
    for, or undefined for a row that is no wedge.
    @param d A row, or a shape or legend wrapper around one.
*/
export function glyphWedgeValues(d: unknown): string[] | undefined {
  const row = unwrapRow(d as DataPoint);
  if (!row || typeof row !== "object" || !(GLYPH_WEDGE_KEY in row))
    return undefined;
  const value = (row as DataPoint)[GLYPH_WEDGE_KEY];
  return (Array.isArray(value) ? value : [value]).map(v => `${v}`);
}

/**
    Whether a wedge value is drawn: neither hidden nor left out by a solo
    from the legend.
    @param viz The chart.
    @param value The wedge value.
*/
export function glyphWedgeShown(viz: VizInstance, value: string): boolean {
  return (
    !viz._hidden.includes(value) &&
    (!viz._solo.length || viz._solo.includes(value))
  );
}

/**
    How much of its glyph a wedge row takes: the absolute value of its
    `size`, or without a `size`, how many rows it merges. 0 for a row
    without a number.
    @param viz The chart.
    @param d The wedge row.
    @param i Its index.
    @param count How many rows the wedge merges.
*/
export function glyphWedgeValue(
  viz: VizInstance,
  d: DataPoint,
  i: number,
  count = 1,
): number {
  if (!viz._size) return count;
  const raw = viz._size(d, i) as unknown;
  if (raw === null || raw === undefined || raw === "") return 0;
  const value = Math.abs(Number(raw));
  return Number.isFinite(value) ? value : 0;
}

/**
    Each wedge value's place among a legend's entries: an entry merging
    several wedge values places each of them. Values no entry holds are
    left out.
    @param legendData The legend's entries, in order.
*/
export function glyphLegendOrder(legendData: DataPoint[]): Map<string, number> {
  const order = new Map<string, number>();
  legendData.forEach((d, k) => {
    for (const value of glyphWedgeValues(d) ?? [])
      if (!order.has(value)) order.set(value, k);
  });
  return order;
}

/** What `glyphRollup` gives back for one glyph's rows. */
export interface GlyphRollup {
  /** Every wedge row, hidden ones included, for the legend. */
  wedges: DataPoint[];
  /** The glyph row, merged from its visible wedges' rows; undefined when none is visible. */
  glyph?: DataPoint;
}

/**
    Splits one glyph's rows into wedge rows by `key`, each merged as the
    chart merges rows and stamped with its wedge value and its share of the
    glyph's visible wedges. The glyph merges the rows of the visible wedges,
    and keeps those wedges (see `glyphWedgesOf`). Both are placed where
    their rows share a place (see `placeMergedRow`).
    @param viz The chart.
    @param leaves The glyph's rows.
    @param key The wedge accessor.
    @param index Each row's index in the chart's data.
*/
export function glyphRollup(
  viz: VizInstance,
  leaves: DataPoint[],
  key: Accessor,
  index: (d: DataPoint) => number,
): GlyphRollup {
  const place = glyphPlaceKeys(viz);
  const mergeRows = (rows: DataPoint[]): DataPoint => {
    const merged = viz._mergeRows
      ? viz._mergeRows(rows)
      : (merge(rows, viz.schema.aggs) as DataPoint);
    // The wedge keys are written onto the row, so it is never a data row.
    const d = rows.includes(merged) ? {...merged} : merged;
    keepGroupLevels(viz.schema.groupBy, d, rows, index);
    placeMergedRow(d, rows, place);
    return d;
  };
  const groups = new Map<string, DataPoint[]>();
  for (const leaf of leaves) {
    const value = `${key(leaf, index(leaf))}`;
    const list = groups.get(value);
    if (list) list.push(leaf);
    else groups.set(value, [leaf]);
  }
  const values = [...groups.keys()];
  const wedges = values.map(value => {
    const d = mergeRows(groups.get(value)!);
    d[GLYPH_WEDGE_KEY] = value;
    return d;
  });
  const shown = wedges.filter((_, k) => glyphWedgeShown(viz, values[k]));
  if (!shown.length) return {wedges};
  const amounts = shown.map((d, k) =>
    glyphWedgeValue(viz, d, k, groups.get(`${d[GLYPH_WEDGE_KEY]}`)!.length),
  );
  const total = amounts.reduce((sum, v) => sum + v, 0);
  shown.forEach((d, k) => stampShare(d, total > 0 ? amounts[k] / total : NaN));
  const glyph = mergeRows(
    shown.flatMap(d => groups.get(d[GLYPH_WEDGE_KEY] as string)!),
  );
  ((viz as GlyphViz)._glyphWedges ??= new WeakMap()).set(glyph, shown);
  return {wedges, glyph};
}

/**
    A glyph row's visible wedge rows, in drawing order: the rows
    `glyphRollup` kept for it, in the legend's order (see
    `glyphLegendOrder`; values outside it last, by name), else the row
    itself as one wedge.
    @param viz The chart.
    @param row The glyph's row.
*/
export function glyphWedgesOf(viz: VizInstance, row: DataPoint): DataPoint[] {
  const {_glyphWedges: wedges, _glyphOrder: order} = viz as GlyphViz;
  const own = wedges?.get(row);
  if (!own) return [row];
  const name = (d: DataPoint) => `${d[GLYPH_WEDGE_KEY]}`;
  const rank = (d: DataPoint) => order?.get(name(d)) ?? Infinity;
  return own
    .slice()
    .sort((a, b) => rank(a) - rank(b) || name(a).localeCompare(name(b)));
}

/**
    The ids a legend entry hides, solos, and counts by: its wedge values in
    a chart that draws glyphs, else its `id`s.
    @param viz The chart.
    @param d The legend entry.
    @param i Its index.
*/
export function legendEntryIds(
  viz: VizInstance,
  d: DataPoint,
  i: number,
): unknown[] {
  const wedges = (viz as GlyphViz)._glyphKey ? glyphWedgeValues(d) : undefined;
  if (wedges) return wedges;
  const id = viz._id(d, i) as unknown;
  return Array.isArray(id) ? id : [id];
}

/**
    The color a wedge row takes by default: its wedge value, so every
    glyph colors a wedge value alike. Undefined for any other row.
    @param d A row.
*/
export function glyphWedgeColor(d: DataPoint): string | undefined {
  const values = glyphWedgeValues(d);
  return values && values.length === 1 ? values[0] : undefined;
}
