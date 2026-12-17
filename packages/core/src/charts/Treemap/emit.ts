/**
    `treemapEmit` — scene nodes for a laid-out Treemap: one rect per cell
    plus the title + share-% text labels for each cell, both as flat data,
    then the group header strips above them.
*/

import {colorContrast} from "@d3plus/color";
import {formatAbbreviate} from "@d3plus/format";

import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import constant from "../../utils/constant.js";
import {emitLabels} from "../../shapes/emitLabels.js";
import {
  userLabelConfig,
  textureFill,
  shapeConfigFor,
  resolveAccessor,
} from "../features/emitHelpers.js";
import {backgroundImageNodes} from "../features/backgroundImageEmit.js";
import {AGGREGATE_INDEX} from "../features/rowIndex.js";
import type {ChartEmit} from "../definition/ChartDefinition.js";
import type {TreemapShapeNode} from "./applyLayout.js";
import {groupHeaderNodes} from "./emitGroupHeaders.js";
import {collectGroupHeaders, groupLabelStyle} from "./groupHeaders.js";
import {pairLabels} from "../features/labelLayering.js";
import {markInk} from "../../utils/markInk.js";

/** A resolved stroke as the scene takes it: a color string, or none. */
const strokeText = (stroke: unknown): string | null | undefined =>
  typeof stroke === "string" || stroke == null ? stroke : String(stroke);

export const treemapEmit: ChartEmit = pairLabels(({viz, shapeData}) => {
  const nodes = (shapeData ?? []) as TreemapShapeNode[];
  if (!nodes.length) return [];

  const locale = viz.schema.locale;
  const drawLabel = viz._drawLabel;
  const sc = shapeConfigFor(viz, "Rect");

  const rectNodes: SceneNode[] = nodes.map(d => {
    const fill = resolveAccessor<string>(sc.fill, d.data, d.i);
    const stroke = resolveAccessor<string | undefined>(sc.stroke, d.data, d.i);
    const opacity = resolveAccessor<number>(sc.opacity, d.data, d.i);
    const strokeWidth = resolveAccessor<number>(sc.strokeWidth, d.data, d.i);
    return {
      type: "rect",
      key: `treemap-${d.id}`,
      x: d.x0,
      y: d.y0,
      width: d.x1 - d.x0,
      height: d.y1 - d.y0,
      datum: d.data,
      index: d.i ?? AGGREGATE_INDEX,
      paint: {
        fill: textureFill(sc, d.data, d.i, fill),
        stroke: strokeText(stroke),
        opacity,
        strokeWidth,
      },
      aria: {
        label: `${drawLabel(d.data, d.i ?? 0)}, ${(viz.schema.sum as (d: DataPoint) => number)(d.data)}, ${formatAbbreviate(d.share * 100, locale)}%`,
      },
    } as SceneNode;
  });

  const labelNodes = emitLabels({
    data: nodes as unknown as DataPoint[],
    label: d => {
      const node = d as unknown as TreemapShapeNode;
      return [
        drawLabel(node.data, node.i ?? 0),
        `${formatAbbreviate(node.share * 100, locale)}%`,
      ];
    },
    x: d => {
      const node = d as unknown as TreemapShapeNode;
      return node.x0 + (node.x1 - node.x0) / 2;
    },
    y: d => {
      const node = d as unknown as TreemapShapeNode;
      return node.y0 + (node.y1 - node.y0) / 2;
    },
    aes: d => {
      const node = d as unknown as TreemapShapeNode;
      return {width: node.x1 - node.x0, height: node.y1 - node.y0};
    },
    rotate: constant(0),
    id: d => (d as unknown as TreemapShapeNode).id,
    labelBounds: (_d, _i, aes) => {
      const fontMax = 32;
      const fontMin = 8;
      const padding = 5;
      const {width: w, height: h} = aes as {width: number; height: number};
      let sh = Math.min(fontMax, (h - padding * 2) * 0.5);
      if (sh < fontMin) sh = 0;
      return [
        {width: w, height: h - sh, x: -w / 2, y: -h / 2},
        {
          width: w,
          height: sh + padding * 2,
          x: -w / 2,
          y: h / 2 - sh - padding * 2,
        },
      ];
    },
    labelConfig: {
      fontMax: 32,
      textAnchor: (d: DataPoint & {l?: number}) =>
        d && d.l === 0 ? "start" : "middle",
      verticalAlign: (d: DataPoint & {l?: number}) =>
        d && d.l === 0 ? "top" : "bottom",
      fontColor: (d: DataPoint & {data?: DataPoint; i?: number}) => {
        const src = (d && d.data ? d.data : d) as DataPoint & {i?: number};
        const fillVal = resolveAccessor<string>(sc.fill, src, src.i);
        return typeof fillVal === "string"
          ? colorContrast(fillVal, markInk(viz))
          : undefined;
      },
      ...userLabelConfig(viz, "Rect"),
    },
  });

  // Marks each label as eligible for the drill-down morph (isFlipEligible),
  // so it moves along with its cell instead of just fading in in place —
  // distinct from every other text a chart emits (title/subtitle/legend),
  // which is never stamped this way and so never flip-morphs.
  for (const n of labelNodes) (n as {shapeType?: string}).shapeType = "Label";

  const imageNodes = backgroundImageNodes(sc, rectNodes, k => [
    nodes[k].data,
    nodes[k].i,
  ]);

  const style = groupLabelStyle(viz);
  const headerNodes = style
    ? groupHeaderNodes(viz, collectGroupHeaders(nodes), style)
    : [];

  return [...rectNodes, ...imageNodes, ...labelNodes, ...headerNodes];
});
