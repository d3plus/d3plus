import type {DataPoint} from "@d3plus/data";
import {nodeRect} from "../pipeline/drillMorph.js";
import {
  groupDepthOf,
  groupNarrows,
  groupPath,
  inGroup,
} from "../viz/groupRow.js";
import {takeLegendState} from "../viz/history.js";
import {clickLinkFilter} from "../viz/linkFilter.js";
import {setCursor} from "../viz/setCursor.js";
import {tooltipEnabled} from "../viz/tooltipEnabled.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";

/**
    Zooms into the group a group row stands for (see `viz/groupRow.ts`):
    filters the data to that group, keeping the drawn depth, and records the
    previous view on the drill-down history so Back steps out. Does nothing
    when the group is already all that's drawn.
*/
function zoomIntoGroup(viz: Viz, d: DataPoint, depth: number): void {
  const groupBy = viz.schema.groupBy;
  const path = groupPath(groupBy, d, depth);
  if (!groupNarrows(groupBy, path, viz._filteredData ?? [])) return;
  setCursor(viz, "auto");
  viz.hover(false);
  viz._tooltipClass.data([]).render();
  const oldFilter = viz.schema.filter;
  viz._history.push({depth: viz.schema.depth, filter: oldFilter});
  viz
    .config({
      filter: (f: DataPoint, x: number) =>
        (!oldFilter || oldFilter(f, x)) && inGroup(groupBy, path, f, x),
    })
    .render();
}

/**
    @module clickShape
    On click event for all shapes in a Viz: drills into a deeper `groupBy`
    level, or, at the deepest, picks the mark for a link group's filter
    mode (see `clickLinkFilter`).
    @private
*/
export default function (
  this: Viz,
  d: DataPoint,
  i: number,
  x: DataPoint,
  event: MouseEvent,
): void {
  event.stopPropagation();

  const groupDepth = groupDepthOf(d);
  if (groupDepth !== undefined) {
    zoomIntoGroup(this, d, groupDepth);
    return;
  }

  if (this._drawDepth < this.schema.groupBy.length - 1) {
    setCursor(this, "auto");

    const filterGroup = this.schema.groupBy[this._drawDepth],
      filterId = filterGroup(d, i);

    this.hover(false);
    if (tooltipEnabled(this, d, i)) this._tooltipClass.data([]).render();

    const oldFilter = this.schema.filter;

    // Arm the drill-down morph: normalize the clicked node's live rect as
    // fractions of the *current* (pre-click) body rect, so the fraction
    // survives a possible margin/frame shift (e.g. the back button claiming
    // margin for the first time) between this frame and the next one, where
    // resolveDrillMorph denormalizes against the *new* body rect.
    const pickedNode = this._lastScenePick?.node;
    const r = pickedNode && nodeRect(pickedNode);
    if (r && this._bodyRect && this._bodyRect.width && this._bodyRect.height) {
      const b = this._bodyRect;
      this._pendingEnterOrigin = {
        fx: (r.x - b.x) / b.width,
        fy: (r.y - b.y) / b.height,
        fw: r.width / b.width,
        fh: r.height / b.height,
        key: pickedNode.key,
        parentStartAngle: pickedNode.startAngle,
        parentEndAngle: pickedNode.endAngle,
      };
    }

    // The legend's hidden and solo'd ids name groups at the level being
    // left, so the drill clears them and Back puts them back.
    const legend = takeLegendState(this as unknown as VizInstance);
    this._history.push({
      depth: this.schema.depth,
      filter: oldFilter,
      groupId: filterId,
      groupDepth: this._drawDepth,
      ...(legend && {legend}),
    });

    // A threshold bucket's id lists the groups it holds; it opens onto them.
    const inGroup = Array.isArray(filterId)
      ? (v: unknown) => filterId.includes(v as DataPoint[keyof DataPoint])
      : (v: unknown) => v === filterId;
    this.config({
      depth: this._drawDepth + 1,
      filter: (f: DataPoint, x: number) =>
        (!oldFilter || oldFilter(f, x)) && inGroup(filterGroup(f, x)),
    }).render();
  } else clickLinkFilter(this as unknown as VizInstance, d, i, event?.shiftKey);
}
