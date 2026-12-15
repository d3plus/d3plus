/**
    How a glyph's wedges meet the reader: hovering a wedge (or its legend
    entry) lights that wedge value in every glyph, and a wedge's tooltip,
    titled by its glyph, leads with the wedge's name, its `size` value, and
    its share of the glyph.

    @module
*/

import type {DataPoint} from "@d3plus/data";
import {formatAbbreviate} from "@d3plus/format";

import {shareOf} from "../features/shareKey.js";
import {
  addTooltipRows,
  type TbodyHost,
  TOOLTIP_ROW_RANK,
} from "../features/tooltipRows.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {GLYPH_WEDGE_KEY, glyphWedgeValues} from "./glyphData.js";
import type {GlyphViz} from "./glyphData.js";

/**
    The hover predicate for a hovered wedge or legend entry: the wedges of
    the same values, in every glyph. Undefined when the chart draws no
    glyphs or the row is no wedge.
    @param viz The chart.
    @param d The hovered row.
*/
export function glyphHover(
  viz: VizInstance,
  d: unknown,
): ((h: DataPoint, i: number) => boolean) | undefined {
  if (!(viz as GlyphViz)._glyphKey) return undefined;
  const values = glyphWedgeValues(d);
  if (!values) return undefined;
  return h => glyphWedgeValues(h)?.some(v => values.includes(v)) ?? false;
}

/**
    The tooltip row naming a hovered wedge: its value, with its `size`
    and its share of the glyph, as `"1.2B (32%)"`, or the share alone
    without a `size`. None for a row that is no single wedge.
    @param viz The chart.
    @param d The hovered row.
*/
export function glyphTooltipRows(viz: VizInstance, d: unknown): string[][] {
  if (!(viz as GlyphViz)._glyphKey) return [];
  const values = glyphWedgeValues(d);
  if (!values || values.length !== 1) return [];
  const row = d as DataPoint;
  const share = shareOf(row);
  const locale = viz.schema.locale;
  const pct =
    typeof share === "number" && Number.isFinite(share)
      ? `${formatAbbreviate(share * 100, locale)}%`
      : "";
  const raw = viz._size ? Number(viz._size(row, 0)) : NaN;
  const text = Number.isFinite(raw)
    ? `${formatAbbreviate(raw, locale)}${pct ? ` (${pct})` : ""}`
    : pct;
  return [[`${row[GLYPH_WEDGE_KEY]}`, text]];
}

/**
    Leads a hovered wedge's tooltip with the row naming it (see
    `glyphTooltipRows`).
    @param tooltip The tooltip being rendered.
    @param viz The chart.
*/
export function leadWithGlyphWedge<T extends TbodyHost>(
  tooltip: T,
  viz: VizInstance,
): T {
  if (!(viz as GlyphViz)._glyphKey) return tooltip;
  return addTooltipRows(
    tooltip,
    "glyph",
    d => glyphTooltipRows(viz, d),
    TOOLTIP_ROW_RANK.glyph,
  );
}
