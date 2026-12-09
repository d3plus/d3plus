/**
    The scene nodes of a pie or donut glyph: one wedge path per visible
    wedge row (see `glyphRollup`), centered where the chart would draw the
    mark as a circle and as big, each wedge colored, hovered, and focused
    as its own row. The wedges carry their arcs, so a redraw tweens each
    wedge's angles.

    @module
*/

import type {DataPoint} from "@d3plus/data";
import {formatAbbreviate} from "@d3plus/format";
import type {SceneNode} from "@d3plus/render";

import {paintFromShapeConfig} from "../features/emitHelpers.js";
import {pieWedges} from "../features/pieWedges.js";
import {shareOf} from "../features/shareKey.js";
import {chartBackground} from "../viz/backgroundInk.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  DONUT_HOLE,
  GLYPH_WEDGE_KEY,
  glyphWedgesOf,
  glyphWedgeValue,
} from "./glyphData.js";

/** Where and how a glyph draws. */
export interface GlyphPlacement {
  /** The key its wedges' keys start with. */
  key: string;
  /** Its center. */
  x: number;
  y: number;
  /** Its outer radius. */
  r: number;
  /** `"Pie"` or `"Donut"`. */
  shape: string;
  /** The glyph's row. */
  row: DataPoint;
  /** Its index, which its wedges' handlers receive. */
  index: number;
  /** A paint-order rank its wedges share (see `Shape.sort`). */
  z?: number;
}

/**
    A glyph's wedge nodes, painted from `config` (the chart's shapeConfig
    for the glyph's shape) against each wedge row. Without a stroke of its
    own, each wedge is outlined in the chart's background, which parts the
    wedges and the glyphs that overlap. A Donut's hole is half its radius.
    @param viz The chart.
    @param p Where the glyph draws.
    @param config The shapeConfig its wedges paint from.
*/
export function glyphNodes(
  viz: VizInstance,
  p: GlyphPlacement,
  config: Record<string, unknown>,
): SceneNode[] {
  if (!(p.r > 0) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return [];
  const wedges = glyphWedgesOf(viz, p.row);
  const inner = p.shape === "Donut" ? p.r * DONUT_HOLE : 0;
  const arcs = pieWedges(
    wedges.map((d, k) => glyphWedgeValue(viz, d, k)),
    p.r,
    inner,
  );
  const background = chartBackground(viz);
  const label = viz._drawLabel(p.row, p.index);
  const out: SceneNode[] = [];
  wedges.forEach((d, k) => {
    const wedge = arcs[k];
    if (!wedge.d) return;
    const paint = paintFromShapeConfig(config, d, p.index);
    const outlined =
      typeof paint.strokeWidth === "number" && paint.strokeWidth > 0;
    const value = d[GLYPH_WEDGE_KEY];
    const share = shareOf(d);
    const pct =
      typeof share === "number" && Number.isFinite(share)
        ? `, ${formatAbbreviate(share * 100, viz.schema.locale)}%`
        : "";
    out.push({
      type: "path",
      key: `${p.key}-wedge-${value ?? k}`,
      d: wedge.d,
      arc: {
        innerRadius: inner,
        outerRadius: p.r,
        startAngle: wedge.a0,
        endAngle: wedge.a1,
      },
      shapeType: p.shape,
      transform: {x: p.x, y: p.y},
      datum: d,
      index: p.index,
      paint: outlined ? paint : {...paint, stroke: background, strokeWidth: 1},
      aria: {
        label: value === undefined ? `${label}.` : `${label}, ${value}${pct}.`,
      },
      ...(p.z !== undefined ? {z: p.z} : {}),
    } as SceneNode);
  });
  return out;
}
