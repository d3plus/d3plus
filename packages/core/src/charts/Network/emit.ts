/**
    `networkEmit` — link Paths + per-shape-type node groups. Emits flat
    SceneNodes directly (no transient Shape compute pass).
*/

import {colorContrast} from "@d3plus/color";
import type {DataPoint} from "@d3plus/data";
import type {Bounds} from "@d3plus/math";
import type {Paint, SceneNode} from "@d3plus/render";

import constant from "../../utils/constant.js";
import {emitLabels, shapeLabelDefaults} from "../../shapes/emitLabels.js";
import {chartBounds} from "../features/chartGeometry.js";
import {
  emitOutsideLabels,
  insideFontMin,
  layoutCircleLabels,
  outsideLabels,
} from "../features/circleLabels.js";
import type {
  CircleLabelItem,
  CircleLabelLayout,
} from "../features/circleLabels.js";
import {
  edgeArrowTrims,
  emphasizedArrowEdge,
  scaledArrowSize,
  scaledStrokeWidth,
  straightEdgeArrows,
  straightEdgeD,
} from "../features/edgeArrows.js";
import type {ArrowEdge, ArrowValue} from "../features/edgeArrows.js";
import {
  drawNodeLabel,
  paintFromShapeConfig,
  resolveAccessor,
  shapeConfigFor,
  userLabelConfig,
} from "../features/emitHelpers.js";
import {backgroundImageNode} from "../features/backgroundImageEmit.js";
import {
  linkAriaLabel,
  linkHitPath,
  linkMeta,
} from "../features/linkInteraction.js";
import type {LinkDatum} from "../features/linkInteraction.js";
import {linkColorResolver} from "../features/linkColor.js";
import type {LinkEnds} from "../features/linkColor.js";
import {segmentMidpoint} from "../features/linkLabelGeometry.js";
import type {LinkAnchor} from "../features/linkLabelGeometry.js";
import {selfLoopArrows, selfLoopD} from "../features/selfLoops.js";
import type {SelfLoopGeometry} from "../features/selfLoops.js";
import {emitLinkLabels} from "../features/linkLabels.js";
import {curvePoints} from "../features/linkLabelPath.js";
import {networkClusterLabels} from "./clusterLabels.js";
import type {ChartEmit} from "../definition/ChartDefinition.js";
import {bundledLinkAnchor, bundledLinkEdge, bundledLinkPath} from "./bundle.js";
import type {CircleNetwork} from "./circleLayout.js";
import {circleNodeLabels} from "./circleNodeLabels.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {pairLabels} from "../features/labelLayering.js";
import {polylineSegments} from "../features/labelSlots.js";
import type {LabelSegment, LabelSlot} from "../features/labelSlots.js";
import {networkLive} from "./liveForce.js";
import {collapsedAriaLabel} from "./clusterCollapseEvents.js";
import {clickableClusterNames, openClusterHulls} from "./clusterHulls.js";
import {mergeStemArrows, sharedStems, stemArrowSizes} from "./stemArrows.js";

export interface NetworkLink {
  source: DataPoint & {x: number; y: number};
  target: DataPoint & {x: number; y: number};
  size?: number;
  datum?: LinkDatum;
  loop?: SelfLoopGeometry;
  points?: [number, number][];
  /** Where a routed link's label goes (see `routeHierarchicalLinks`). */
  labelAt?: LinkAnchor;
  /** The stems a routed link shares with others. */
  stems?: {source: string; target: string};
}
type NetworkNode = DataPoint & {
  __d3plus__?: true;
  data?: DataPoint;
  i?: number;
  id: string;
  shape: string;
  x: number;
  y: number;
  r: number;
  width?: number;
  height?: number;
};
interface NetworkCtx {
  links: NetworkLink[];
  linkConfig: Record<string, unknown>;
  linkD: (d: NetworkLink) => string;
  nodeGroups: [string, NetworkNode[]][];
  nodeShapeConfig: Record<string, unknown>;
  /** The circle, and its nodes' labels, under `layout: "circle"`. */
  circle?: CircleNetwork;
}

