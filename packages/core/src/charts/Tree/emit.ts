/**
    `treeEmit` — Path (links) + per-shape-type nodes, stashed by the layout
    stage on `viz.ctx`. Emits flat SceneNodes directly (no transient Shape
    compute pass).
*/

import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import constant from "../../utils/constant.js";
import {emitLabels} from "../../shapes/emitLabels.js";
import {
  paintFromShapeConfig,
  resolveAccessor,
  shapeConfigFor,
  userLabelConfig,
} from "../features/emitHelpers.js";
import {backgroundImageNode} from "../features/backgroundImageEmit.js";
import {outlineReach} from "../features/nodeOutline.js";
import {AGGREGATE_INDEX} from "../features/rowIndex.js";
import type {ChartEmit} from "../definition/ChartDefinition.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {nodeLabel} from "./nodeLabel.js";
import {emitRadialTreeLabels} from "./radialLabels.js";
import type {RadialLabels} from "./radialLabels.js";
import {pairLabels} from "../features/labelLayering.js";
import {textHalo} from "../features/textHalo.js";
import {chartBackground} from "../viz/backgroundInk.js";

interface ShapeGroup {
  key: string;
  values: DataPoint[];
}

type TreeShapeConfig = {
  id: (d: DataPoint, i: number) => string;
  label: (d: DataPoint, i: number) => unknown;
  labelConfig: Record<string, unknown>;
  labelBounds: (
    d: DataPoint,
    i: number,
    s: Record<string, number>,
  ) => Record<string, number>;
};

/**
    Geometry per shape kind: returns the SceneNode fields that vary by
    kind (`type`, geometry coords) plus an `aes` record used by
    labelBounds. The position of the shape is taken from the node datum's
    `x` and `y` (Tree layout sets these on every TreeNode).
*/
function geometryFor(
  shapeKind: string,
  d: DataPoint & {
    x?: number;
    y?: number;
    data?: DataPoint;
    i?: number;
    row?: number;
  },
  config: Record<string, unknown>,
): {geom: Record<string, unknown>; aes: Record<string, number>} | null {
  const dataD = (d.data ?? d) as DataPoint;
  const i = d.row ?? AGGREGATE_INDEX;
  const x = (d.x ?? 0) as number;
  const y = (d.y ?? 0) as number;
  switch (shapeKind) {
    case "Circle": {
      const r = Number(resolveAccessor<number>(config.r, dataD, i) ?? 0);
      return {
        geom: {type: "circle", cx: x, cy: y, r},
        aes: {r},
      };
    }
    case "Rect": {
      const w = Number(resolveAccessor<number>(config.width, dataD, i) ?? 0);
      const h = Number(resolveAccessor<number>(config.height, dataD, i) ?? 0);
      return {
        geom: {type: "rect", x: x - w / 2, y: y - h / 2, width: w, height: h},
        aes: {width: w, height: h},
      };
    }
    case "Path": {
      const dStr = String(resolveAccessor<string>(config.d, dataD, i) ?? "");
      return {
        geom: {type: "path", d: dStr},
        aes: {},
      };
    }
    default:
      return null;
  }
}

type TreeLinkNode = DataPoint & {
  x?: number;
  y?: number;
  theta?: number;
  rho?: number;
  data?: DataPoint;
  i?: number;
  row?: number;
  depth?: number;
  parent?: TreeLinkNode;
  /** Set on each link to a node with more than one parent. */
  linkKey?: string;
};

/**
    How far out from a node's center a link leaving it along `angle`
    starts: on the outline of the shape the node draws as (see
    `outlineReach`), where the middle of the link's end meets it. A link
    leaves its node square to the node's side, and stays clear of the
    box the node takes up, which keyboard focus moves between.
*/
function treeNodeReach(
  viz: VizInstance,
  d: TreeLinkNode,
  chartShapeConfig: TreeShapeConfig,
  angle: number,
): number {
  const shapeAccessor = viz.schema.shape as (d: DataPoint) => string;
  const shape = shapeAccessor((d.data ?? d) as DataPoint);
  const merged = {...shapeConfigFor(viz, shape), ...chartShapeConfig};
  const aes = geometryFor(shape, d, merged)?.aes;
  if (!aes) return 0;
  return outlineReach({shape, ...aes}, angle);
}

/**
    The direction (radians) a link leaves its child node in, toward the
    parent, and the one it leaves the parent in. A radial link runs along
    the child's spoke, and leaves its parent along the parent's (or along
    the child's, from a parent at the center).
*/
function linkDirections(
  viz: VizInstance,
  d: TreeLinkNode,
): {child: number; parent: number} {
  const orient = viz.schema.orient;
  if (orient !== "radial") {
    const toParent = orient === "vertical" ? -Math.PI / 2 : Math.PI;
    return {child: toParent, parent: toParent + Math.PI};
  }
  const spoke = (theta = 0) => theta - Math.PI / 2;
  const p = d.parent;
  const out = p && (p.rho ?? 0) > 0 ? p.theta : d.theta;
  return {child: spoke(d.theta) + Math.PI, parent: spoke(out)};
}

