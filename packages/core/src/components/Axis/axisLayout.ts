/**
    Standalone axis layout function. Given an `Axis`-shaped object (or any
    plain object with the same fields), computes the axis's scale, tick
    layout, label sizing, and `outerBounds` with **zero DOM access**. Used by
    both `Axis.render()` (which then runs a paint phase against the result)
    and `Axis.measure()` (which returns immediately).

    Config is read from `axis.schema.<key>` (the `installFluent` storage);
    scratch state (`_d3Scale`, `_margin`, `_position`, etc.) reads and writes
    `axis._<key>` directly.

    The function mutates the input `axis` to populate `_d3Scale`,
    `_d3ScaleNegative`, `_outerBounds`, `_margin`, `_availableTicks`,
    `_visibleTicks`, `_labelRotation`, `_tickUnit`, `_labelFormat` — matching
    the side effects the original inline `Axis.render` body had. It also
    returns the local layout artifacts the paint phase consumes (`ticks`,
    `labels`, `range`, `textData`, `tickFormat`, `hBuff`, `wBuff`, `tickGet`,
    `labelHeight`, `bounds`) so callers can destructure those without
    re-reading them off the instance.

    This is the canonical v4 chart-as-data shape — Plot's test axes and any
    future "how much room does this axis need?" caller drives layout via
    pure data, no Axis class instance required (any object satisfying the
    duck-typed AxisLike shape works).
*/
import {max} from "d3-array";
import {timeFormatDefaultLocale} from "d3-time-format";

import type Axis from "./Axis.js";
import {
  applyTitleMargin,
  computeAxisBounds,
  computeBuffers,
  createTextData,
  isDiscreteScale,
  labelDepth,
  limitLabels,
  wholeLineLabels,
} from "./axisLayoutLabels.js";
import {labelRoom} from "./axisLabelSize.js";
import {layoutAxisLevels} from "./axisLevels.js";
import {strictMaxSize} from "./axisMaxSize.js";
import {thinAxisTicks} from "./axisTickStride.js";
import type {AxisTextDatum, TickGet} from "./axisLayoutLabels.js";
import {buildTickFormat, labelSets, setAxisScale} from "./axisLayoutScale.js";
import {FLAT, autoAngle, settingTurn, slantedReach} from "./axisLabelAngle.js";
import type {LabelTurn} from "./axisLabelAngle.js";
import type {AxisOrient} from "./axisLabelAngle.js";
import {axisScaleData, axisTimeLocale, resetAxisDates} from "./timeValues.js";

/**
    Result of `measureAxis()`. Holds layout artifacts the paint phase of
    `Axis.render()` (and any caller that wants to construct a paint loop)
    needs to consume. Most layout state also mutates onto the input `axis`
    (`_d3Scale`, `_outerBounds`, `_margin`, etc.) so instance methods and
    callers reading those slots stay in sync.
*/
export interface AxisLayoutResult {
  ticks: unknown[];
  labels: unknown[];
  range: number[];
  textData: AxisTextDatum[];
  tickFormat: (d: unknown) => string;
  hBuff: number;
  wBuff: number;
  tickGet: TickGet;
  labelHeight: number;
  bounds: Record<string, number>;
}

/** A tick's pixel size along the axis, read from its shape config. */
function tickSize(axis: Axis, width: string): TickGet {
  const tickValue =
    axis.schema.shape === "Circle"
      ? axis.schema.shapeConfig.r
      : axis.schema.shape === "Rect"
        ? axis.schema.shapeConfig[width]
        : axis.schema.shapeConfig.strokeWidth;
  return typeof tickValue !== "function" ? () => tickValue : tickValue;
}