/**
    A link's visible stroke and arrowheads (straight, center-to-center,
    along its loop, or along its bundle), drawn `scale` times as wide (see
    `emphasizedArrowEdge`): cut short at each node's outline, or at its
    arrowheads' bases (see `edgeArrowTrims`), so the line doesn't overlap
    them. `arrowSize` sets its heads' size at `scale`, for a link sharing a
    stem (see `stemArrowSizes`).
*/
function networkLinkEdge(
  viz: VizInstance,
  link: NetworkLink,
  datum: DataPoint,
  i: number,
  paint: Paint,
  keyPrefix: string,
  scale: number,
  arrowSize?: (scale: number) => number,
): ArrowEdge {
  const common = {
    arrows: viz.schema.arrows as ArrowValue,
    arrowSize: arrowSize
      ? arrowSize(scale)
      : scaledArrowSize(viz.schema.arrowSize, scale),
    strokeWidth: scaledStrokeWidth(
      typeof paint.strokeWidth === "number" ? paint.strokeWidth : undefined,
      scale,
    ),
    datum,
    i,
    keyPrefix,
    fill: typeof paint.stroke === "string" ? paint.stroke : undefined,
  };
  const trims = edgeArrowTrims(common);
  if (link.loop)
    return {
      d: selfLoopD(link.loop, trims),
      arrows: selfLoopArrows({...common, loop: link.loop}),
    };
  if (link.points)
    return bundledLinkEdge(viz, {...link, points: link.points}, common);
  const ends = {
    source: link.source as NetworkNode,
    target: link.target as NetworkNode,
  };
  return {
    d: straightEdgeD(ends.source, ends.target, trims),
    arrows: straightEdgeArrows({...common, ...ends}),
  };
}

/**
    Link Paths, one per resolved `c.links` entry, each followed by a wider
    transparent hit path over it and its arrowheads. Arrowheads on a stem
    routed links share are drawn once, after every link (see
    `mergeStemArrows`).
*/
function emitNetworkLinks(viz: VizInstance, c: NetworkCtx): SceneNode[] {
  const linkColor = linkColorResolver(viz);
  const drawn = c.links.flatMap(link => {
    const datum = link.datum;
    if (!datum) return [];
    const i = linkMeta(datum)!.index;
    const paint = paintFromShapeConfig(c.linkConfig, datum, i);
    // Link's strokeWidth comes from the layout-injected `d.size`.
    if (typeof link.size === "number") paint.strokeWidth = link.size;
    const stroke = linkColor(datum, link as unknown as LinkEnds);
    if (stroke) paint.stroke = stroke;
    const strokeWidth =
      typeof paint.strokeWidth === "number" ? paint.strokeWidth : undefined;
    return [{link, datum, index: i, paint, stems: link.stems, strokeWidth}];
  });
  const stems = sharedStems(viz, drawn);
  const sizes = stemArrowSizes(viz, drawn, stems);
  const paths: SceneNode[][] = [];
  const arrows: SceneNode[][] = [];
  drawn.forEach(({link, datum, index: i, paint}, k) => {
    const srcId = (link.source as DataPoint).id ?? "";
    const tgtId = (link.target as DataPoint).id ?? "";
    const key = networkLinkKey(link, i);
    // Optional directional arrowheads at the node boundary.
    const edge = emphasizedArrowEdge(scale =>
      networkLinkEdge(
        viz,
        link,
        datum,
        i,
        paint,
        `network-arrow-${srcId}-${tgtId}-${i}`,
        scale,
        sizes[k],
      ),
    );
    paths.push([
      {
        type: "path",
        key,
        d: edge.d,
        ...(edge.emphasis ? {emphasis: edge.emphasis} : {}),
        datum,
        index: i,
        paint,
        aria: {label: linkAriaLabel(viz, datum)},
      } as SceneNode,
      linkHitPath(key, c.linkD(link), datum, paint.strokeWidth) as SceneNode,
    ]);
    arrows.push(edge.arrows);
  });
  const shared = mergeStemArrows(drawn, stems, arrows, (k, end) => {
    const node = drawn[k].link[end];
    return [node.x, node.y];
  });
  return [...paths.flatMap((p, k) => [...p, ...arrows[k]]), ...shared];
}

