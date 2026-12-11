/**
    What `timeInterval` keeps between draws (on `viz.ctx.timeInterval`, see
    `timeInterval.ts`), and the chart's own rows it keeps them from.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import type {TimeIntervalName} from "./timeIntervalTypes.js";

/** What `timeInterval` keeps between draws. */
export interface TimeIntervalState {
  /** The chart's own rows. */
  raw: DataPoint[];
  /** The floored copies written to `viz._data` for the draw. */
  rows: DataPoint[];
  /** `viz._data` once the draw's data prep ran (a chart can derive rows of its own from the copies). */
  drawn?: DataPoint[];
  /** The period they were floored to. */
  name: TimeIntervalName;
}

/**
    The chart's own rows: `viz._data`, unless it holds the copies
    `applyTimeInterval` floored (or rows a draw derived from them).
    @param viz The chart.
*/
export function timeIntervalSource(viz: {
  _data: DataPoint[];
  ctx?: Record<string, unknown>;
}): DataPoint[] {
  const state = viz.ctx?.timeInterval as TimeIntervalState | undefined;
  return state && (viz._data === state.rows || viz._data === state.drawn)
    ? state.raw
    : viz._data;
}
