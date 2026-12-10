/**
    The unfiltered backdrop of a chart its link group filters (see
    `linkFilter.ts` and `LinkConfig.filterBackdrop`): the chart draws its
    rows as they are without the group's filter first, keeps that draw's
    paint context, then draws its filtered rows on scales that fit both (as
    small multiples share theirs, see `FacetHooks.share`), so the axes keep
    the unfiltered domains, widened where a filtered mark falls outside
    them (a line of filtered sums below an axis that leaves out zero). The unfiltered marks paint
    faded and inert behind the filtered ones, in the theme's `context` gray
    at `facetConfig.context`'s opacity (see `contextMarks`), repainted from
    that paint context at whatever zoom the chart shows.

    The Plot family draws one; a chart that draws no paint context (a
    Treemap, a Pie, a Geomap), draws small multiples, or derives its rows
    from the filtered ones (a Histogram's bins) just filters.

    @module
*/
import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import {themeLight} from "../../utils/theme.js";
import {contextMarks} from "../facet/facetContext.js";
import {prefixKeys} from "../facet/facetScene.js";
import type {PlotPaintContext} from "../features/plotPaint.js";
import {drawWithInset} from "../pipeline/insetPlacement.js";
import {computeFilteredData} from "../pipeline/preDrawData.js";
import type {TimeFilterFn, VizPreDrawResult} from "../pipeline/preDrawData.js";
import {linkRowFilter} from "./linkFilter.js";
import {resolveLink} from "./linkGroup.js";
import type {VizInstance} from "./vizTypes.js";

/** Key of the group a filtered chart paints its backdrop in. */
export const LINK_BACKDROP_KEY = "link-backdrop";

/** The paint context keys a zoom replaces (see `zoomedContext`). */
const ZOOM_KEYS = [
  "xDomain",
  "x2Domain",
  "yDomain",
  "y2Domain",
  "zoomAxes",
  "zoomRanges",
] as const;

/** The chart state a backdrop's paint would otherwise leave behind. */
const PAINT_STATE = [
  "_previousShapes",
  "_referenceHighlight",
  "_alongStats",
] as const;

/**
    A filtered chart's rows without its link group's filter: the legend rows
    (so its legend keeps every group), the rows it would draw, and whether
    it draws them as a backdrop. Undefined while nothing filters it.
    @param viz The chart.
    @param drawDepth The draw's depth.
    @param id The draw's id accessor.
    @param timeFilter The draw's time filter.
*/
export function unlinkedRows(
  viz: VizInstance,
  drawDepth: number,
  id: (d: DataPoint, i: number) => DataPoint[keyof DataPoint],
  timeFilter: TimeFilterFn | undefined,
): {legendData: DataPoint[]; rows: DataPoint[]; backdrop: boolean} | undefined {
  if (!viz._data.length || !linkRowFilter(viz)) return undefined;
  const out: VizPreDrawResult = {};
  computeFilteredData(viz, out, drawDepth, id, timeFilter, viz._data, false);
  const legendData = out.legendData ?? [];
  let rows = out.filteredData ?? [];
  if (out._thresholdTree && viz._thresholdFunction)
    rows = viz._thresholdFunction(rows, out._thresholdTree, legendData);
  const backdrop = Boolean(
    resolveLink(viz)?.backdrop &&
    !viz._filterApplied &&
    typeof viz._paint === "function",
  );
  return {legendData, rows, backdrop};
}

/**
    Runs `draw` (one draw of the chart's chrome and body, `drawWithInset`
    by default) and, while its link group filters a chart that draws a
    backdrop, first runs it over the unfiltered rows, keeping that draw's
    paint context, and draws the filtered rows on scales that fit both (see
    the module docs).
    @param viz The chart.
    @param draw The draw.
*/
export function drawWithLinkBackdrop(
  viz: VizInstance,
  draw: () => void = () => drawWithInset(viz),
): void {
  const rows = viz._linkBackdropRows;
  const share = viz._facetHooks?.().share;
  if (!rows?.length || !share) return draw();
  const filtered = viz._filteredData;
  const start = {margin: {...viz._margin}, padding: {...viz._padding}};
  viz._filteredData = rows;
  draw();
  const base = viz._plotPaintBase?.pCtx;
  // The legend stands aside for along labels as the unfiltered draw's say.
  const counted = viz._alongStats && {...viz._alongStats};
  const scales = share(viz, [rows, filtered]);
  viz._filteredData = filtered;
  viz._margin = start.margin;
  viz._padding = start.padding;
  if (!base) return draw();
  const own = viz._plotFacetScales;
  viz._plotFacetScales = scales as VizInstance["_plotFacetScales"];
  viz._linkBackdropCtx = base;
  try {
    draw();
  } finally {
    viz._plotFacetScales = own;
    if (counted && viz._alongStats) Object.assign(viz._alongStats, counted);
  }
}

/**
    The faded unfiltered marks a filtered chart paints behind its own,
    painted by `emit` from its unfiltered draw's paint context at the zoom
    `pCtx` shows; none when nothing filters the chart.
    @param viz The chart.
    @param pCtx The paint context the chart paints with.
    @param emit Paints a paint context into scene nodes.
*/
export function linkBackdropNodes(
  viz: VizInstance,
  pCtx: PlotPaintContext,
  emit: (pCtx: PlotPaintContext) => SceneNode[],
): SceneNode[] {
  const base = viz._linkBackdropCtx;
  const backdrop = resolveLink(viz)?.backdrop;
  if (!base || !backdrop) return [];
  const zoom: Partial<PlotPaintContext> = {};
  for (const key of ZOOM_KEYS)
    if (pCtx[key] !== undefined) Object.assign(zoom, {[key]: pCtx[key]});
  const state = viz as unknown as Record<string, unknown>;
  const saved = PAINT_STATE.map(key => state[key]);
  // The backdrop's labels don't count toward the legend's along labels.
  viz._alongStats = undefined;
  viz._linkBackdropCtx = undefined;
  let nodes: SceneNode[];
  try {
    nodes = emit({...base, ...zoom});
  } finally {
    viz._linkBackdropCtx = base;
    PAINT_STATE.forEach((key, i) => (state[key] = saved[i]));
  }
  const marks = contextMarks(nodes, {
    color: backdrop.color ?? viz._theme?.context ?? themeLight.context,
    opacity: backdrop.opacity,
    filled: true,
  });
  if (!marks.length) return [];
  return [
    {
      type: "group",
      key: LINK_BACKDROP_KEY,
      interactive: false,
      children: prefixKeys(marks, LINK_BACKDROP_KEY),
    },
  ];
}
