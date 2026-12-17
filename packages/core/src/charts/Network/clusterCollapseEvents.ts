/**
    Opening and closing Network's collapsed clusters (see
    `clusterCollapse.ts`): clicking a collapsed node (or its cluster's
    legend entry) opens it, its members growing out of it as the chart
    zooms to them, and puts a step on the Back history that closes it
    again. Zooming back out closes it too (see `clusterConfig.collapseZoom`).
    A collapsed node's tooltip lists how many nodes it holds, the largest,
    and their summed size.
*/

import type {DataPoint} from "@d3plus/data";
import {formatAbbreviate} from "@d3plus/format";

import {chartBounds} from "../features/chartGeometry.js";
import {fitBounds} from "../drawSteps/zoomFit.js";
import {memberName} from "../features/thresholdMembers.js";
import {dropChartEntries} from "../viz/history.js";
import {setMarkCursor} from "../viz/setCursor.js";
import {tooltipEnabled} from "../viz/tooltipEnabled.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  collapsedCluster,
  collapsesClusters,
  openClusters,
} from "./clusterCollapse.js";
import type {CollapsedCluster} from "./clusterCollapse.js";
import {zoomToNodeBounds} from "./graph.js";
import type {GraphNode} from "./graph.js";

type Row = [string, string];

/** The share of the zoom scale a cluster opened at that zooming out to closes it. */
export const COLLAPSE_ZOOM = 0.5;

/** How many members a collapsed node's tooltip lists. */
export const COLLAPSE_MEMBER_LIMIT = 3;

/** The Back history key of an open cluster. */
const historyKey = (hub: string) => `cluster:${hub}`;

/** The box around nodes, each to its edge, as `[[x0, y0], [x1, y1]]`. */
function membersBox(members: readonly GraphNode[]): [number[], number[]] {
  const xs = members.flatMap(m => [(m.x ?? 0) - m.r, (m.x ?? 0) + m.r]);
  const ys = members.flatMap(m => [(m.y ?? 0) - m.r, (m.y ?? 0) + m.r]);
  return [
    [Math.min(...xs), Math.max(...xs)],
    [Math.min(...ys), Math.max(...ys)],
  ];
}

/**
    The zoom scale at or below which zooming out closes a cluster that
    opened at scale `k`: `clusterConfig.collapseZoom` (a share of `k`,
    `COLLAPSE_ZOOM` by default) of it, and at least 1, the chart's
    starting scale. Undefined when `collapseZoom` is `false`.
*/
export function collapseThreshold(
  viz: VizInstance,
  k: number,
): number | undefined {
  const share = (viz.schema.clusterConfig ?? {}).collapseZoom as unknown;
  if (share === false) return undefined;
  const s =
    typeof share === "number" && share > 0 && share < 1 ? share : COLLAPSE_ZOOM;
  return Math.max(1, k * s);
}

/**
    The zoom scale that fits the members on screen, within the chart's zoom
    range, or 1 when the chart doesn't zoom.
*/
function fitScale(viz: VizInstance, members: readonly GraphNode[]): number {
  const behavior = viz._zoomBehavior as
    {scaleExtent?: () => [number, number]} | undefined;
  if (!viz.schema.zoom || !behavior?.scaleExtent) return 1;
  const [[x0, x1], [y0, y1]] = membersBox(members);
  const {x: cx = 0, y: cy = 0} = viz._chartTransform ?? {};
  const fit = fitBounds(viz as unknown as Viz, [
    [x0 + cx, y0 + cy],
    [x1 + cx, y1 + cy],
  ]);
  const [kMin, kMax] = behavior.scaleExtent();
  return Math.min(kMax, Math.max(kMin, fit.k));
}

/** Announces a change through keyboard navigation's live region. */
function announce(viz: VizInstance, message: string, name: string): void {
  const nav = viz._keyboardNav;
  if (!nav) return;
  const text = `${viz.schema.translate(message, undefined, name)}`;
  nav.announce = text;
  nav.live.textContent = text;
}

/**
    Opens a collapsed cluster: its members grow out of the node it was
    drawn as, the chart zooms to them, and Back (or zooming back out)
    closes it. Returns whether `d` was a collapsed node.
*/
export function openCluster(viz: VizInstance, d: unknown): boolean {
  const collapsed = collapsedCluster(d);
  if (!collapsed) return false;
  if (viz._facetPanels?.length) return true;
  viz._tooltipClass?.data([]).render();
  const {cluster, node, members} = collapsed;
  const body = viz._bodyRect ?? {x: 0, y: 0, ...chartBounds(viz)};
  viz._pendingEnterOrigin = {
    fx: (node.x! - node.r - body.x) / body.width,
    fy: (node.y! - node.r - body.y) / body.height,
    fw: (node.r * 2) / body.width,
    fh: (node.r * 2) / body.height,
    key: `network-Circle-${node.id}`,
  };
  const zooms = !!viz.schema.zoom;
  openClusters(viz).set(
    cluster.hub,
    zooms ? collapseThreshold(viz, fitScale(viz, members)) : undefined,
  );
  (viz._history ??= []).push({
    kind: "chart",
    key: historyKey(cluster.hub),
    undo: () => closeClusters(viz, [cluster.hub]),
  });
  announce(viz, "{0} expanded", cluster.name);
  viz.render?.(() => {
    if (!zooms) return;
    const [xDomain, yDomain] = membersBox(members);
    zoomToNodeBounds(viz, xDomain, yDomain);
  });
  return true;
}

