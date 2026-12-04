/**
    `computePlotInitialDomains` — third stage of Plot's pipeline. Bridges the
    raw per-axis values (`xData`/`yData`/etc.) into the initial `domains`
    object that `computePlotScales` consumes. Handles both branches:

    - **Stacked** (`viz.schema.stacked`): filters to Area/Bar shapes, computes
      group totals, sorts axisData by discrete-then-group-sum-then-opp,
      builds `discreteKeys`/`stackKeys`/`stackData`, fills in missing Area
      filler points, runs d3-stack with the configured order/offset, then
      derives `domains` from the stack extents (widened to fit any bar error
      bars around their stacked ends). Each stacked row and its source datum
      also gets its share of its stack's total (see `stampShare`), unless the
      chart opts out with `_stackShares: false`.
    - **Non-stacked**: sorts axisData by the discrete accessor; `domains` is
      either the data values (for the discrete axis or user-sorted axes) or
      extent (for continuous).

    Side effects: mutates `axisData` (sort), `data` (sort + filler pushes).
    Mutations are intentional — Plot._draw consumers downstream read these
    arrays in their mutated order.
*/
import {extent, groups, max, min, sum} from "d3-array";
import * as d3Shape from "d3-shape";

import type {DataPoint} from "@d3plus/data";

import type {PlotDatum} from "../features/plotPaint.js";
import type {TransformStage, VizContext} from "../pipeline/stages.js";
import {stampShare} from "../features/shareKey.js";
import {stackedConfidenceValues} from "./barConfidence.js";
import {isSpanAxis, spanDomain} from "./discreteSpan.js";
import {
  orderLast,
  shiftStack,
  stackOffsetDiverging,
  stackOrderTotalDescending,
} from "./stackHelpers.js";
import {
  neutralStack,
  neutralStackKeys,
  seriesDataRanks,
  seriesListRanks,
  stackNeutralMatcher,
  type StackNeutralSetting,
} from "./stackNeutral.js";
import {plotSeriesIds, stackPositions} from "./stackLegendOrder.js";
import {trendDomainValues} from "./trendLines.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {vizDiscrete} from "../viz/discrete.js";
import {growFromValue} from "./baselineDomain.js";
import {stackGaps, type StackGap} from "./stackGaps.js";

/** A formatted Plot data row (the PlotDatum shape produced by `formatPlotData`). */
type Row = Record<string, unknown>;
/** A domain value for any of the four axes. */
type DomainValue = number | string | Date;

interface StackedCtx {
  data: Row[];
  axisData: Row[];
  xData: unknown[];
  yData: unknown[];
  opp: string | undefined;
  stackGroup: (d: DataPoint, i: number) => string;
}

/**
    Pushes filler points for any Area series missing from a discrete group,
    so the d3-stack has a complete grid: at 0, or inside a series' run at
    what it stacks there (see `stackGaps`), which it returns. Mutates
    `data` in place.
*/
function fillMissingAreaPoints(
  viz: VizInstance,
  ctx: {
    axisData: Row[];
    data: Row[];
    stackData: Row[][];
    stackKeys: unknown[];
    stackGroup: (d: DataPoint, i: number) => string;
    opp: string | undefined;
  },
): Map<string, Map<number, StackGap>> {
  const {axisData, data, stackData, stackKeys, stackGroup, opp} = ctx;
  const discrete = vizDiscrete(viz);
  const gaps = stackGaps(viz.schema.connectGaps, stackData, discrete, `${opp}`);
  stackData.forEach((g: Row[], step: number) => {
    const ids = Array.from(new Set(g.map((d: Row) => d.id)));
    if (ids.length < stackKeys.length) {
      stackKeys.forEach((k: unknown) => {
        if (!ids.includes(k)) {
          const d = axisData.filter((d: Row) => d.id === k)[0];
          const shape = d.shape as string;
          if (shape === "Area") {
            const group = stackGroup(d.data as DataPoint, d.i as number);
            const gap = gaps.get(`${k}`)?.get(step);
            const fillerPoint: Row = {
              __d3plus__: true,
              data: d.data,
              discrete:
                (d.shape as string) === "Bar"
                  ? `${g[0][vizDiscrete(viz)]}_${group}`
                  : `${g[0][vizDiscrete(viz)]}`,
              group,
              id: d.id,
              ids: k,
              shape,
              [vizDiscrete(viz)]: g[0][vizDiscrete(viz)],
              [opp as string]: gap?.value ?? 0,
              gapFill: true,
              gapOpen: gap?.open ?? false,
            };
            data.push(fillerPoint);
          }
        }
      });
    }
  });
  return gaps;
}