/**
    The standalone axis layout pass. Accepts any object satisfying the
    Axis-instance shape (the production `Axis` class is the canonical input).
    Pure compute — no DOM, no rendering. Mutates the input to set
    `_d3Scale`/`_outerBounds`/`_margin`/etc. for callers that read those off
    the instance afterward. `measureAxis` (see `axisLimit.ts`) runs it again
    without the title when the labels don't fit `maxSize` beside it.
*/
export function layoutAxis(axis: Axis): AxisLayoutResult {
  const timeLocaleObj = axisTimeLocale(axis);
  timeFormatDefaultLocale(
    timeLocaleObj as Parameters<typeof timeFormatDefaultLocale>[0],
  );

  const {width, height, x, y, horizontal, opposite} = axis._position,
    p = axis.schema.padding,
    rangeOuter = [p, (axis.schema[width] as number) - p];

  const tickGet = tickSize(axis, width);

  const margin: Record<string, number> = (axis._margin = {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });
  resetAxisDates(axis);
  axis._scaleData = axisScaleData(axis);

  let labels: unknown[] = [],
    range: number[] = [],
    ticks: unknown[] = [];

  const tickFormat = buildTickFormat(axis, timeLocaleObj, () => labels);
  axis._labelFormat = tickFormat;

  // Rebuilds the scale (over `newRange`, else the configured range) and
  // keeps the labels the formatter reads in step with it.
  const rescale = (newRange?: number[]) =>
    ({range, ticks, labels} = setAxisScale(
      axis,
      rangeOuter,
      tickGet,
      newRange,
    ));
  axis._labelSet = 0;
  axis._levelLayout = undefined;
  rescale();

  const titleRange = applyTitleMargin(axis, {range, p, height, margin});

  const {hBuff, wBuff} = computeBuffers(axis, ticks, tickGet, height);
  // Outer level rows take room the labels can't (see `labelRoom`).
  axis._levelLayout = layoutAxisLevels(axis, labels, hBuff);

  // Labels at given values naming things (one per variable-width bar, or a
  // bucketed color scale's) wrap within their own share of the axis: along
  // a horizontal axis, a wide bar's label lies flat across it while a
  // narrow one's wraps (see `fitOwnSpaces`); along a vertical one, the
  // labels left shown take the room the hidden ones leave (see
  // `regrowShown`).
  const named =
    !isDiscreteScale(axis.schema.scale) &&
    rotatesLabels(axis, labels, tickFormat);
  const labelCtx = {
    rangeOuter,
    horizontal,
    hBuff,
    p,
    tickFormat,
    rescale,
    ownSpace: horizontal && named,
    regrow: !horizontal && named,
    strict: strictMaxSize(axis, horizontal),
  };
  const setting = axis._labelRotationSetting;
  turnLabels(axis, settingTurn(setting, horizontal));
  let textData = layoutLabels(axis, {range, labels}, labelCtx);
  // Given a list of label lists, the axis labels the first whose labels all
  // fit whole, else the last one, thinned.
  const sets = labelSets(axis)?.length ?? 0;
  for (let set = 1; set < sets && labelMisses(textData); set++) {
    axis._labelSet = set;
    textData = layoutLabels(axis, rescale(), labelCtx);
  }

  if (setting === undefined && horizontal)
    textData = autoRotateLabels(axis, textData, {
      labels,
      tickFormat,
      ownSpace: labelCtx.ownSpace,
      rangeOuter,
      relayout: () => layoutLabels(axis, rescale(), labelCtx),
    });

  hideTruncatedTicks(axis, textData, ticks);
  alignLabelOffsets(axis, textData);
  limitAxis(axis, textData, labelCtx);
  // Crowded ticks thin to an even stride around the labels left shown.
  ticks = thinAxisTicks(axis, ticks, labels, textData);
  axis._labelOverflow = slantedOverflow(axis, textData, range);

  // The title is drawn across the final range, which the label passes can
  // have changed.
  applyTitleMargin(axis, {range, p, height, margin, measured: titleRange});
  axis._levelLayout = layoutAxisLevels(axis, labels, hBuff);

  const labelHeight = max(textData, (t: AxisTextDatum) => t.height) || 0;

  const bounds = computeAxisBounds(axis, {
    textData,
    rangeOuter,
    hBuff,
    horizontal,
    p,
    width,
    height,
    x,
    y,
    opposite,
    margin,
  });

  return {
    ticks,
    labels,
    range,
    textData,
    tickFormat,
    hBuff,
    wBuff,
    tickGet,
    labelHeight,
    bounds,
  };
}

/**
    How far the first and last slanted labels shown reach past the start and
    end of `range`, along the axis (0 when they don't, or aren't slanted).
*/
export function slantedOverflow(
  axis: Axis,
  textData: AxisTextDatum[],
  range: number[],
): [number, number] {
  const shown = textData.filter((t: AxisTextDatum) => !t.truncated && t.slant);
  if (!shown.length) return [0, 0];
  const lo = Math.min(range[0], range[range.length - 1]);
  const hi = Math.max(range[0], range[range.length - 1]);
  const reach = (t: AxisTextDatum) =>
    slantedReach(
      axis.schema.orient as AxisOrient,
      t.angle!,
      t.width,
      t.height - t.fP,
    );
  const first = shown[0];
  const last = shown[shown.length - 1];
  return [
    Math.max(0, reach(first)[0] - (first.position - lo)),
    Math.max(0, reach(last)[1] - (hi - last.position)),
  ];
}

/**
    Under a strict `maxSize` (see `strictMaxSize`), leaves out each label
    reaching further out than the limit leaves room for (see
    `limitLabels`); its tick stays. Records what it did on `axis._limited`.
*/
function limitAxis(
  axis: Axis,
  textData: AxisTextDatum[],
  ctx: {horizontal: boolean; hBuff: number; p: number; strict: boolean},
): void {
  const {horizontal, hBuff, p, strict} = ctx;
  const room = labelRoom(axis, horizontal, hBuff, p);
  axis._limited = strict
    ? {dropped: limitLabels(textData, horizontal, room), room}
    : undefined;
}

