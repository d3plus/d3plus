/**
    Matrix seriation: `rowSort` and `columnSort` as `"total"` (largest sum
    first) or `"cluster"` (the leaf order of an average-linkage clustering
    of each row's, or column's, cell values), on top of a comparator.
*/

import type {DataPoint} from "@d3plus/data";
import {hierarchicalCluster, leafOrder} from "@d3plus/math";
import type {ClusterNode} from "@d3plus/math";

import type {VizInstance} from "../viz/vizTypes.js";

/** A value a Matrix row or column takes. */
type AxisValue = DataPoint[keyof DataPoint];

/** A Matrix axis. */
export type MatrixAxis = "row" | "column";

/** What `rowSort` and `columnSort` take: a comparator, or a seriation by name. */
export type MatrixSort =
  "total" | "cluster" | ((a: AxisValue, b: AxisValue) => number);

/** An axis's values in drawing order, and the clustering that ordered them. */
export interface MatrixOrder {
  values: AxisValue[];
  /** With `"cluster"`: the tree, whose leaf indices point into `values` as given. */
  tree?: ClusterNode | null;
  /** With `"cluster"`: the values as given, which the tree's leaf indices point into. */
  input?: AxisValue[];
}

/** Orders values by their text. */
export const localeCompare = (a: AxisValue, b: AxisValue): number =>
  `${a}`.localeCompare(`${b}`);

/**
    The value each Matrix cell holds for seriation: its `colorScale` value,
    else its `size` value, else `1` for every cell with data (so a matrix
    with neither is ordered by which cells it fills). Non-numbers count as
    missing.
    @param viz The chart.
*/
export function matrixCellValue(
  viz: VizInstance,
): (d: DataPoint, i: number) => number {
  const colorScale = viz.schema.colorScale as
    ((d: DataPoint, i: number) => unknown) | undefined;
  const read =
    typeof colorScale === "function"
      ? colorScale
      : viz._size
        ? (viz._size as (d: DataPoint, i: number) => unknown)
        : () => 1;
  return (d, i) => {
    const v = read(d, i);
    if (v === null || v === undefined || v === "" || Array.isArray(v))
      return NaN;
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  };
}

/**
    Each row's (or column's) cell values, one vector per value in `values`,
    one position per value in `across`: the sum of the cell's rows' values,
    or NaN for a cell without one.
    @param viz The chart.
    @param data Its rows.
    @param axis The axis whose values the vectors stand for.
    @param values That axis's values.
    @param across The other axis's values.
*/
export function matrixVectors(
  viz: VizInstance,
  data: DataPoint[],
  axis: MatrixAxis,
  values: AxisValue[],
  across: AxisValue[],
): number[][] {
  const other: MatrixAxis = axis === "row" ? "column" : "row";
  const own = viz.schema[axis] as (d: DataPoint, i: number) => AxisValue;
  const cross = viz.schema[other] as (d: DataPoint, i: number) => AxisValue;
  const value = matrixCellValue(viz);
  const at = new Map(values.map((v, k) => [v, k]));
  const acrossAt = new Map(across.map((v, k) => [v, k]));
  const out = values.map(() => new Array<number>(across.length).fill(NaN));
  data.forEach((d, i) => {
    const r = at.get(own(d, i));
    const c = acrossAt.get(cross(d, i));
    const v = value(d, i);
    if (r === undefined || c === undefined || !Number.isFinite(v)) return;
    out[r][c] = Number.isFinite(out[r][c]) ? out[r][c] + v : v;
  });
  return out;
}

/**
    Orders an axis's values by `sort`: a comparator, `"total"` (the largest
    sum of cell values first, ties by name), or `"cluster"` (the leaf order
    of an average-linkage, Euclidean clustering of the cell value vectors,
    with optimal leaf ordering; a missing cell is left out of the
    distances, scaled up as R's `dist` does). Anything else orders by name.
    @param viz The chart.
    @param data Its rows.
    @param axis The axis to order.
    @param values Its values.
    @param across The other axis's values.
    @param sort How to order them.
*/
export function matrixOrder(
  viz: VizInstance,
  data: DataPoint[],
  axis: MatrixAxis,
  values: AxisValue[],
  across: AxisValue[],
  sort: unknown,
): MatrixOrder {
  if (typeof sort === "function")
    return {
      values: values
        .slice()
        .sort(sort as (a: AxisValue, b: AxisValue) => number),
    };
  if (sort !== "total" && sort !== "cluster")
    return {values: values.slice().sort(localeCompare)};
  const input = values.slice().sort(localeCompare);
  const vectors = matrixVectors(viz, data, axis, input, across);
  if (sort === "total") {
    const totals = vectors.map(v =>
      v.reduce((sum, x) => (Number.isFinite(x) ? sum + x : sum), 0),
    );
    const order = input.map((_, k) => k);
    order.sort(
      (a, b) => totals[b] - totals[a] || localeCompare(input[a], input[b]),
    );
    return {values: order.map(k => input[k])};
  }
  const tree = hierarchicalCluster(vectors);
  return {values: leafOrder(tree).map(k => input[k]), tree, input};
}