/** A link's scene key. */
const networkLinkKey = (link: NetworkLink, i: number): string =>
  `network-link-${(link.source as DataPoint).id ?? ""}-${(link.target as DataPoint).id ?? ""}-${i}`;

/**
    The link labels, at the middle of each link's run between its nodes (a
    loop's far point), clear of every node and every node label placed
    beside its node.
*/
function networkLinkLabels(
  viz: VizInstance,
  c: NetworkCtx,
  placed: Map<NetworkNode, CircleLabelLayout>,
  taken: Bounds[] = [],
): SceneNode[] {
  if (!c.links?.length) return [];
  const beside = [...placed.values()].flatMap(p =>
    p.position === "outside" ? [p.box] : [],
  );
  const nodes = c.nodeGroups.flatMap(([, values]) => values);
  return emitLinkLabels(
    viz,
    c.links.flatMap(link => {
      if (!link.datum) return [];
      const i = linkMeta(link.datum)!.index;
      return [
        {
          key: networkLinkKey(link, i),
          link,
          i,
          anchor: link.loop
            ? link.loop.apex
            : link.labelAt
              ? link.labelAt
              : link.points
                ? bundledLinkAnchor({...link, points: link.points})
                : link.source && link.target
                  ? segmentMidpoint(
                      [link.source.x, link.source.y],
                      [link.target.x, link.target.y],
                      (link.source as NetworkNode).r ?? 0,
                      (link.target as NetworkNode).r ?? 0,
                    )
                  : null,
          path: link.loop
            ? curvePoints(link.loop.d)
            : link.points && !link.labelAt
              ? bundledLinkPath({...link, points: link.points})
              : null,
          priority: link.size,
        },
      ];
    }),
    {
      circles: nodes
        .filter(n => n.shape !== "Rect")
        .map(n => ({x: n.x, y: n.y, r: n.r})),
      boxes: nodes
        .filter(n => n.shape === "Rect")
        .map(n => {
          const w = n.width ?? n.r * 2;
          const h = n.height ?? n.r * 2;
          return {x: n.x - w / 2, y: n.y - h / 2, width: w, height: h};
        })
        .concat(beside, taken),
    },
  );
}

/** One node's Circle or Rect SceneNode, or null for any other shape kind. */
function networkNode(
  shapeKind: string,
  d: NetworkNode,
  merged: Record<string, unknown>,
  base: {datum: DataPoint; paint: Paint; aria: {label: string}; index: number},
  i: number,
): SceneNode | null {
  const key = `network-${shapeKind}-${d.id}`;
  if (shapeKind === "Circle")
    return {type: "circle", key, cx: d.x, cy: d.y, r: d.r, ...base};
  if (shapeKind === "Rect") {
    const w = Number(
      d.width ?? resolveAccessor<number>(merged.width, base.datum, i) ?? 0,
    );
    const h = Number(
      d.height ?? resolveAccessor<number>(merged.height, base.datum, i) ?? 0,
    );
    return {
      type: "rect",
      key,
      x: d.x - w / 2,
      y: d.y - h / 2,
      width: w,
      height: h,
      ...base,
    };
  }
  return null;
}

/** Every link's run as segments, for node labels to keep clear of. */
export function networkLinkSegments(
  links: readonly NetworkLink[],
): LabelSegment[] {
  return links.flatMap(link =>
    link.loop
      ? polylineSegments(curvePoints(link.loop.d))
      : link.points
        ? polylineSegments(link.points)
        : link.source && link.target
          ? polylineSegments([
              [link.source.x, link.source.y],
              [link.target.x, link.target.y],
            ])
          : [],
  );
}

