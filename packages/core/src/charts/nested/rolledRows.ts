/**
    The rows a chart's rollup merged into each of its drawn rows, kept so a
    nested chart can draw them (see `rowsBehind`).

    @module
*/
import type {DataPoint} from "@d3plus/data";

/** The rows each merged row was rolled up from. */
const rolled = new WeakMap<object, DataPoint[]>();

/** Records the rows (`leaves`) a rollup merged into `merged`. */
export function rememberRolledRows(
  merged: DataPoint,
  leaves: DataPoint[],
): void {
  if (merged && typeof merged === "object") rolled.set(merged, leaves);
}

/** The rows a rollup merged into `d`, if it merged any. */
export function rolledRows(d: unknown): DataPoint[] | undefined {
  return d && typeof d === "object" ? rolled.get(d) : undefined;
}
