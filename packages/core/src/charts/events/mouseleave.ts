import type {DataPoint} from "@d3plus/data";
import {isAxisTooltipDatum} from "../features/axisTooltip.js";
import {colorScaleBucketOf} from "../features/colorScaleBucket.js";
import {setCursor} from "../viz/setCursor.js";
import {shapeHoverEnabled} from "../viz/shapeHover.js";
import {tooltipEnabled} from "../viz/tooltipEnabled.js";
import type Viz from "../viz/Viz.js";

/**
    Whether two `_id` results name the same item. A legend entry that merges
    several groupBy members (a legend grouped by color, or by a shallower
    groupBy level than the chart draws) has an array id, built afresh on each
    call, so the ids compare by their members.
*/
function sameId(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) && !Array.isArray(b)) return a === b;
  const as = new Set(([] as unknown[]).concat(a));
  const bs = new Set(([] as unknown[]).concat(b));
  return as.size === bs.size && [...as].every(v => bs.has(v));
}

type Wrapped = DataPoint & {__d3plus__?: boolean; data?: DataPoint};

/** The source row a scene datum wraps. */
function sourceRow(d: unknown): Wrapped | null | undefined {
  let row = d as Wrapped | null | undefined;
  while (row && row.__d3plus__ && row.data) row = row.data as Wrapped;
  return row;
}

/**
    @module mouseLeave
    On mouseleave event for all shapes in a Viz.
    @private
*/
export default function (this: Viz, d: DataPoint, i: number): void {
  // The pick being left, read before the deferred work: the router clears it
  // once the leave handlers return.
  const legend = Boolean(this._lastScenePick?.isLegend);
  setTimeout(() => {
    const leaveDatum = sourceRow(d);
    // A node without a datum (a plot background, an inset backing) set no
    // hover or tooltip, so there is nothing to clear — and resetting hover
    // here would wipe the one the next mark just set.
    if (!leaveDatum) return;

    // A shape and its text label are separate scene nodes over the same datum,
    // so crossing between them fires a leave for one then an enter for the
    // other. `_hoverDatum` is what the pointer rests on once that hand-off
    // settles; if it's the same datum we left, this isn't a real exit — bail
    // before resetting hover or hiding the tooltip so neither flickers.
    const hoverDatum = sourceRow(this._hoverDatum);
    if (hoverDatum && sameId(this._id(hoverDatum), this._id(leaveDatum)))
      return;

    // The shared multi-series tooltip (Plot) owns hover + tooltip while active
    // and clears both itself on leaving the plot area.
    if (this._sharedHoverActive) return;
    // A colorScale swatch clears only its own highlight: crossing straight
    // to the next swatch has lit that one already. Crossing the gap between
    // two entries of a key holds the highlight (see `holdKeyHover`).
    // A mark entered since, whose own highlight may well take this one in
    // (a linked node, a parent slice), has set the hover: it clears it when
    // the pointer leaves it in turn.
    const owner = sourceRow(this._hoverOwner);
    const movedOn = owner && !sameId(this._id(owner), this._id(leaveDatum));
    const own =
      (shapeHoverEnabled(this) || colorScaleBucketOf(d)) && this._hover
        ? this._hover(d, i)
        : true;
    if (own && !movedOn && !this._keyHold) {
      this._hoverOwner = null;
      this.hover(false);
    }
    const tooltipData = this._tooltipClass.data();
    // An axis label's tooltip, shown since, isn't this shape's to hide.
    if (
      tooltipData.length &&
      !isAxisTooltipDatum(tooltipData[0]) &&
      tooltipEnabled(this, d, i, legend)
    ) {
      let tooltipDatum = tooltipData[0];
      while (tooltipDatum.__d3plus__ && tooltipDatum.data)
        tooltipDatum = tooltipDatum.data;
      if (sameId(this._id(tooltipDatum), this._id(leaveDatum)))
        this._tooltipClass.data([]).render();
    }
    // Deferred by a single macrotask (not a fixed delay): the shape→label
    // hand-off fires this leave, then the renderer synchronously fires the
    // enter that sets `_hoverDatum`. Waiting one macrotask lets the guard
    // above observe that updated datum, while still hiding promptly — a
    // larger delay made the tooltip lag behind the cursor on dense charts.
  }, 0);

  setCursor(this, "auto");
}
