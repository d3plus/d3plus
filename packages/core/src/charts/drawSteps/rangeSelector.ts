/**
    A Plot's range selector (`rangeSelector`): choices in the zoom panel's
    "More Controls" menu (`zoomControlsMenuMarkup.ts`) that zoom a time axis
    to the last month, six months, year to date, and so on, or back out to
    the whole span.

    A choice zooms like any other zoom (the transform goes through `zoomTo`),
    so the wheel, a drag, the zoom buttons, and the minimap all carry on from
    the window it shows, and a choice reads as checked whenever the chart
    shows its window, however it got there. A choice whose window would take
    in all the data (a "1Y" on four months of data) is hidden, since it
    would show the same as "All"; when only "All" would be left, the whole
    selector hides. Small multiples with independent scales apply a choice
    to each panel's own data (see `Plot/facetZoom.ts`).

    @module
*/
import {facetDataWindow} from "../Plot/facetZoom.js";
import {plotAxisUtc} from "../Plot/plotRangeBreaks.js";
import {rangeSelectorAxis} from "../Plot/zoomAxes.js";
import {
  dataWindow,
  liveTransform,
  windowTransform,
  type ZoomWindow,
} from "../Plot/zoomWindow.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {setFacetZoom} from "./facetZoomRedraw.js";
import {
  coversAll,
  rangeAriaLabel,
  rangeButtons,
  rangeLabel,
  rangeWindow,
  type RangeButton,
} from "./rangeSelectorButtons.js";
import {clampTransform, zoomTo} from "./zoomControls.js";
import type {ZoomMenuRange, ZoomMenuRangeItem} from "./zoomControlsMarkup.js";
import {broadcastWindows} from "./zoomLink.js";
import {effectiveDuration} from "../viz/reducedMotion.js";

/** A button the range selector shows, with its place in `rangeSelector`. */
interface ShownButton {
  button: RangeButton;
  index: number;
}

/** A range selector's axis and the buttons it shows. */
interface RangeSelectorState {
  axis: "x" | "y";
  buttons: ShownButton[];
}

const utcAxis = (viz: Viz, axis: "x" | "y"): boolean =>
  plotAxisUtc(viz as never, axis);

/**
    The extent of the chart's data along the range selector's axis: every
    panel's, in small multiples. Undefined before the chart has drawn it.
    @param viz The chart.
    @param axis The axis.
*/
export function rangeExtent(viz: Viz, axis: "x" | "y"): ZoomWindow | undefined {
  if (viz._facetPanels) return facetDataWindow(viz as never, axis);
  return viz._plotZoomBase ? dataWindow(viz, axis) : undefined;
}

/**
    The buttons a range selector shows: each one whose window falls short
    of the data's whole span, and "All" while any of those show. Every
    button shows before the chart has drawn its data.
    @param buttons The buttons `rangeSelector` asks for.
    @param extent The data's extent along the axis, when known.
    @param utc Whether the axis reads dates in UTC.
*/
export function shownRangeButtons(
  buttons: RangeButton[],
  extent: ZoomWindow | undefined,
  utc = false,
): ShownButton[] {
  const all = buttons.map((button, index) => ({button, index}));
  if (!extent) return all;
  const shown = all.filter(
    ({button}) => button.step === "all" || !coversAll(button, extent, utc),
  );
  return shown.some(({button}) => button.step !== "all") ? shown : [];
}

/** The chart's range selector, or null when it doesn't show (see `rangeSelectorAxis`). */
function rangeSelectorState(viz: Viz): RangeSelectorState | null {
  const axis = rangeSelectorAxis(viz as unknown as VizInstance);
  if (!axis) return null;
  const buttons = shownRangeButtons(
    rangeButtons(viz.schema.rangeSelector),
    rangeExtent(viz, axis),
    utcAxis(viz, axis),
  );
  return buttons.length ? {axis, buttons} : null;
}