/**
    Stamps each stacked row (and its source datum, which tooltip accessors
    receive) with its share (`stampShare`): its value as a fraction of the
    total stack at its discrete position. Both sides use absolute values, so
    a diverging stack's negative segments get positive shares and every
    stack's shares sum to 1. Runs before filler points are added, since a
    filler reuses another point's source datum.
*/
function stampStackShares(data: Row[], opp: string | undefined): void {
  const stacked = data.filter((d: Row) =>
    ["Area", "Bar"].includes(d.shape as string),
  );
  const totals = new Map<unknown, number>();
  for (const d of stacked)
    totals.set(
      d.discrete,
      (totals.get(d.discrete) || 0) +
        Math.abs(+(d[opp as string] as number) || 0),
    );
  for (const d of stacked) {
    const total = totals.get(d.discrete);
    const share = total
      ? Math.abs(+(d[opp as string] as number) || 0) / total
      : 0;
    stampShare(d, share);
    if (d.data) stampShare(d.data as Row, share);
  }
}

/**
    Sorts the axis data for stacking: by the discrete axis (or its user sort),
    then by each stack group's summed value, then by value. Mutates `axisData`.
*/
function sortStackedAxisData(
  viz: VizInstance,
  axisData: Row[],
  opp: string | undefined,
): void {
  const stackedData = axisData.filter((d: Row) =>
    ["Area", "Bar"].includes(d.shape as string),
  );

  const groupValues = groups(stackedData, (d: Row) => d.group as string).reduce(
    (obj: Record<string, number>, [key, values]) => {
      if (!obj[key]) obj[key] = 0;
      obj[key] += sum(
        values as Row[],
        (dd: Row) => dd[opp as string] as number,
      );
      return obj;
    },
    {},
  );

  axisData.sort((a: Row, b: Row) => {
    if (viz.schema[`${vizDiscrete(viz)}Sort`])
      return viz.schema[`${vizDiscrete(viz)}Sort`](a.data, b.data);
    const a1 = a[vizDiscrete(viz)] as number,
      b1 = b[vizDiscrete(viz)] as number;
    if (a1 - b1 !== 0) return a1 - b1;
    if (a.group !== b.group)
      return groupValues[b.group as string] - groupValues[a.group as string];
    return (b[opp as string] as number) - (a[opp as string] as number);
  });
}

/**
    The stack keys of the `stackNeutral` series, when a diverging stack
    names one; null otherwise (including under any other `stackOffset`).
*/
function stackNeutralKeys(
  viz: VizInstance,
  axisData: Row[],
): Set<string> | null {
  if (viz._stackOffset !== stackOffsetDiverging) return null;
  const isNeutral = stackNeutralMatcher(
    viz.schema.stackNeutral as StackNeutralSetting,
    (d, i) => viz._ids(d, i).slice(0, viz._drawDepth + 1),
  );
  return isNeutral ? neutralStackKeys(axisData, isNeutral) : null;
}

/**
    Runs d3-stack over the discrete groups with the configured order and
    offset. Sorts `stackKeys` in place when the order is an explicit key array.
    A threshold bucket (see `stackThreshold.ts`) stacks last, on top. With
    `neutral` keys (see `stackNeutral.ts`), the stack centers on them, the
    others placed along the scale by their data order (or the chart's
    `stackOrder`, when set).
*/
function runStack(
  viz: VizInstance,
  stackKeys: unknown[],
  stackGroupsData: Row[][],
  opp: string | undefined,
  bucketKeys: Set<string>,
  neutral: {keys: Set<string>; rows: Row[]} | null,
  gaps: Map<string, Map<number, StackGap>>,
): number[][][] {
  const order = viz._stackOrder;

  // An explicit key array orders `stackKeys` directly (then d3-stack keeps
  // that order via `stackOrderNone`); every other order is a comparator that
  // reranks the series d3-stack builds, so `stackKeys` is left in input order.
  if (Array.isArray(order))
    stackKeys.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const baseOrder = Array.isArray(order) ? d3Shape.stackOrderNone : order;
  let stackOrder: unknown = baseOrder;
  let offset: unknown = viz._stackOffset;
  viz._stackNeutralRanks = undefined;
  if (neutral) {
    const nameOf = (row: Row) =>
      viz
        ._ids(row.data as DataPoint, row.i as number)
        .slice(0, viz._drawDepth + 1)
        .join("_");
    const seriesOf = new Map(
      neutral.rows.filter(r => r.data).map(r => [`${r.id}`, nameOf(r)]),
    );
    const dataRanks = seriesDataRanks(
      neutral.rows.filter(r => r.data),
      nameOf,
    );
    // The scale's order: the data's by default, else the chart's stackOrder.
    const fixed = Array.isArray(order)
      ? seriesListRanks(order, dataRanks)
      : order === stackOrderTotalDescending
        ? dataRanks
        : undefined;
    const centered = neutralStack(
      neutral.keys,
      seriesOf,
      baseOrder as unknown as Parameters<typeof neutralStack>[2],
      fixed,
    );
    stackOrder = centered.order;
    offset = centered.offset;
    viz._stackNeutralRanks = centered.ranks;
  }

  // d3-stack's generics don't model d3plus's dynamically-keyed rows; the
  // order/offset/value accessors are cast (`as never`) at the boundary, and
  // the configured stack is invoked as a `Row[][] -> number[][][]` function.
  return (
    d3Shape
      .stack()
      .keys(stackKeys as string[])
      .offset(offset as never)
      .order(
        (bucketKeys.size
          ? orderLast(stackOrder as Parameters<typeof orderLast>[0], bucketKeys)
          : stackOrder) as never,
      )
      .value(((group: Row[], key: string, step: number) => {
        const d = group.filter((g: Row) => g.id === key);
        return d.length
          ? (d[0][opp as string] as number)
          : (gaps.get(`${key}`)?.get(step)?.value ?? 0);
      }) as never) as unknown as (data: Row[][]) => number[][][]
  )(stackGroupsData);
}

