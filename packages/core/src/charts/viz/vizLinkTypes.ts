/**
    The link-group state a chart instance carries (see `linkGroup.ts`),
    part of `VizInstance`.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import type {PlotPaintContext} from "../features/plotPaint.js";
import type {VizInstance} from "./vizTypes.js";

/** What a chart keeps of its `link` group. */
export interface VizLinkState {
  /** The `link` group this chart is registered under (see `linkGroup.ts`). */
  _linkGroup?: string;
  /** The value a row matches other linked charts' rows on, when it isn't the chart's id (a Dashboard's legend rows match on their entry and every chart's id). */
  _linkBy?: (d: DataPoint, i: number) => unknown;
  /** The `by` keys each chart in its link group filters it to, by chart (see `linkFilter.ts`). */
  _linkFilters?: Map<VizInstance, Set<string>>;
  /** The ids of the legend rows its link group's filters keep, while those filter it (see `linkLegend.ts`). */
  _linkLegendIds?: Set<string>;
  /** Its rows as they would draw without its link group's filters, while those filter it (see `linkBackdrop.ts`). */
  _linkUnfilteredRows?: DataPoint[];
  /** Its rows as they draw without its link group's filters, while those filter it and it draws a backdrop (see `linkBackdrop.ts`). */
  _linkBackdropRows?: DataPoint[];
  /** The paint context of its unfiltered draw, which its backdrop paints from (see `linkBackdrop.ts`). */
  _linkBackdropCtx?: PlotPaintContext;
  /** The padding its margins take to line its plot up with its link group's (see `linkAlign.ts`). */
  _linkAlign?: {left: number; right: number};
  /** The padding its last draw took (see `linkAlign.ts`). */
  _linkAlignDrawn?: {left: number; right: number};
  /** Redraws in a row its link group has asked of it to line up (see `linkAlign.ts`). */
  _linkAlignRuns?: number;
  /** Whether the coming draw is one its link group asked for to line up. */
  _linkAlignRedraw?: boolean;
  /** The categorical scale `initColorDefaults` created; linked charts still using it share their group's instead. */
  _autoColorScale?: unknown;
}