/** Closes the open clusters with these hub ids, and drops their Back steps. */
export function closeClusters(viz: VizInstance, hubs: readonly string[]): void {
  const open = openClusters(viz);
  const closing = hubs.filter(hub => open.has(hub));
  if (!closing.length) return;
  for (const hub of closing) {
    open.delete(hub);
    dropChartEntries(viz, historyKey(hub));
  }
  // Its members shrink back into the node it closes into.
  viz._pendingExitInto = node =>
    collapsedCluster(node.datum)?.cluster.hub === closing[0];
  const state = viz.ctx.clusterState as
    {clusters: {hub: string; name: string}[]} | undefined;
  const name = state?.clusters.find(c => c.hub === closing[0])?.name;
  if (name) announce(viz, "{0} collapsed", name);
  viz.render?.();
}

/**
    The chart's zoom hook while clusters collapse: zooming out to an open
    cluster's threshold (see `collapseThreshold`) closes it once the zoom
    event is done. Leaves the zoom itself to move the chart.
*/
export function closeOnZoom(viz: VizInstance, k: number): boolean {
  const previous = (viz.ctx.clusterZoomK as number | undefined) ?? 1;
  viz.ctx.clusterZoomK = k;
  if (!(k < previous) || !collapsesClusters(viz)) return false;
  const closing = [...openClusters(viz)].flatMap(([hub, threshold]) =>
    threshold !== undefined && k <= threshold + 1e-9 ? [hub] : [],
  );
  if (closing.length) setTimeout(() => closeClusters(viz, closing), 0);
  return false;
}

/** The collapsed cluster a legend entry stands for, if it is one. */
export function legendCollapsed(
  viz: VizInstance,
  d: DataPoint,
  i: number,
): CollapsedCluster | undefined {
  const ids = ([] as unknown[]).concat(viz._id(d, i)).map(id => `${id}`);
  const list = (viz.ctx.collapsedClusters ?? []) as CollapsedCluster[];
  return list.find(
    c =>
      ids.length === c.cluster.ids.length &&
      ids.every(id => c.cluster.ids.includes(id)),
  );
}

const fmt = (viz: VizInstance, n: number) =>
  Number.isFinite(n) ? formatAbbreviate(n, viz.schema.locale) : "";

/**
    A collapsed node's tooltip rows: how many nodes it holds, up to
    `COLLAPSE_MEMBER_LIMIT` of them (the largest, each with its size, or
    the most linked), how many more, and their summed size. Empty for any
    other row.
*/
export function collapsedTooltipRows(viz: VizInstance, d: DataPoint): Row[] {
  const collapsed = collapsedCluster(d);
  if (!collapsed) return [];
  const {members} = collapsed;
  const size = viz._size as ((d: DataPoint, i: number) => unknown) | undefined;
  const value = (m: GraphNode) => (size ? Number(size(m.data, m.i)) : NaN);
  const rows: Row[] = [
    [`${viz.schema.translate("Nodes")}`, fmt(viz, members.length)],
    ...members
      .slice(0, COLLAPSE_MEMBER_LIMIT)
      .map((m): Row => [
        memberName(`${viz._drawLabel(m.data, m.i)}`),
        size ? fmt(viz, value(m)) : "",
      ]),
  ];
  const rest = members.length - COLLAPSE_MEMBER_LIMIT;
  if (rest > 0)
    rows.push([
      memberName(`+${fmt(viz, rest)} ${viz.schema.translate("more")}`),
      "",
    ]);
  if (size) {
    const total = members.reduce((s, m) => s + (value(m) || 0), 0);
    rows.push([
      viz._sizeKey ?? `${viz.schema.translate("Total")}`,
      fmt(viz, total),
    ]);
  }
  return rows;
}

/**
    Network's tooltip with a collapsed node's own rows (see
    `collapsedTooltipRows`) before its connections.
*/
export function collapsedTooltipConfig<
  T extends {tbody: (d: DataPoint, i: number) => Row[]},
>(base: T, viz: VizInstance): T {
  return {
    ...base,
    tbody: (d: DataPoint, i: number) =>
      collapsedCluster(d)
        ? [...collapsedTooltipRows(viz, d), ...base.tbody(d, i)]
        : base.tbody(d, i),
  };
}

/** Over a collapsed node: the pointer, and "Click to Expand" in its tooltip. */
export function collapsedHover(
  viz: VizInstance,
  d: DataPoint,
  i: number,
): void {
  if (!collapsedCluster(d) || viz._facetPanels?.length) return;
  setMarkCursor(viz, true);
  if (viz._tooltipClass && tooltipEnabled(viz, d, i))
    viz._tooltipClass
      .footer(viz.schema.translate("Click to Expand") as string)
      .render();
}

/** A collapsed node's accessible name: its cluster and how many nodes it holds. */
export function collapsedAriaLabel(
  viz: VizInstance,
  d: DataPoint,
): string | undefined {
  const collapsed = collapsedCluster(d);
  if (!collapsed) return undefined;
  const count = viz.schema.translate(
    "{0} nodes",
    undefined,
    fmt(viz, collapsed.members.length),
  );
  return `${collapsed.cluster.name}, ${count}.`;
}