/**
    The transform a button zooms to, clamped like a gesture's, or null when
    the chart hasn't drawn its zoomable axes yet. "All" is the identity.
    @param viz The chart.
    @param axis The range selector's axis.
    @param button The button.
*/
export function rangeTransform(
  viz: Viz,
  axis: "x" | "y",
  button: RangeButton,
): {k: number; x: number; y: number} | null {
  if (button.step === "all") return {k: 1, x: 0, y: 0};
  const extent = dataWindow(viz, axis);
  if (!extent || !viz._zoomBehavior) return null;
  const window = rangeWindow(button, extent, utcAxis(viz, axis));
  if (!window) return {k: 1, x: 0, y: 0};
  const t = windowTransform(viz, {[axis]: window});
  return t ? clampTransform(viz, t.k, t.x, t.y) : null;
}

/** Whether two transforms show the same view, to within half a pixel. */
function sameView(
  a: {k: number; x: number; y: number},
  b: {k: number; x: number; y: number},
  axis: "x" | "y",
): boolean {
  return Math.abs(a.k - b.k) <= 1e-6 * a.k && Math.abs(a[axis] - b[axis]) < 0.5;
}

/**
    The `rangeSelector` index of the button whose window the chart shows,
    or -1. "All" is pressed at the natural view; in small multiples, the
    button last pressed until another window replaces it.
    @param viz The chart.
*/
export function activeRangeButton(viz: Viz): number {
  const state = rangeSelectorState(viz);
  if (!state) return -1;
  const all = state.buttons.find(({button}) => button.step === "all");
  if (viz._facetPanels) {
    const zoom = viz._facetZoom;
    if (!zoom) return all ? all.index : -1;
    // A panel zoomed on its own leaves no button showing every panel's window.
    const own = Object.values(zoom.panels ?? {}).length > 0;
    return zoom.range && !own ? zoom.range.index : -1;
  }
  const live = liveTransform(viz);
  const shown = state.buttons.find(({button}) => {
    if (button.step === "all") return live.k === 1;
    const t = rangeTransform(viz, state.axis, button);
    return Boolean(t && t.k > 1 && sameView(t, live, state.axis));
  });
  return shown ? shown.index : -1;
}

/** Shows a button's window in each panel of small multiples, and in the charts linked with them. */
function selectFacetRange(
  viz: Viz,
  axis: "x" | "y",
  index: number,
  button: RangeButton,
): void {
  const duration = effectiveDuration(viz);
  const vi = viz as unknown as VizInstance;
  if (button.step === "all") {
    setFacetZoom(vi, undefined, duration);
    return broadcastWindows(viz, null, duration);
  }
  const utc = utcAxis(viz, axis);
  setFacetZoom(vi, {range: {axis, index, button, utc}}, duration);
  const extent = rangeExtent(viz, axis);
  const window = extent && rangeWindow(button, extent, utc);
  if (window) broadcastWindows(viz, {[axis]: window}, duration);
}

/**
    Zooms the chart to a button's window, as a click on it does.
    @param viz The chart.
    @param index The button's index in `rangeSelector`.
*/
export function selectRange(viz: Viz, index: number): void {
  const state = rangeSelectorState(viz);
  const shown = state?.buttons.find(b => b.index === index);
  if (!state || !shown) return;
  if (viz._facetPanels)
    return selectFacetRange(viz, state.axis, index, shown.button);
  const t = rangeTransform(viz, state.axis, shown.button);
  if (t) zoomTo(viz, t.k, t.x, t.y, effectiveDuration(viz));
}

/**
    The range selector's choices for the "More Controls" menu: each shown
    button's index, text, and spelled-out label in the chart's language, or
    null when the selector doesn't show.
    @param viz The chart.
*/
export function rangeMenuItems(viz: Viz): ZoomMenuRangeItem[] | null {
  const state = rangeSelectorState(viz);
  if (!state) return null;
  const translate = viz.schema.translate;
  return state.buttons.map(({button, index}) => ({
    index,
    label: rangeLabel(button, translate),
    ariaLabel: rangeAriaLabel(button, translate),
  }));
}

/** The range selector as the "More Controls" menu reads and drives it (see `registerZoomMenuRange`). */
export const rangeSelectorMenu: ZoomMenuRange = {
  items: rangeMenuItems,
  active: activeRangeButton,
  select: selectRange,
};
