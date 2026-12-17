/**
    The accessibility state a chart instance carries between draws (its
    generated description and its forced-colors paint), part of
    `VizInstance`.

    @module
*/
import type {ForcedSeriesMemo} from "./forcedColorsScene.js";

/** What a chart keeps of its description and forced-colors paint. */
export interface VizA11yState {
  /** The description the chart wrote from its data on its latest draw (see `updateChartDescription`). */
  _description?: string;
  /** Whether the latest draw painted in forced colors (see `applyForcedColors`). */
  _forcedColorsDrawn?: boolean;
  /** Stops the `"auto"` forced-colors watcher, while one is installed. */
  _forcedColorsWatch?: () => void;
  /** The texture and dash each series color took in forced colors. */
  _forcedSeries?: ForcedSeriesMemo;
}
