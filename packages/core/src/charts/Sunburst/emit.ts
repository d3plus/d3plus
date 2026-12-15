/**
    `sunburstEmit` — one Path SceneNode per laid-out arc (the focused node as a
    full disc at the center), its `backgroundImage` when one is set, plus a
    label TextNode wherever the label fits.
*/

import {colorContrast} from "@d3plus/color";
import {formatAbbreviate} from "@d3plus/format";
import type {DataPoint} from "@d3plus/data";
import {arcPath} from "@d3plus/render";
import type {ArcGeometry, FadeSwap, SceneNode, TextNode} from "@d3plus/render";

import {emitLabels} from "../../shapes/emitLabels.js";
import {
  resolveAccessor,
  shapeConfigFor,
  textureFill,
  userLabelConfig,
} from "../features/emitHelpers.js";
import {AGGREGATE_INDEX} from "../features/rowIndex.js";
import {backgroundImageNodes} from "../features/backgroundImageEmit.js";
import {centerLabelNodes} from "../features/centerLabel.js";
import type {ChartEmit} from "../definition/ChartDefinition.js";

import {sunburstPadAngle} from "./geometry.js";
import type {SunburstArc} from "./geometry.js";
import {sunburstSplit} from "./labelFit.js";
import {labelMetrics} from "../partition/labelWords.js";
import {sunburstCurvedNodes, sunburstLabelPlacements} from "./curvedLabels.js";
import {partitionFillResolver} from "../partition/shade.js";
import type {PartitionFillable} from "../partition/shade.js";
import type {SunburstNode} from "./partition.js";
import type {SunburstGhost} from "./applyLayout.js";
import {pairLabels} from "../features/labelLayering.js";
import {markInk} from "../../utils/markInk.js";

/** The polar geometry of one node, padded per the `padAngle`/`padPixel` config. */
export function sunburstArcGeometry(
  node: SunburstNode,
  padAngle: number,
  padPixel: number,
): ArcGeometry {
  const isDisc = node.depth === 0;
  return {
    innerRadius: node.innerRadius,
    outerRadius: node.outerRadius,
    startAngle: node.startAngle,
    endAngle: node.endAngle,
    padAngle: isDisc ? 0 : sunburstPadAngle(node, padAngle, padPixel),
  };
}

/** The label text for a node: its key at its own `groupBy` level. */
export function sunburstLabel(
  viz: {_drawLabel: (d: DataPoint, i: number, depth?: number) => string},
  node: SunburstNode,
): string {
  return viz._drawLabel(node.datum, node.i ?? AGGREGATE_INDEX, node.level);
}

/**
    A label's whole words measured at a 1px font size; `measure` returns the
    widths of the strings it's given at that size.
*/
export const sunburstLabelMetrics = labelMetrics;

/** Resolves an arc's fill: the shape config's fill, shaded by ring on the default color path. */
function fillResolver(
  viz: Parameters<ChartEmit>[0]["viz"],
  sc: Record<string, unknown>,
): (node: PartitionFillable) => string | undefined {
  return partitionFillResolver(
    viz.schema,
    sc,
    {color: viz.ctx.sunburstDefaultColor, fill: viz.ctx.sunburstDefaultFill},
    "Path",
  );
}

/**
    Arcs a zoom-in removed stay for this frame, folding to zero width beneath
    the arcs that grow into their place; they carry no datum, so they take no
    part in hover or picking, and drop out on the next draw.
*/
function ghostNodes(
  viz: Parameters<ChartEmit>[0]["viz"],
  fillOf: (node: PartitionFillable) => string | undefined,
): SceneNode[] {
  return ((viz.ctx.sunburstGhosts ?? []) as SunburstGhost[]).map(g => {
    const arc = {...g.arc, padAngle: 0};
    return {
      type: "path",
      key: `sunburst-${g.id}`,
      d: arcPath(arc),
      arc,
      paint: {
        fill: fillOf(g),
        opacity: 1,
      },
    } as SceneNode;
  });
}

/**
    The label fade windows, as shares of a transition's eased progress: under
    the default cubic easing, 6% of the motion takes the first ~25% of the
    time, so labels are gone before their arcs visibly move, and return over
    the last ~25%, once the arcs have all but settled.
*/
export const SUNBURST_LABEL_FADE: FadeSwap = {out: 0.06, in: 0.06};

