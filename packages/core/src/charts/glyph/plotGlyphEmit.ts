/**
    A Plot's `"Pie"` and `"Donut"` rows: each laid out as the chart's
    Circle (its position, `size` radius, jitter, paint order, and error
    bars), then drawn as a glyph of its wedges in the circle's place.
    Their labels are off unless the glyph's shapeConfig sets `label`.

    @module
*/

import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import {shapeConfigFor} from "../features/emitHelpers.js";
import type {ShapeEmitter} from "../features/shapeEmit.js";
import {GLYPH_SHAPES} from "./glyphData.js";
import {glyphNodes} from "./glyphEmit.js";

/** A Plot row as the shape emitters draw it: its source row and index. */
interface PlotRow {
  data?: DataPoint;
  i?: number;
}

/**
    `nodes` with each circle of a glyph row replaced by the glyph's wedges,
    and, without labels, every label (and its hit area) left out.
    @param viz The chart.
    @param nodes The Circle emitter's nodes.
    @param shape `"Pie"` or `"Donut"`.
    @param config The glyph's shapeConfig.
    @param labels Whether to keep the labels.
*/
export function glyphsForCircles(
  viz: Parameters<ShapeEmitter>[0]["viz"],
  nodes: SceneNode[],
  shape: string,
  config: Record<string, unknown>,
  labels: boolean,
): SceneNode[] {
  const swap = (node: SceneNode): SceneNode[] => {
    if (!labels && (node.type === "text" || String(node.key).endsWith("::hit")))
      return [];
    if (node.type === "group" && node.children)
      return [{...node, children: node.children.flatMap(swap)}];
    if (node.type !== "circle" || !node.datum) return [node];
    const datum = node.datum as PlotRow;
    const row = (datum.data ?? datum) as DataPoint;
    const index = datum.i ?? node.index ?? 0;
    return glyphNodes(
      viz,
      {
        key: String(node.key),
        x: (node.transform?.x ?? 0) + node.cx,
        y: (node.transform?.y ?? 0) + node.cy,
        r: node.r,
        shape,
        row,
        index,
        z: node.z,
      },
      config,
    );
  };
  return nodes.flatMap(swap);
}

/**
    The Plot emitter for a glyph shape key, drawing through `circle`
    (Plot's Circle emitter), or the chart's own Circle emitter when it has
    one (BubbleChart's, largest first).
    @param circle Plot's Circle emitter.
*/
export function plotGlyphEmitter(circle: ShapeEmitter): ShapeEmitter {
  return (ctx, key) => {
    const config = shapeConfigFor(ctx.viz, key);
    const own = (ctx.viz.schema.shapeConfig as Record<string, unknown>)[key] as
      Record<string, unknown> | undefined;
    const labels = own?.label !== undefined && own.label !== false;
    const emit = ctx.viz._plotShapeEmitters?.Circle ?? circle;
    const nodes = emit(
      labels
        ? {...ctx, shapeConfig: {...ctx.shapeConfig, label: config.label}}
        : ctx,
      "Circle",
    );
    return glyphsForCircles(ctx.viz, nodes, key, config, labels);
  };
}

/**
    A Plot emitter for each glyph shape, drawn through `circle` (see
    `plotGlyphEmitter`).
    @param circle The Circle emitter.
*/
export function plotGlyphEmitters(
  circle: ShapeEmitter,
): Record<string, ShapeEmitter> {
  return Object.fromEntries(
    GLYPH_SHAPES.map(shape => [shape, plotGlyphEmitter(circle)]),
  );
}
