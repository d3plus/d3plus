/**
    An overview chart's range selector (`rangeSelector`): a row of buttons
    at the overview's top-right, left of its zoom buttons
    (`zoomRangeRow.ts`), that move its band, and so its link group's window,
    to the last month, six months, year to date, and so on, or back out to
    the whole span. Only an overview shows one (see `rangeSelectorAxis`).

    A button moves the band like any other zoom of the overview (the
    transform goes through `zoomTo`), so a drag of the band, its keys, a
    linked chart's zoom, and a reset all carry on from the window it shows,
    and a button reads as pressed whenever the overview shows its window,
    however it got there. A button whose window would take in all the data
    (a "1Y" on four months of data) is hidden, since it would show the same
    as "All"; when only "All" would be left, the whole row hides.

    @module
*/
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
import {
  coversAll,
  rangeAriaLabel,
  rangeButtons,
  rangeLabel,
  rangeWindow,
  type RangeButton,
} from "./rangeSelectorButtons.js";
import {clampTransform, zoomTo} from "./zoomControls.js";
import type {ZoomRange, ZoomRangeItem} from "./zoomControlsMarkup.js";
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
    The extent of the chart's data along the range selector's axis.
    Undefined before the chart has drawn it.
    @param viz The chart.
    @param axis The axis.
*/
export function rangeExtent(viz: Viz, axis: "x" | "y"): ZoomWindow | undefined {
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
    or -1. "All" is pressed at the natural view.
    @param viz The chart.
*/
export function activeRangeButton(viz: Viz): number {
  const state = rangeSelectorState(viz);
  if (!state) return -1;
  const live = liveTransform(viz);
  const shown = state.buttons.find(({button}) => {
    if (button.step === "all") return live.k === 1;
    const t = rangeTransform(viz, state.axis, button);
    return Boolean(t && t.k > 1 && sameView(t, live, state.axis));
  });
  return shown ? shown.index : -1;
}

/**
    Moves the overview's window to a button's, as a click on it does.
    @param viz The overview.
    @param index The button's index in `rangeSelector`.
*/
export function selectRange(viz: Viz, index: number): void {
  const state = rangeSelectorState(viz);
  const shown = state?.buttons.find(b => b.index === index);
  if (!state || !shown) return;
  const t = rangeTransform(viz, state.axis, shown.button);
  if (t) zoomTo(viz, t.k, t.x, t.y, effectiveDuration(viz));
}

/**
    The range selector's buttons: each shown one's index, text, and
    spelled-out label in the chart's language, or null when the selector
    doesn't show.
    @param viz The chart.
*/
export function rangeChoices(viz: Viz): ZoomRangeItem[] | null {
  const state = rangeSelectorState(viz);
  if (!state) return null;
  const translate = viz.schema.translate;
  return state.buttons.map(({button, index}) => ({
    index,
    label: rangeLabel(button, translate),
    ariaLabel: rangeAriaLabel(button, translate),
  }));
}

/** The range selector as the zoom panel reads and drives it (see `registerZoomRange`). */
export const rangeSelectorRange: ZoomRange = {
  items: rangeChoices,
  active: activeRangeButton,
  select: selectRange,
};