/** Stacked branch: d3-stack + extent-derived domains. */
function computeStackedDomains(
  viz: VizInstance,
  ctx: StackedCtx,
): Partial<VizContext> {
  const {data, axisData, xData, yData, opp, stackGroup} = ctx;

  sortStackedAxisData(viz, axisData, opp);

  const discreteKeys = Array.from(
    new Set(axisData.map((d: Row) => d.discrete)),
  );
  const stackKeys = Array.from(new Set(axisData.map((d: Row) => d.id)));

  const stackGroupsData: Row[][] = groups(axisData, (d: Row) => d.discrete).map(
    ([, values]) => values,
  );

  if (viz._stackShares !== false) stampStackShares(data, opp);
  const gaps = fillMissingAreaPoints(viz, {
    axisData,
    data,
    stackData: stackGroupsData,
    stackKeys,
    stackGroup,
    opp,
  });

  if (viz.schema[`${vizDiscrete(viz)}Sort`]) {
    data.sort((a: Row, b: Row) =>
      viz.schema[`${vizDiscrete(viz)}Sort`](a.data, b.data),
    );
  } else {
    data.sort(
      (a: Row, b: Row) =>
        (a[vizDiscrete(viz)] as number) - (b[vizDiscrete(viz)] as number),
    );
  }

  const bucketKeys = new Set(
    axisData
      .filter((d: Row) => (d.data as DataPoint | undefined)?._isAggregation)
      .map((d: Row) => d.id as string),
  );
  const neutralKeys = stackNeutralKeys(viz, axisData);
  const stackData = runStack(
    viz,
    stackKeys,
    stackGroupsData,
    opp,
    bucketKeys,
    neutralKeys?.size ? {keys: neutralKeys, rows: axisData} : null,
    gaps,
  );
  // A stack starts at `growFrom`, when set.
  shiftStack(stackData, growFromValue(viz) ?? 0);

  const discreteData = (
    vizDiscrete(viz) === "x" ? xData : yData
  ) as DomainValue[];
  // Trend fits and bar error bars (on their stacked ends) widen the stack's extent.
  const widen = trendDomainValues(viz._trendFits || []);
  if (viz._confidence && (opp === "x" || opp === "y"))
    widen.push(
      ...stackedConfidenceValues(
        axisData as PlotDatum[],
        opp,
        stackData,
        stackKeys,
        discreteKeys,
      ),
    );
  const discreteTime = vizDiscrete(viz) === "x" ? viz._xTime : viz._yTime;

  const domains: Record<string, DomainValue[]> = {
    [vizDiscrete(viz)]: (viz._discreteExtent
      ? spanDomain(viz, axisData)
      : discreteTime
        ? extent(discreteData as (number | Date)[])
        : discreteData) as DomainValue[],
    [opp as string]: [
      min([
        ...stackData.map(
          (g: number[][]) => min(g.map((p: number[]) => p[0])) as number,
        ),
        ...widen,
      ]) as number,
      max([
        ...stackData.map(
          (g: number[][]) => max(g.map((p: number[]) => p[1])) as number,
        ),
        ...widen,
      ]) as number,
    ],
  };

  return {
    plotInitialDomains: domains,
    plotDiscreteKeys: discreteKeys,
    plotStackData: stackData,
    plotStackKeys: stackKeys,
    plotStackPositions: drawnStackPositions(
      viz,
      axisData,
      stackData,
      stackKeys,
      !!neutralKeys?.size,
    ),
  };
}

