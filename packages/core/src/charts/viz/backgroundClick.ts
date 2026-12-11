/**
    A click on no mark: the chart's own `_backgroundClick` (a Network's or a
    focused link's reset), then filter mode's (see
    `linkFilterBackgroundClick`).

    @module
*/
import {linkFilterBackgroundClick} from "./linkFilter.js";
import type {VizInstance} from "./vizTypes.js";

/**
    Runs a chart's background click handlers.
    @param viz The chart.
    @param point The click, in the chart surface's coordinates.
    @param event The click.
*/
export function backgroundClicked(
  viz: VizInstance,
  point: [number, number],
  event?: MouseEvent,
): void {
  viz._backgroundClick?.(point);
  linkFilterBackgroundClick(viz, point, event);
}