/**
    Places the Circle nodes' labels among every node (see `labelPosition`):
    a label beside no side of its node slides along one, crossing as few
    links as it can. On a frame of the live layout or a drag, each label
    keeps the slot it held while that slot stays open, so labels don't jump
    from side to side as their nodes move.
*/
function placeNetworkLabels(
  viz: VizInstance,
  c: NetworkCtx,
): Map<NetworkNode, CircleLabelLayout> {
  const labelFn = c.nodeShapeConfig.label as
    ((d: NetworkNode, i: number) => unknown) | undefined;
  const items: CircleLabelItem<NetworkNode>[] = [];
  for (const [shapeKind, values] of c.nodeGroups) {
    const circle = shapeKind === "Circle";
    const cfg = {...shapeConfigFor(viz, shapeKind), ...c.nodeShapeConfig};
    const labelConfig = (cfg.labelConfig ?? {}) as Record<string, unknown>;
    values.forEach((d, i) => {
      const datum = (d.data ?? d) as DataPoint;
      const index = d.i ?? i;
      // A Rect node is an obstacle the size of the circle around it.
      const r = circle
        ? d.r
        : Math.hypot(d.width ?? 0, d.height ?? 0) / 2 || d.r;
      items.push({
        key: d,
        datum,
        index,
        x: d.x,
        y: d.y,
        r,
        text: circle && labelFn ? labelFn(d, i) : undefined,
        inside: {
          width: d.r * 1.5,
          height: d.r * 1.5,
          padding: (resolveAccessor<number | string>(
            labelConfig.padding,
            datum,
            index,
          ) ?? shapeLabelDefaults.padding) as number | string,
          font: {
            family: resolveAccessor<string | string[]>(
              labelConfig.fontFamily,
              datum,
              index,
            ),
            weight: resolveAccessor<string | number>(
              labelConfig.fontWeight,
              datum,
              index,
            ),
          },
        },
      });
    });
  }
  const {width, height} = chartBounds(viz);
  const live = viz._facetStep ? undefined : networkLive(viz);
  const held = live?.frameDraw ? live.labelSlots : undefined;
  const placed = layoutCircleLabels(
    viz,
    items,
    {x: 0, y: 0, width, height},
    [],
    {
      segments: networkLinkSegments(c.links ?? []),
      previous: held && (d => held.get(d.id)),
    },
  );
  if (live) live.labelSlots = labelSlots(placed);
  return placed;
}

/** The slot each node's label took beside it, by node id. */
function labelSlots(
  placed: Map<NetworkNode, CircleLabelLayout>,
): Map<string, LabelSlot> {
  const out = new Map<string, LabelSlot>();
  for (const [d, p] of placed)
    if (p.position === "outside")
      out.set(d.id, {side: p.side, slide: p.slide ?? 0});
  return out;
}

/**
    One node group's labels: inside each node (the bounds are its shape's
    aes: a square within a circle, a rect's own box), or beside a Circle node
    where `labelPosition` moved it.
*/
function networkNodeLabels(
  viz: VizInstance,
  c: NetworkCtx,
  shapeKind: string,
  values: NetworkNode[],
  merged: Record<string, unknown>,
  placed: Map<NetworkNode, CircleLabelLayout>,
): SceneNode[] {
  const labelFn = c.nodeShapeConfig.label as
    ((d: NetworkNode, i: number) => unknown) | undefined;
  if (!labelFn) return [];
  if (c.circle) return circleNodeLabels(viz, c.circle, values, labelFn);
  const circle = shapeKind === "Circle";
  const inside = (d: NetworkNode): boolean => {
    const p = placed.get(d);
    return !p || p.position === "inside";
  };
  const baseConfig = (merged.labelConfig as Record<string, unknown>) ?? {
    fontResize: true,
  };
  const userConfig = userLabelConfig(viz, shapeKind);
  const fontMin = userConfig.fontMin ?? baseConfig.fontMin;
  const labelNodes = emitLabels({
    data: values as DataPoint[],
    label: (d, i) =>
      inside(d as NetworkNode) ? labelFn(d as NetworkNode, i) : false,
    x: d => (d as NetworkNode).x,
    y: d => (d as NetworkNode).y,
    aes: d => {
      const n = d as NetworkNode;
      if (circle) return {r: n.r, width: n.r * 2, height: n.r * 2};
      return {width: n.width ?? 0, height: n.height ?? 0};
    },
    rotate: constant(0),
    id: d => `network-label-${(d as NetworkNode).id}`,
    labelBounds: (_d, _i, aes) => {
      const a = aes as {r?: number; width?: number; height?: number};
      if (circle) {
        const r = a.r ?? 0;
        return {width: r * 1.5, height: r * 1.5, x: -r * 0.75, y: -r * 0.75};
      }
      const w = a.width ?? 0;
      const h = a.height ?? 0;
      return {width: w, height: h, x: -w / 2, y: -h / 2};
    },
    labelConfig: {
      ...baseConfig,
      fontColor: (d: {data?: NetworkNode}) => {
        const node = (d.data ?? d) as NetworkNode;
        const fill = resolveAccessor<string>(
          merged.fill,
          (node.data ?? node) as DataPoint,
          node.i ?? 0,
        );
        return colorContrast(
          typeof fill === "string" ? fill : "rgb(255, 255, 255)",
          viz.schema.colorDefaults,
        );
      },
      ...userConfig,
      fontMin: (rec: DataPoint, i: number) =>
        insideFontMin(
          viz,
          placed.get(rec.data as NetworkNode),
          resolveAccessor<number>(fontMin, rec, i) ??
            shapeLabelDefaults.fontMin,
        ),
    },
  });
  if (!circle) return labelNodes;
  const mine = new Map(
    values.filter(d => placed.has(d)).map(d => [d, placed.get(d)!]),
  );
  const beside = outsideLabels(mine, d => ({
    id: `network-label-${d.id}`,
    datum: d as DataPoint,
  }));
  return [...labelNodes, ...emitOutsideLabels(viz, beside)];
}