/** The links between each node and its parent, keyed by the node they lead to. */
function treeLinkNodes(
  viz: VizInstance,
  linksData: TreeLinkNode[],
  linkD: (d: DataPoint, reach: {child: number; parent: number}) => string,
  chartShapeConfig: TreeShapeConfig,
): SceneNode[] {
  const out: SceneNode[] = [];
  const pathConfig = shapeConfigFor(viz, "Path");
  for (let i = 0; i < linksData.length; i++) {
    const d = linksData[i];
    const datum = (d.data ?? d) as DataPoint;
    const row = d.row ?? AGGREGATE_INDEX;
    const paint = paintFromShapeConfig(pathConfig, datum, row);
    const reach = (n: TreeLinkNode | undefined, angle: number) =>
      n ? treeNodeReach(viz, n, chartShapeConfig, angle) : 0;
    // The link is keyed by the node it leads to.
    const id = chartShapeConfig.id(d, d.i ?? i);
    // Translate the path's local coords (relative to the source's
    // position) by the node's x/y.
    const tx = d.x ?? 0;
    const ty = d.y ?? 0;
    out.push({
      type: "path",
      key: `tree-link-${d.linkKey ?? id}`,
      d: linkD(d, {
        child: reach(d, linkDirections(viz, d).child),
        parent: reach(d.parent, linkDirections(viz, d).parent),
      }),
      datum,
      index: row,
      paint,
      transform: {x: tx, y: ty},
      aria: {label: `${nodeLabel(viz, datum, row)}.`},
    } as SceneNode);
  }
  return out;
}

export const treeEmit: ChartEmit = pairLabels(({viz}) => {
  const linksData = viz.ctx.linksData as TreeLinkNode[] | undefined;
  const linkD = viz.ctx.linkD as
    | ((d: DataPoint, reach: {child: number; parent: number}) => string)
    | undefined;
  const shapeGroups = viz.ctx.shapeGroups as ShapeGroup[] | undefined;
  const chartShapeConfig = viz.ctx.shapeConfig as TreeShapeConfig | undefined;
  if (!shapeGroups || !chartShapeConfig) return [];

  const radialLabels = viz.ctx.radialLabels as RadialLabels | undefined;
  const out: SceneNode[] = [];

  // Links (Path nodes between parent and child).
  if (linksData && linksData.length && linkD)
    out.push(...treeLinkNodes(viz, linksData, linkD, chartShapeConfig));

  // Per-shape-kind node groups.
  for (const {key: shapeKind, values} of shapeGroups) {
    if (!values.length) continue;
    const vizShapeConfig = shapeConfigFor(viz, shapeKind);
    // Chart-specific shapeConfig overrides (label, labelBounds, etc.).
    const merged = {...vizShapeConfig, ...chartShapeConfig};

    type Node = DataPoint & {
      x?: number;
      y?: number;
      data?: DataPoint;
      i?: number;
      row?: number;
      depth?: number;
    };
    const nodes: Node[] = values as unknown as Node[];
    const images: SceneNode[] = [];

    for (let i = 0; i < nodes.length; i++) {
      const d = nodes[i];
      const datum = (d.data ?? d) as DataPoint;
      const g = geometryFor(shapeKind, d, merged);
      if (!g) continue;
      const id = chartShapeConfig.id(d, i);
      const row = d.row ?? AGGREGATE_INDEX;
      const paint = paintFromShapeConfig(merged, datum, row);
      const node = {
        ...g.geom,
        key: `tree-${shapeKind}-${id}`,
        datum,
        index: row,
        paint,
        aria: {label: `${nodeLabel(viz, datum, row)}.`},
      } as SceneNode;
      out.push(node);
      const image = backgroundImageNode(merged, node, datum, row);
      if (image) images.push(image);
    }
    out.push(...images);
    if (radialLabels) continue;

    // Labels via the chart-specific labelBounds/label/labelConfig.
    const labelNodes = emitLabels({
      data: nodes as DataPoint[],
      label: d => chartShapeConfig.label(d, (d as Node).row ?? AGGREGATE_INDEX),
      x: d => (d as Node).x ?? 0,
      y: d => (d as Node).y ?? 0,
      aes: d => geometryFor(shapeKind, d as Node, merged)?.aes ?? {},
      rotate: constant(0),
      id: (d, i) => chartShapeConfig.id(d, i),
      labelBounds: (d, _i, aes) =>
        chartShapeConfig.labelBounds(
          d,
          (d as Node).row ?? AGGREGATE_INDEX,
          aes as Record<string, number>,
        ),
      labelConfig: {
        ...userLabelConfig(viz, shapeKind),
        ...chartShapeConfig.labelConfig,
      },
    });
    // A shared node's links run through and under labels, which draw
    // over a halo.
    out.push(
      ...(viz.ctx.treeLabelHalo
        ? textHalo(labelNodes, chartBackground(viz), text =>
            Math.max(2, Math.round((text.font.size ?? 10) / 4)),
          )
        : labelNodes),
    );
  }

  // A radial tree's labels, along their spokes.
  if (radialLabels)
    out.push(
      ...emitRadialTreeLabels(viz, radialLabels, d =>
        chartShapeConfig.id(d, (d.i ?? 0) as number),
      ),
    );

  return out;
});