/** The ticks whose labels the layout hides no longer count as visible. */
function hideTruncatedTicks(
  axis: Axis,
  textData: AxisTextDatum[],
  ticks: unknown[],
): void {
  const hidden = new Set(
    textData
      .filter((t: AxisTextDatum) => t.truncated)
      .map((t: AxisTextDatum) => t.d),
  );
  if (hidden.size)
    axis._visibleTicks = ticks.filter((t: unknown) => !hidden.has(t));
}

/**
    Moves every offset label to the same offset (the largest), or back in
    line when `labelOffset` is off.
*/
function alignLabelOffsets(axis: Axis, textData: AxisTextDatum[]): void {
  const globalOffset = axis.schema.labelOffset
    ? max(textData, (d: AxisTextDatum) => d.offset || 0)
    : 0;
  textData.forEach(
    (datum: AxisTextDatum) => (datum.offset = datum.offset ? globalOffset : 0),
  );
}

/**
    Left to decide, a horizontal axis of categories rotates its labels when
    that leaves fewer of them cut short or hidden: slanted 30 degrees (see
    `autoAngle`), or upright when that leaves fewer still. Dates and numbers
    thin instead, and rotate only when even their first label alone can't
    lie flat on one line. A vertical axis's labels already lie across it,
    so it never rotates them on its own. Sets `axis._labelRotation`,
    `_labelAngle` and `_labelSlant` and returns the labels laid out as they
    end up.
*/
function autoRotateLabels(
  axis: Axis,
  textData: AxisTextDatum[],
  ctx: {
    labels: unknown[];
    tickFormat: (d: unknown) => string;
    ownSpace: boolean;
    rangeOuter: number[];
    relayout: () => AxisTextDatum[];
  },
): AxisTextDatum[] {
  const {labels, tickFormat, ownSpace, rangeOuter, relayout} = ctx;
  const whole = wholeLineLabels(axis, labels);
  const rotate = rotatesLabels(axis, labels, tickFormat)
    ? (data: AxisTextDatum[]) => labelMisses(data)
    : whole
      ? (data: AxisTextDatum[]) => (data.length && !data[0].fits ? 1 : 0)
      : undefined;
  const misses = rotate ? rotate(textData) : 0;
  // Labels in their own shares rotate only as a last resort: a label that
  // can't fit is hidden, and the rest stay flat (each with its share line,
  // which a rotated label leaves out) unless half or more are hidden.
  if (!rotate || !misses || (ownSpace && misses * 2 < textData.length))
    return textData;
  // Slanted 30 degrees first; standing upright packs more labels side by
  // side, so they stand when that leaves fewer cut short or hidden. Flat
  // labels stay when neither helps.
  let best = {turn: FLAT, misses, data: textData};
  let last = FLAT;
  for (const turn of [
    {rotate: true, angle: autoAngle(axis.schema.orient), slant: true},
    {rotate: true, angle: -90, slant: false},
  ]) {
    turnLabels(axis, (last = turn));
    const data = relayout();
    // Rotated dates must keep their first label, which carries the year,
    // and slanted labels must fit within the axis.
    const tried =
      rotate(data) +
      (whole && data[0]?.truncated ? 1 : 0) +
      (turn.slant && slantedOverflow(axis, data, rangeOuter).some(o => o > 1)
        ? 1
        : 0);
    if (tried < best.misses) best = {turn, misses: tried, data};
    if (!tried) break;
  }
  if (best.turn === last) return best.data;
  turnLabels(axis, best.turn);
  return relayout();
}

/** Sets how the axis draws its labels for the next layout pass. */
function turnLabels(axis: Axis, turn: LabelTurn): void {
  axis._labelRotation = turn.rotate;
  axis._labelAngle = turn.angle;
  axis._labelSlant = turn.slant;
}

