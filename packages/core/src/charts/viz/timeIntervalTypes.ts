/**
    The types of the `timeInterval` and `timeIntervalConfig` options. Types
    only, so `D3plusConfig` can name them without loading any chart code.

    @module
*/
import type {ControlPosition} from "../drawSteps/controlsTypes.js";

/** A calendar period `timeInterval` rolls dates up to. */
export type TimeIntervalName = "day" | "week" | "month" | "quarter" | "year";

/** The `timeIntervalConfig` options. */
export interface TimeIntervalConfig {
  /** Whether a row of buttons (an "Interval" control, see `controls`) switches between periods. Defaults to `true`. */
  control?: boolean;
  /** The periods the switcher offers. Defaults to each period that splits the chart's dates into more than one period, leaving out one that splits them exactly as a coarser one does. */
  intervals?: TimeIntervalName[];
  /** Where the switcher shows, in place of `controlsConfig.position`. */
  position?: ControlPosition;
}
