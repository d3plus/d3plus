/**
    The rows a chart's rollup merged into each of its drawn rows, kept so a
    nested chart can draw them (see `rowsBehind`).

    @module
*/
import type {DataPoint} from "@d3plus/data";

/** The rows each merged row was rolled up from. */
const rolled = new WeakMap<object, DataPoint[]>();

/** The drawn rows each threshold bucket folds together. */
const buckets = new WeakMap<object, DataPoint[]>();

/** Records the rows (`leaves`) a rollup merged into `merged`. */
export function rememberRolledRows(
  merged: DataPoint,
  leaves: DataPoint[],
): void {
  if (merged && typeof merged === "object") rolled.set(merged, leaves);
}

/**
    Records the drawn rows (`members`) a threshold bucket folds together.
    Its raw rows are read from them when first asked for.
*/
export function rememberBucketRows(
  bucket: DataPoint,
  members: DataPoint[],
): void {
  if (bucket && typeof bucket === "object") buckets.set(bucket, members);
}

/** The drawn rows a threshold bucket folds together, if `d` is one. */
export function bucketRows(d: unknown): DataPoint[] | undefined {
  return d && typeof d === "object" ? buckets.get(d) : undefined;
}

/** The rows a rollup merged into `d` (a bucket's, its members' rows), if it merged any. */
export function rolledRows(d: unknown): DataPoint[] | undefined {
  if (!d || typeof d !== "object") return undefined;
  const own = rolled.get(d);
  if (own) return own;
  const members = buckets.get(d);
  if (!members) return undefined;
  const leaves = members.flatMap(m => rolledRows(m) ?? [m]);
  rolled.set(d, leaves);
  return leaves;
}