/**
    Every arc's label: straight in its box along the ring or the radius, or
    curved along the arc (see `sunburstLabelPlacements`), in the color that
    contrasts with its arc's fill.
*/
function sunburstLabels(
  viz: Parameters<ChartEmit>[0]["viz"],
  nodes: SunburstNode[],
  fillOf: (node: PartitionFillable) => string | undefined,
  pad: {padAngle: number; padPixel: number},
): SceneNode[] {
  const {padAngle, padPixel} = pad;
  const labelConfig = (userLabelConfig(viz, "Path") ?? {}) as Record<
    string,
    unknown
  >;
  const fontMin =
    typeof labelConfig.fontMin === "number" ? labelConfig.fontMin : 8;
  const fontMax =
    typeof labelConfig.fontMax === "number" ? labelConfig.fontMax : 24;
  const labelOf = (node: SunburstNode) => sunburstLabel(viz, node);
  const {boxes, curves} = sunburstLabelPlacements(viz, nodes, labelConfig, {
    labelOf,
    arcOf: node => sunburstArcGeometry(node, padAngle, padPixel),
    fontMin,
    fontMax,
  });
  const labeled = nodes.filter(n => boxes.has(n));
  const contrast = (node: SunburstNode | undefined) =>
    colorContrast((node && fillOf(node)) ?? "rgb(255, 255, 255)", markInk(viz));

  const labelNodes = emitLabels({
    data: labeled as unknown as DataPoint[],
    label: d => sunburstLabel(viz, d as unknown as SunburstNode),
    x: d => boxes.get(d as unknown as SunburstNode)!.x,
    y: d => boxes.get(d as unknown as SunburstNode)!.y,
    rotate: d => boxes.get(d as unknown as SunburstNode)!.rotate,
    aes: () => ({}),
    id: d => `sunburst-${(d as unknown as SunburstNode).id}`,
    datum: d => (d as unknown as SunburstNode).datum,
    labelBounds: d => {
      const {width, height} = boxes.get(d as unknown as SunburstNode)!;
      return {x: -width / 2, y: -height / 2, width, height};
    },
    labelConfig: {
      fontMax,
      fontMin,
      // Words wrap only at spaces; the label box was sized for whole words.
      split: sunburstSplit,
      fontResize: true,
      padding: 0,
      textAnchor: "middle",
      verticalAlign: "middle",
      fontColor: (d: DataPoint) => {
        let row = d;
        while (row && row.__d3plus__ && row.data) row = row.data as DataPoint;
        return contrast(
          (viz.ctx.sunburstNodes as Map<DataPoint, SunburstNode>).get(row),
        );
      },
      ...labelConfig,
    },
  });

  // A label never glides along with its arc: when an animated draw moves,
  // retexts, or resizes it, it fades out where it was and back in where it
  // lands (see SUNBURST_LABEL_FADE). A label whose arc stays put stays put.
  for (const n of labelNodes) (n as TextNode).fadeSwap = SUNBURST_LABEL_FADE;

  const userColor = labelConfig.fontColor;
  const curvedNodes = sunburstCurvedNodes(viz, curves, labelConfig, {
    labelOf,
    colorOf: node => {
      const color = resolveAccessor<unknown>(
        userColor,
        node.datum,
        node.i ?? AGGREGATE_INDEX,
      );
      return typeof color === "string" ? color : contrast(node);
    },
  });

  return [...labelNodes, ...curvedNodes];
}

export const sunburstEmit: ChartEmit = pairLabels(({viz, shapeData}) => {
  const nodes = (shapeData ?? []) as unknown as SunburstNode[];
  if (!nodes.length) return [];

  const sc = shapeConfigFor(viz, "Path");
  const padAngle = Number(viz.schema.padAngle) || 0;
  const padPixel = Number(viz.schema.padPixel) || 0;
  const sumFn = viz.schema.sum as (d: DataPoint) => number;
  const locale = viz.schema.locale;
  const fillOf = fillResolver(viz, sc);

  const enterArcs = (viz.ctx.sunburstEnterArcs ?? new Map()) as Map<
    string,
    SunburstArc
  >;
  const pathNodes: SceneNode[] = nodes.map(node => {
    const i = node.i ?? AGGREGATE_INDEX;
    const arc = sunburstArcGeometry(node, padAngle, padPixel);
    const fill = fillOf(node);
    return {
      type: "path",
      key: `sunburst-${node.id}`,
      d: arcPath(arc),
      arc,
      // A zoom-out sweeps a returning arc in from where it folded away.
      enterArc: enterArcs.has(node.id)
        ? {...enterArcs.get(node.id)!, padAngle: 0}
        : undefined,
      datum: node.datum,
      index: i,
      paint: {
        fill: textureFill(sc, node.datum, i, fill),
        stroke: resolveAccessor<string>(sc.stroke, node.datum, i),
        strokeWidth: resolveAccessor<number>(sc.strokeWidth, node.datum, i),
        // Explicit, so an exiting arc fades from a real starting opacity.
        opacity: resolveAccessor<number>(sc.opacity, node.datum, i) ?? 1,
      },
      aria: {
        label: `${viz._drawLabel(node.datum, i, node.level)}, ${sumFn(node.datum)}, ${formatAbbreviate(node.share * 100, locale)}%`,
      },
    } as SceneNode;
  });

  const imageNodes = backgroundImageNodes(sc, pathNodes, k => [
    nodes[k].datum,
    nodes[k].i ?? AGGREGATE_INDEX,
  ]);

  const ghosts = ghostNodes(viz, fillOf);

  const labelNodes = sunburstLabels(viz, nodes, fillOf, {padAngle, padPixel});

  // The center slot is hollow until a drill-down fills it with the focused node.
  const radii = viz.ctx.sunburstRadii as [number, number][] | undefined;
  const hollow = radii && !nodes.some(n => n.depth === 0);
  const center = hollow
    ? centerLabelNodes(viz, {radius: radii[0][1]}, sumFn)
    : [];

  return [...ghosts, ...pathNodes, ...imageNodes, ...labelNodes, ...center];
});
