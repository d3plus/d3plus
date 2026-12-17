/**
    While Network's clusters collapse (see `clusterCollapse.ts`), each open
    cluster is drawn over a soft hull around its members, under its links
    and nodes. Clicking the hull, or the cluster's name, closes the cluster
    again (see `closeClusters`).
*/

import {polygonHull} from "d3-polygon";
import {curveCatmullRomClosed, line} from "d3-shape";
import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import type {Point} from "../features/polyline.js";
import {paintFromShapeConfig, shapeConfigFor} from "../features/emitHelpers.js";
import {legendHighlight} from "../features/linkInteraction.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {setMarkCursor} from "../viz/setCursor.js";
import {tooltipEnabled} from "../viz/tooltipEnabled.js";
import {
  collapsesClusters,
  openClusterNode,
  openClusters,
} from "./clusterCollapse.js";
import {closeClusters} from "./clusterCollapseEvents.js";
import type {ClusterState} from "./clusters.js";

/** How far a hull reaches past its members' edges, in pixels. */
export const HULL_PADDING = 10;

/** The cluster (by its hub's id) each hull's row stands for. */
const hullRows = new WeakMap<object, string>();

/** The hub id of the open cluster a hull or cluster-name row stands for. */
export function hullCluster(d: unknown): string | undefined {
  return d && typeof d === "object" ? hullRows.get(d) : undefined;
}

/** The row a cluster's hull and name report to handlers, kept across draws. */
function hullRow(viz: VizInstance, hub: string, name: string): DataPoint {
  const rows = ((viz.ctx.clusterHullRows as Map<string, DataPoint>) ??=
    new Map());
  let row = rows.get(hub);
  if (!row || row.cluster !== name) {
    row = {cluster: name};
    rows.set(hub, row);
    hullRows.set(row, hub);
  }
  return row;
}

/**
    A smooth closed outline around circles, `padding` past each one's
    edge, or undefined for none.
*/
export function hullPath(
  circles: readonly {x: number; y: number; r: number}[],
  padding: number,
): string | undefined {
  const corners = circles.flatMap(({x, y, r}) => {
    const d = r + padding;
    return Array.from({length: 12}, (_, k): Point => [
      x + d * Math.cos((k * Math.PI) / 6),
      y + d * Math.sin((k * Math.PI) / 6),
    ]);
  });
  const hull = corners.length >= 3 ? polygonHull(corners) : null;
  if (!hull) return undefined;
  const path = line().curve(curveCatmullRomClosed)(hull);
  return path ? `${path}Z` : undefined;
}

/**
    The hull under each open cluster with two or more drawn members, in its
    cluster's color, keyed `network-cluster-hull-<index>`. Its row (see
    `hullCluster`) names the cluster; its accessible name says clicking
    collapses it. Empty while clusters don't collapse.
    @param nodes The drawn nodes.
*/
export function openClusterHulls(
  viz: VizInstance,
  nodes: readonly {
    id: string;
    x: number;
    y: number;
    r: number;
    data?: DataPoint;
    i?: number;
  }[],
): SceneNode[] {
  const state = viz.ctx.clusterState as ClusterState | undefined;
  const open = openClusters(viz);
  if (!state || !open.size || !collapsesClusters(viz)) return [];
  const byId = new Map(nodes.map(n => [n.id, n]));
  const config = shapeConfigFor(viz, "Circle");
  return state.clusters.flatMap((cluster): SceneNode[] => {
    if (!open.has(cluster.hub)) return [];
    const members = cluster.ids.flatMap(id => byId.get(id) ?? []);
    const d = members.length > 1 ? hullPath(members, HULL_PADDING) : undefined;
    if (!d) return [];
    const first = members[0];
    const {fill} = paintFromShapeConfig(
      config,
      first.data ?? (first as unknown as DataPoint),
      first.i ?? 0,
    );
    const color = fill && fill !== "none" ? fill : "#999";
    return [
      {
        type: "path",
        key: `network-cluster-hull-${cluster.index}`,
        // Its own group, so nearest-point hover leaves a click on it to it.
        interactionGroup: "cluster",
        d,
        datum: hullRow(viz, cluster.hub, cluster.name),
        aria: {
          label: `${viz.schema.translate("Collapse {0}", undefined, cluster.name)}`,
        },
        paint: {
          fill: color,
          fillOpacity: 0.12,
          stroke: color,
          strokeOpacity: 0.4,
          strokeWidth: 1,
          vectorEffect: "non-scaling-stroke",
        },
      } as SceneNode,
    ];
  });
}

/**
    The cluster names with each open cluster's name made clickable: it
    reports the cluster's hull row (see `hullCluster`), so clicking it
    closes the cluster too. Other names stay inert.
*/
export function clickableClusterNames(
  viz: VizInstance,
  scene: SceneNode[],
): SceneNode[] {
  const state = viz.ctx.clusterState as ClusterState | undefined;
  const open = openClusters(viz);
  if (!state || !open.size || !collapsesClusters(viz)) return scene;
  const mark = (node: SceneNode): SceneNode => {
    if (node.type === "group")
      return {...node, children: node.children.map(mark)};
    const index = /^network-cluster-label-(\d+)/.exec(`${node.key}`)?.[1];
    const cluster = state.clusters.find(c => `${c.index}` === index);
    if (node.type !== "text" || !cluster || !open.has(cluster.hub)) return node;
    return {
      ...node,
      interactive: true,
      datum: hullRow(viz, cluster.hub, cluster.name),
    } as SceneNode;
  };
  return scene.map(mark);
}

/**
    What hovering an open cluster's hull or name highlights: its members
    and the links between them, as hovering its legend entry does (see
    `legendHighlight`), and its own hull and name.
    @param row The row of the node the cluster closes into (see `openClusterNode`).
*/
export function hullHighlight(
  viz: VizInstance,
  hub: string,
  row: DataPoint,
  i: number,
): (d: DataPoint, i: number) => boolean {
  const members = legendHighlight(viz, row, i);
  return (h, hi) => hullCluster(h) === hub || members(h, hi);
}

/**
    Over an open cluster's hull or name: the pointer, the cluster
    highlighted (see `hullHighlight`) through `hover`, and the tooltip of
    the node it closes into (see `openClusterNode`), drawn by `show`, with
    "Click to Collapse" at its foot. Returns whether `d` was one.
*/
export function hullHover(
  viz: VizInstance,
  d: unknown,
  hover: (highlight: ((d: DataPoint, i: number) => boolean) | false) => void,
  show: (row: DataPoint, i: number) => void,
): boolean {
  const hub = hullCluster(d);
  if (hub === undefined) return false;
  const node = openClusterNode(viz, hub);
  hover(node ? hullHighlight(viz, hub, node.data, node.i) : false);
  if (node) show(node.data, node.i);
  else viz._tooltipClass?.data([]).render();
  setMarkCursor(viz, true);
  const tooltip = viz._tooltipClass;
  if (node && tooltip && tooltipEnabled(viz, node.data, node.i))
    tooltip
      .footer(viz.schema.translate("Click to Collapse") as string)
      .render();
  return true;
}

/**
    Closes the open cluster whose hull or name `d` is, after `clear` lets
    go of its highlight. Returns whether it was one.
*/
export function hullClick(
  viz: VizInstance,
  d: unknown,
  clear: () => void = () => undefined,
): boolean {
  const hub = hullCluster(d);
  if (hub === undefined) return false;
  clear();
  closeClusters(viz, [hub]);
  return true;
}
