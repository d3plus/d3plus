/**
    The entries of a chart's Back history (`Viz._history`). Types only.
*/

import type {DataPoint} from "@d3plus/data";

import type {ControlsHistoryEntry} from "../drawSteps/controlsTypes.js";

/** A drill-down entry on the Back history (`Viz._history`), pushed by a click.shape drill-down or a partition zoom and popped by Back. */
export interface DrillDownHistoryEntry {
  kind?: "drill";
  depth: number;
  filter?: (d: DataPoint, i: number) => boolean;
  /** `groupBy[groupDepth]`'s value for the clicked node — identifies the reunion node the Back morph grows back into. */
  groupId?: unknown;
  /** The groupBy index `groupId` was read at (== `_drawDepth` when the node was clicked). */
  groupDepth?: number;
  /** The legend's hide/solo state a drill to a deeper level cleared, which Back puts back. */
  legend?: LegendState;
}

/** The legend's hide/solo state: the legend ids hidden, and the ones shown alone. */
export interface LegendState {
  hidden: (string | number)[];
  solo: (string | number)[];
}

/** A legend entry on the Back history (`Viz._history`): the legend's hide/solo state before a legend click changed it. */
export interface LegendHistoryEntry extends LegendState {
  kind: "legend";
}

/**
    A chart's own step on the Back history (`Viz._history`), such as a
    Network cluster it opened: Back runs `undo`.
*/
export interface ChartHistoryEntry {
  kind: "chart";
  /** Names the step, so the chart can find (and drop) it again. */
  key: string;
  /** Puts the chart back as it was before the step. */
  undo: () => void;
}

/** One entry on the Back history (`Viz._history`). */
export type HistoryEntry =
  | DrillDownHistoryEntry
  | LegendHistoryEntry
  | ControlsHistoryEntry
  | ChartHistoryEntry;