export const networkEmit: ChartEmit = pairLabels(({viz}) => {
  const c = viz.ctx.networkCtx as NetworkCtx | undefined;
  if (!c) return [];
  const out: SceneNode[] = [];

  const placed =
    c.nodeGroups?.length && !c.circle
      ? placeNetworkLabels(viz, c)
      : new Map<NetworkNode, CircleLabelLayout>();
  const drawn = (c.nodeGroups ?? []).flatMap(([, values]) => values);
  out.push(...openClusterHulls(viz, drawn));
  if (c.links && c.links.length) out.push(...emitNetworkLinks(viz, c));
  const clusters = networkClusterLabels(viz, drawn, placed);
  out.push(...clickableClusterNames(viz, clusters.scene));
  out.push(...networkLinkLabels(viz, c, placed, clusters.boxes));

  if (c.nodeGroups && c.nodeGroups.length) {
    for (const [shapeKind, values] of c.nodeGroups) {
      if (!values.length) continue;
      const vizCfg = shapeConfigFor(viz, shapeKind);
      const merged = {...vizCfg, ...c.nodeShapeConfig};
      const nodes: SceneNode[] = [];

      for (let i = 0; i < values.length; i++) {
        const d = values[i];
        const datum = (d.data ?? d) as DataPoint;
        const paint = paintFromShapeConfig(merged, datum, d.i ?? i);
        // Nodes are data shapes: keep their stroke a constant screen width as the
        // network zooms (the links above deliberately scale with the zoom, so
        // heavier connections read as heavier when zoomed in).
        if (paint.vectorEffect === undefined)
          paint.vectorEffect = "non-scaling-stroke";
        const sizeFn = viz._size as
          ((d: DataPoint, i: number) => unknown) | undefined;
        const validSize = sizeFn ? `, ${sizeFn(datum, d.i ?? i)}` : "";
        const aria = {
          label:
            collapsedAriaLabel(viz, datum) ??
            `${drawNodeLabel(viz, d, i)}${validSize}.`,
        };
        const node = networkNode(
          shapeKind,
          d,
          merged,
          {datum, paint, aria, index: d.i ?? i},
          d.i ?? i,
        );
        // Other shape kinds: skipped (Network's default is Circle).
        if (!node) continue;
        nodes.push(node);
        const image = backgroundImageNode(merged, node, datum, d.i ?? i);
        if (image) nodes.push(image);
      }
      // Each node's image paints with it, as its labels do (see
      // `labelsWithShapes`), so a node drawn over another covers them.
      out.push(
        ...nodes,
        ...networkNodeLabels(viz, c, shapeKind, values, merged, placed),
      );
    }
  }

  return out;
});