/**
    Where each series sits in the drawn stacks (see `stackLegendOrder.ts`):
    along the value axis, for a stack centered on a neutral series.
*/
function drawnStackPositions(
  viz: VizInstance,
  axisData: Row[],
  stackData: number[][][],
  stackKeys: unknown[],
  alongAxis: boolean,
) {
  const series = new Map<string, string>();
  for (const row of axisData) {
    const key = `${row.id}`;
    if (series.has(key) || !row.data) continue;
    const ids = plotSeriesIds(viz, row.data as DataPoint, row.i as number);
    if (ids.length) series.set(key, ids[0]);
  }
  return stackPositions(
    stackData,
    stackKeys,
    key => series.get(key),
    alongAxis,
  );
}

/** Non-stacked branch: data-values-or-extent domains per axis. */
function computeNonStackedDomains(
  viz: VizInstance,
  ctx: {
    axisData: Row[];
    xData: unknown[];
    x2Data: unknown[];
    yData: unknown[];
    y2Data: unknown[];
  },
): Partial<VizContext> {
  const {axisData, xData, x2Data, yData, y2Data} = ctx;
  const xTime = viz._xTime,
    x2Time = viz._x2Time,
    yTime = viz._yTime,
    y2Time = viz._y2Time;
  const discrete = vizDiscrete(viz) || "x";

  if (viz.schema[`${vizDiscrete(viz)}Sort`]) {
    axisData.sort((a: Row, b: Row) =>
      viz.schema[`${vizDiscrete(viz)}Sort`](a.data, b.data),
    );
  } else {
    axisData.sort(
      (a: Row, b: Row) => (a[discrete] as number) - (b[discrete] as number),
    );
  }

  const domains: Record<string, DomainValue[]> = {
    x: (isSpanAxis(viz, "x")
      ? spanDomain(viz, axisData)
      : (!xTime && vizDiscrete(viz) === "x") ||
          viz.schema.xSort ||
          viz._swarm?.cross === "x"
        ? xData
        : extent(xData as (number | Date)[])) as DomainValue[],
    // A variable-width axis's width shares (`barWidthShare`) line up with its bars.
    x2: (isSpanAxis(viz, "x")
      ? spanDomain(viz, axisData)
      : (!x2Time && vizDiscrete(viz) === "x") || viz.schema.x2Sort
        ? x2Data
        : extent(x2Data as (number | Date)[])) as DomainValue[],
    y: (isSpanAxis(viz, "y")
      ? spanDomain(viz, axisData)
      : (!yTime && vizDiscrete(viz) === "y") ||
          viz.schema.ySort ||
          viz._swarm?.cross === "y"
        ? yData
        : extent(yData as (number | Date)[])) as DomainValue[],
    y2: (isSpanAxis(viz, "y")
      ? spanDomain(viz, axisData)
      : (!y2Time && vizDiscrete(viz) === "y") || viz.schema.y2Sort
        ? y2Data
        : extent(y2Data as (number | Date)[])) as DomainValue[],
  };

  return {
    plotInitialDomains: domains,
    plotDiscreteKeys: [],
    plotStackData: [],
    plotStackKeys: [],
  };
}

export const computePlotInitialDomains: TransformStage = ({
  viz,
  plotFormattedData,
  plotAxisData,
  xData,
  x2Data,
  yData,
  y2Data,
  plotStackGroup,
}) => {
  const data = plotFormattedData || [];
  const axisData = plotAxisData || [];
  const stackGroup = plotStackGroup as (d: DataPoint, i: number) => string;
  const opp = vizDiscrete(viz)
    ? vizDiscrete(viz) === "x"
      ? "y"
      : "x"
    : undefined;

  const out = viz.schema.stacked
    ? computeStackedDomains(viz, {
        data,
        axisData,
        xData: xData || [],
        yData: yData || [],
        opp,
        stackGroup,
      })
    : computeNonStackedDomains(viz, {
        axisData,
        xData: xData || [],
        x2Data: x2Data || [],
        yData: yData || [],
        y2Data: y2Data || [],
      });
  // A small-multiples panel with shared scales takes every panel's domains.
  const shared = viz._plotFacetScales?.domains;
  if (shared && out.plotInitialDomains)
    out.plotInitialDomains = {...out.plotInitialDomains, ...shared};
  return out;
};