/**
    Measures every label against the axis and narrows the range by however
    far the first and last labels reach past its ends, rebuilding the scale
    over the narrowed range and measuring again. Reads `axis._labelRotation`
    for the labels' orientation.
*/
function layoutLabels(
  axis: Axis,
  scale: {range: number[]; labels: unknown[]},
  ctx: {
    rangeOuter: number[];
    horizontal: boolean;
    hBuff: number;
    p: number;
    tickFormat: (d: unknown) => string;
    rescale: (newRange?: number[]) => {range: number[]; labels: unknown[]};
    ownSpace?: boolean;
    regrow?: boolean;
    strict?: boolean;
  },
): AxisTextDatum[] {
  const {rangeOuter, horizontal, hBuff, p, rescale, strict} = ctx;
  let {labels} = scale;
  const measure = (offset = 1) =>
    createTextData(axis, {...ctx, labels, offset});

  let textData = measure();
  let offsetEnabled =
    axis.schema.labelOffset && textData.some((d: AxisTextDatum) => d.truncated);
  if (offsetEnabled) {
    const staggered = measure(2);
    // Under a strict `maxSize`, labels stagger only when both rows fit.
    if (
      strict &&
      !staggerFits(staggered, labelRoom(axis, horizontal, hBuff, p), horizontal)
    )
      offsetEnabled = false;
    else textData = staggered;
  }

  // Narrowing the range can change which labels a time axis draws (its ticks
  // follow the range); a new first or last label is measured again, a few
  // times at most.
  let [first, last] = scale.range;
  for (let pass = 0; pass < 3; pass++) {
    // Only the labels left shown reach past the range: a category axis
    // thinned evenly can end on a label several categories in from the end.
    const shown = textData.filter((t: AxisTextDatum) => !t.truncated);
    const spillovers = [0, 1].map((index: number) => {
      const datum = shown[index ? shown.length - 1 : 0];
      if (!datum) return 0;
      const {height: dHeight, position, rotate, width: dWidth} = datum;
      const compPosition = index ? rangeOuter[1] : rangeOuter[0];
      // A slanted label reaches further to one side of its tick than the other.
      const reach = datum.slant
        ? slantedReach(
            axis.schema.orient as AxisOrient,
            datum.angle!,
            dWidth,
            dHeight - datum.fP,
          )[index]
        : (rotate || !horizontal ? dHeight : dWidth) / 2;
      // Room between the label's tick and the end of the range it faces.
      const room = index ? compPosition - position : position - compPosition;
      return room >= reach ? 0 : reach - room;
    });

    // Slanted labels can reach far past an end: keep at least half the axis
    // for the scale, however far they reach.
    const room = last - first - (rangeOuter[1] - rangeOuter[0]) / 2;
    const reach = spillovers[0] + spillovers[1];
    const share =
      reach > room && shown.some(t => t.slant) ? Math.max(0, room) / reach : 1;
    const newRange = [
      first + spillovers[0] * share,
      last - spillovers[1] * share,
    ];
    if (axis.schema.range) {
      if (axis.schema.range[0] !== undefined)
        newRange[0] = axis.schema.range[0];
      if (axis.schema.range[axis.schema.range.length - 1] !== undefined)
        newRange[1] = axis.schema.range[axis.schema.range.length - 1];
    }

    if (newRange[0] === first && newRange[1] === last) break;
    const ends = endLabels(textData);
    [first, last] = newRange;
    ({labels} = rescale(newRange));
    textData = measure(offsetEnabled ? 2 : 1);
    // A slanted label's reach is lopsided, so its range narrows again until
    // the label fits; others stop once the same labels end the axis.
    if (endLabels(textData) === ends && !textData.some(t => t.slant)) break;
  }

  return textData;
}

/**
    Whether staggered labels, each row as deep as its labels and the second
    row set out past the first, reach out from the axis no further than
    `room`.
*/
export function staggerFits(
  textData: AxisTextDatum[],
  room: number,
  horizontal: boolean,
): boolean {
  const offset = max(textData, (t: AxisTextDatum) => t.offset || 0) || 0;
  return textData.every(
    (t: AxisTextDatum) =>
      !t.lines.length ||
      Math.ceil(labelDepth(t, horizontal) + (t.offset ? offset : 0)) <= room,
  );
}

/** The values of the first and last labels shown, to tell when they change. */
function endLabels(textData: AxisTextDatum[]): string {
  const shown = textData.filter((t: AxisTextDatum) => !t.truncated);
  const ends = [shown[0], shown[shown.length - 1]];
  return ends
    .map((t?: AxisTextDatum) =>
      t ? `${t.d instanceof Date ? +t.d : t.d}` : "",
    )
    .join(",");
}

/**
    Whether the axis may rotate its labels on its own: one label per category
    naming things rather than numbers or dates, which read in sequence even
    with every other one left out. That's a discrete scale's values, or a
    continuous axis labeled at a given list of values whose formatted text
    names them (a variable-width bar axis, see `Plot/barWidth.ts`).
*/
export function rotatesLabels(
  axis: Axis,
  labels: unknown[],
  tickFormat?: (d: unknown) => string,
): boolean {
  const named = (d: unknown) => !(d instanceof Date) && isNaN(d as number);
  if (isDiscreteScale(axis.schema.scale)) return labels.some(named);
  return (
    Array.isArray(axis.schema.labels) &&
    !!tickFormat &&
    labels.some((d: unknown) => named(tickFormat(d)))
  );
}

/** How many labels don't fit whole, or are hidden to make room for others. */
export function labelMisses(textData: AxisTextDatum[]): number {
  return textData.filter((t: AxisTextDatum) => !t.fits || t.truncated).length;
}
