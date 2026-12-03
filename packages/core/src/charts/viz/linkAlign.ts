/**
    Aligned plots in a link group: Plots that share zoom (`link` with `zoom`
    not `false`) and whose boxes overlap horizontally on the page line their
    plots up, so the same date sits at the same x in each. The widest margins
    win: the group's shared span runs from the rightmost of the charts' plot
    left edges to the leftmost of their right edges, and each chart pads its
    own left and right margins to reach it (see `vizDraw`), so no chart
    squeezes its own axes.

    A chart records where its plot would sit without padding after each
    draw; when that moves the shared span, the charts whose padding changes
    redraw once with the new padding. A chart's natural span doesn't depend
    on its padding, so the group settles after one redraw each; a cap on
    redraws in a row guards against a chart whose axes change width with it.
    Zooming repaints without a draw, so the padding holds while a gesture
    runs. Charts side by side (boxes that don't overlap horizontally), small
    multiples, Plots whose time axis runs down y, charts not drawn yet, and
    charts with `link: {align: false}` stay as they are.

    @module
*/

import {fitArea} from "../drawSteps/zoomFit.js";
import {linkMembers, resolveLink} from "./linkGroup.js";
import type {VizInstance} from "./vizTypes.js";

/** How far a chart pads its left and right margins to line its plot up with its group's. */
export interface AlignPad {
  left: number;
  right: number;
}

/** Where a chart sits on the page: its box's left and right edges, and its plot's without padding. */
export interface AlignSpan {
  box: [number, number];
  span: [number, number];
}

const NONE: AlignPad = {left: 0, right: 0};

/** Redraws in a row one chart takes to line up before the group stops asking. */
export const ALIGN_MAX_REDRAWS = 3;

/** How far (in pixels) a chart's padding must move before it redraws for it. */
export const ALIGN_TOLERANCE = 1;

/**
    Whether a chart lines its plot up with its link group's: it zooms,
    shares zoom with its group, isn't small multiples or drawn by a
    Dashboard (which lines up its own charts), and its link doesn't set
    `align: false`.
    @param viz The chart.
*/
export function alignsLink(viz: VizInstance): boolean {
  const link = resolveLink(viz);
  return Boolean(
    link?.zoom &&
    link.align &&
    viz.schema.zoom &&
    !viz.schema.facet &&
    !viz._inDashboard,
  );
}

/**
    The padding a chart's margins take this draw to line its plot up with
    its group's, or none, recorded as the padding the chart drew with.
    @param viz The chart.
*/
export function linkAlignPad(viz: VizInstance): AlignPad {
  const pad = alignsLink(viz) ? (viz._linkAlign ?? NONE) : NONE;
  viz._linkAlignDrawn = pad;
  return pad;
}

/**
    Where a drawn Plot sits on the page, and where its plot would sit without
    this draw's padding. Null for a chart that doesn't align, hasn't drawn a
    zoomable plot, has its time axis running down y, or isn't on screen.
    @param viz The chart.
*/
export function naturalSpan(viz: VizInstance): AlignSpan | null {
  if (!alignsLink(viz) || viz._ssr || !viz._plotZoomBase) return null;
  if (viz._yTime && !viz._xTime) return null;
  const node = viz._select?.node?.() as Element | null | undefined;
  const rect = node?.getBoundingClientRect?.();
  if (!rect || !rect.width) return null;
  const [[x0], [x1]] = fitArea(viz as never);
  // The padding it drew with: a new one may wait on its redraw.
  const pad = viz._linkAlignDrawn ?? NONE;
  return {
    box: [rect.left, rect.right],
    span: [rect.left + x0 - pad.left, rect.left + x1 + pad.right],
  };
}

/**
    Groups items whose boxes overlap horizontally, directly or through
    another item, in page order.
    @param items The items.
*/
export function alignClusters<T extends {box: [number, number]}>(
  items: T[],
): T[][] {
  const sorted = [...items].sort((a, b) => a.box[0] - b.box[0]);
  const clusters: T[][] = [];
  let reach = -Infinity;
  for (const item of sorted) {
    if (clusters.length && item.box[0] < reach) {
      clusters[clusters.length - 1].push(item);
      reach = Math.max(reach, item.box[1]);
    } else {
      clusters.push([item]);
      reach = item.box[1];
    }
  }
  return clusters;
}

/**
    The span every plot in a cluster can share: from the rightmost of their
    left edges to the leftmost of their right edges.
    @param spans The plots' natural spans.
*/
export function sharedSpan(spans: [number, number][]): [number, number] {
  return [Math.max(...spans.map(s => s[0])), Math.min(...spans.map(s => s[1]))];
}

/**
    The padding each chart in a cluster takes to reach the shared span; none
    for a chart alone.
    @param cluster The cluster's charts.
*/
export function alignPads(cluster: AlignSpan[]): AlignPad[] {
  if (cluster.length < 2) return cluster.map(() => NONE);
  const [left, right] = sharedSpan(cluster.map(c => c.span));
  const round = (v: number): number => Math.max(0, Math.round(v * 10) / 10);
  return cluster.map(({span}) => ({
    left: round(left - span[0]),
    right: round(span[1] - right),
  }));
}

/** Whether two paddings differ by at least `ALIGN_TOLERANCE` on either side. */
const moved = (a: AlignPad, b: AlignPad): boolean =>
  Math.abs(a.left - b.left) >= ALIGN_TOLERANCE ||
  Math.abs(a.right - b.right) >= ALIGN_TOLERANCE;

/** Charts waiting on a redraw for their padding, so one is asked for once. */
const pending = new Set<VizInstance>();

/** Redraws a chart with its new padding, after the draw that asked for it. */
function redraw(viz: VizInstance): void {
  if (pending.has(viz)) return;
  pending.add(viz);
  setTimeout(() => {
    pending.delete(viz);
    viz._linkAlignRedraw = true;
    viz.render?.();
  }, 0);
}

/**
    Lines up the plots of a chart's link group after the chart draws (see
    the module notes): records where its plot sits, works out each cluster's
    shared span, and redraws the charts whose padding changes.
    @param viz The chart that just drew.
*/
export function alignLinkGroup(viz: VizInstance): void {
  // A draw the group didn't ask for starts the redraw count over.
  if (!viz._linkAlignRedraw) viz._linkAlignRuns = 0;
  viz._linkAlignRedraw = false;
  const link = resolveLink(viz);
  if (!link || !alignsLink(viz)) return;
  const items: (AlignSpan & {viz: VizInstance})[] = [];
  for (const member of linkMembers(link.group)) {
    const at = naturalSpan(member);
    if (at) items.push({...at, viz: member});
  }
  for (const cluster of alignClusters(items)) {
    const pads = alignPads(cluster);
    cluster.forEach(({viz: member}, i) => {
      const current = member._linkAlign ?? NONE;
      if (!moved(current, pads[i])) return;
      const runs = member._linkAlignRuns ?? 0;
      if (runs >= ALIGN_MAX_REDRAWS) return;
      member._linkAlignRuns = runs + 1;
      member._linkAlign = pads[i];
      redraw(member);
    });
  }
}
