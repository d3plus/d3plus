import {min, range as d3Range} from "d3-array";
import * as scales from "d3-scale";

import {elem} from "@d3plus/dom";
import type {D3Selection} from "@d3plus/dom";
import type {DataPoint} from "@d3plus/data";

import * as shapes from "../../shapes/index.js";
import type Shape from "../../shapes/Shape.js";
import type {BaseShapeConfig} from "../../shapes/shapeConfig.js";
import type {AxisTextDatum} from "./axisLayoutLabels.js";
import {addDomainEnds, crowdsEndLabel} from "./axisEndLabels.js";
import {configPrep} from "../../utils/index.js";
import {wholeWordSplit} from "../../utils/wholeWords.js";
import type {D3Scale} from "../../utils/index.js";
import type {ConfigPrepHost} from "../../utils/configPrep.js";

import type Axis from "./Axis.js";
import {
  insideLabelBox,
  insideLabels,
  tickUnitOf,
  topLabel,
} from "./axisInside.js";
import {brokenScaleTicks, isBrokenScale} from "./axisBreak.js";
import {ceilPow, fixFloat, floorPow, isNegative} from "./axisRounding.js";
import {powTicks} from "./powTicks.js";
import {hasTimeNear, timeDataInDomain, timeDataSpacing} from "./timeValues.js";
import {minorTickCount} from "./axisMinorTicks.js";
import {slantedLabelBox} from "./axisLabelAngle.js";
import {labelLineHeight} from "./axisLabelLineHeight.js";
import {tickLookups} from "./axisTickLookups.js";
import {configureTitle} from "./axisTitle.js";
import {outerRoom} from "./axisLevels.js";
import {axisLabelEllipsis} from "./axisDefaults.js";
import type {AxisOrient} from "./axisLabelAngle.js";

const maxTimezoneOffset = 1000 * 60 * 60 * 26;

/**
 * Calculates ticks from a given scale (negative and/or positive)
 * @param {scale} scale A d3-scale object
 * @param {Array} scaleData The time axis's data inside the scale's domain.
 * @private
 */
function calculateStep(
  this: Axis,
  scale: D3Scale,
  minorTicks: boolean,
  scaleData: Date[],
): number {
  const stepScale = scales.scaleLinear().domain([200, 1200]).range([8, 28]);
  const scaleRange = scale.range();
  const size = Math.abs(scaleRange[1] - scaleRange[0]);
  let step = Math.floor(stepScale(size));

  if (this.schema.scale === "time") {
    if (scaleData.length) {
      const {span, step: distance} = timeDataSpacing(scaleData);
      const newStep = Math.round(span / distance);
      step = min([step * (minorTicks ? 2 : 0.5), newStep])!;
    } else {
      step = minorTicks ? step * 2 : step / 2;
    }
  }

  return Math.floor(step);
}

/**
 * Calculates ticks from a given scale (negative and/or positive)
 * @param {scale} scale A d3-scale object
 * @private
 */
export function calculateTicks(
  this: Axis,
  scale: D3Scale,
  minorTicks: boolean = false,
): unknown[] {
  // A broken scale ticks each segment like an axis; a label pass drops a crowded break edge's label.
  if (isBrokenScale(scale))
    return brokenScaleTicks(
      scale,
      s => calculateTicks.call(this, s, minorTicks),
      minorTicks
        ? undefined
        : (v, regular, s) => !crowdsEndLabel(v, regular, d => s(d)),
    );
  let ticks: unknown[];

  const scaleClone = scale.copy();
  // A time axis ticks the data it shows: the dates inside its domain, so a
  // domain narrower than the data (a zoomed view) re-ticks for that window.
  const scaleData =
    this.schema.scale === "time"
      ? timeDataInDomain(this._scaleData as Date[], scale)
      : [];
  if (scaleData.length) {
    const newDomain = timeDataSpacing(scaleData).extent as unknown as number[];
    const range = newDomain.map(d => scale(d));
    scaleClone.domain(newDomain).range(range);
  }

  const domain = scaleClone.domain() as number[];
  const inverted = domain[1] < domain[0];
  const step = calculateStep.call(this, scaleClone, minorTicks, scaleData);

  if (!minorTicks && this.schema.scale === "log") {
    const roundDomain = domain.map((d: number) =>
      Math.log10(d) % 1 === 0 ? d : (inverted ? ceilPow : floorPow)(d),
    );
    const invertedRound = roundDomain[1] < roundDomain[0];
    const powers = roundDomain.map(
      (d: number) =>
        (isNegative(d) ? -1 : 1) *
        ([-1, 1].includes(d) || Math.abs(d) < 1 ? 1 : Math.log10(Math.abs(d))),
    );
    const powMod = Math.ceil(
      (Math.abs(powers[1] - powers[0]) + 1) / (step * 0.65),
    );

    ticks =
      (powMod <= 1 && powers[0] === powers[1]) || invertedRound !== inverted
        ? scaleClone.ticks!(step).filter(
            (d: number) => +`${d}`.replace("0.", "") % 2 === 0,
          )
        : d3Range(powers[0], powers[1], powers[1] < powers[0] ? -1 : 1)
            .concat([powers[1]])
            .filter((d: number) => Math.abs(d) % powMod === 0)
            .map(
              (d: number) =>
                +`${
                  (isNegative(d) ? -1 : 1) *
                  (d
                    ? Math.pow(10, Math.abs(d))
                    : Math.sign(1 / d) > 0
                      ? 1
                      : -1)
                }`.replace(/9+/g, "1"),
            );
  } else if (scaleClone.exponent && scaleClone.exponent() !== 1) {
    // Labels take every other step, as the linear filter below does.
    ticks = powTicks(
      domain,
      scaleClone.exponent(),
      Math.max(1, step / 2),
      minorTicks,
    );
  } else {
    ticks = scaleClone.ticks!(step);
    if (
      !minorTicks &&
      !["log", "time"].includes(this.schema.scale) &&
      ticks.length > 1
    ) {
      const majorDiff = Math.abs(
        fixFloat((ticks[1] as number) - (ticks[0] as number)) * 2,
      );
      ticks = ticks.filter((d: unknown) => {
        const mod = Math.abs(d as number) % majorDiff;
        const modFloat = fixFloat(mod);
        if (modFloat !== mod) {
          return !modFloat || modFloat === majorDiff;
        }
        return mod === 0;
      });
    }
  }

  // for time scale, if data array has been provided, filter out ticks that are not in the array
  if (this.schema.scale === "time" && this._scaleData.length) {
    const data = this._scaleData;
    ticks = ticks.filter((t: unknown) =>
      hasTimeNear(data, +(t as number), maxTimezoneOffset),
    );
  }

  return addDomainEnds(this, ticks, domain, scaleClone, !minorTicks);
}

/** Laid-out artifacts produced by `measureAxis` that the paint phase consumes. */
export interface AxisMeasure {
  ticks: unknown[];
  labels: unknown[];
  range: number[];
  textData: AxisTextDatum[];
  tickFormat: (d: unknown) => string;
  hBuff: number;
  labelHeight: number;
}

/** A slanted label's box, relative to its tick (see `slantedLabelBox`). */
function slantedBounds(
  axis: Axis,
  data: AxisTextDatum,
  gap: number,
): Record<string, number> {
  const {x, y, width, height} = slantedLabelBox(
    axis.schema.orient as AxisOrient,
    data.angle!,
    data.width,
    data.height - data.fP,
    data.height,
    gap,
  );
  return {x, y, width, height};
}

/**
    An upright (±90 degree) label's box, relative to its tick: centered on
    it, reaching out from the axis by the label's length.
*/
function uprightBounds(
  axis: Axis,
  data: AxisTextDatum,
  size: number,
): Record<string, number> {
  const {fP, fS, lineHeight, lines, width} = data;
  const text = lineHeight * lines.length;
  return {
    x: -width / 2 + ((data.angle ?? -90) > 0 ? -1 : 1) * (fS / 4),
    y:
      axis.schema.orient === "bottom"
        ? size + (width - text) / 2 + fP
        : size - (width + text) / 2 - 2 * fP,
    width,
    height: data.height,
  };
}

/**
    A label's box moved along the axis from its tick to where the label
    centers in its period (see `tickLabelPosition`); unchanged when the
    axis draws its labels at their ticks.
*/
function periodShift(
  axis: Axis,
  d: unknown,
  tick: number,
  bounds: Record<string, number>,
): Record<string, number> {
  const center = axis._periodPositions?.get(Number(d));
  if (center === undefined || center === tick) return bounds;
  const key = axis._position.horizontal ? "x" : "y";
  return {...bounds, [key]: bounds[key] + center - tick};
}

/**
    The tick Shape's records for an axis's minor ticks (see `minorTicks`):
    unlabeled, `minor`, and half as long as the axis's shortest tick (a
    labeled one on a log axis, an unlabeled one between labels on a linear
    axis), so the three read apart.
*/
function minorTickData(
  axis: Axis,
  hBuff: number,
  ticks: Record<string, unknown>[],
): Record<string, unknown>[] {
  if (!minorTickCount(axis)) return [];
  const {height, x, y, opposite} = axis._position;
  const flip = ["top", "left"].includes(axis.schema.orient);
  const offset = axis._margin[opposite];
  const bounds = axis._outerBounds;
  const yPos = flip ? bounds[y] + bounds[height] - offset : bounds[y] + offset;
  const lengths = ticks
    .filter(d => d.tick)
    .map(d => Math.abs(d.size as number))
    .filter(l => l > 0);
  const shortest = lengths.length ? Math.min(...lengths) : hBuff;
  const size = Math.ceil(shortest / 2) * (flip ? -1 : 1);
  return axis._minorTickValues.map(d => ({
    id: d,
    labelBounds: {x: 0, y: 0, width: 0, height: 0},
    minor: true,
    size,
    text: false,
    tick: true,
    [x]: axis._getPosition(d),
    [y]: yPos,
  }));
}

/**
    A tick label's box, relative to its tick: inside the plot for inline
    labels (see `insideLabelBox`), slanted or upright for turned labels,
    else beside the axis line, in the room it was measured in.
*/
function labelBox(
  axis: Axis,
  data: AxisTextDatum | undefined,
  ctx: {size: number; hBuff: number; labelHeight: number; rotated: boolean},
): Record<string, number> {
  const {size, hBuff, labelHeight, rotated} = ctx;
  const {horizontal} = axis._position;
  const p = axis.schema.padding;
  const margin: Record<string, number> = axis._margin;
  const bounds = axis._outerBounds;
  const space = data ? data.space : 0;
  const fP = data ? data.fP : 0;
  if (insideLabels(axis))
    return insideLabelBox(
      axis.schema.orient,
      Math.max(Math.ceil(data?.width ?? 0), data?.room ?? 0) + p,
      data?.height ?? labelHeight,
      p,
    );
  if (data?.slant)
    return slantedBounds(axis, data, Math.abs(size) + (horizontal ? fP : p));
  if (rotated && data) return uprightBounds(axis, data, size);
  // A vertical axis's flat label is painted in the box it was measured
  // in (see `fitLabelRoom`).
  const fitWidth = horizontal
    ? space
    : (data?.room ??
      bounds.width -
        margin[axis._position.opposite] -
        hBuff -
        margin[axis.schema.orient] -
        (axis._levelLayout?.room ?? 0) -
        outerRoom(axis, hBuff) +
        p);
  // A `fixedSize` label space can be narrower than a label: widen that
  // label's box (outward, away from the axis line) instead of dropping it.
  const labelWidth =
    !horizontal && data && typeof axis.schema.fixedSize === "number"
      ? Math.max(fitWidth, Math.ceil(data.width) + p)
      : fitWidth;

  return {
    x: horizontal
      ? -space / 2
      : axis.schema.orient === "left"
        ? -labelWidth - p + size
        : size + p,
    y: horizontal
      ? axis.schema.orient === "bottom"
        ? size + fP
        : size - labelHeight - fP
      : -space / 2,
    width: horizontal ? space : labelWidth,
    height: horizontal ? labelHeight : space,
  };
}

/**
    The labels drawn away from any tick: each label with text whose value
    isn't a tick, except a hidden (`truncated`) one at a tick the layout
    left out (crowded, or thinned by `thinAxisTicks`), which draws no mark
    of its own either.
*/
function labelOnlyValues(
  axis: Axis,
  labels: unknown[],
  textData: AxisTextDatum[],
  isTick: (d: unknown) => boolean,
): unknown[] {
  const available = new Set(axis._availableTicks);
  return labels.filter(
    (d: unknown, i: number) =>
      textData[i].lines.length &&
      !isTick(d) &&
      !(textData[i].truncated && available.has(d)),
  );
}

/**
    Builds the per-tick config array consumed by the tick Shape. Extracted from
    `Axis.render` so the render method stays under the per-function line budget;
    behavior is identical.
    @private
*/
export function buildTickData(
  axis: Axis,
  measure: AxisMeasure,
): Record<string, unknown>[] {
  const {ticks, labels, textData, tickFormat, hBuff, labelHeight} = measure;
  const {height, x, y, horizontal, opposite} = axis._position;
  const flip = ["top", "left"].includes(axis.schema.orient);
  const margin: Record<string, number> = axis._margin;
  const bounds = axis._outerBounds;

  const lookup = tickLookups(ticks, labels, textData, axis._scaleData);

  const labelOnly = labelOnlyValues(axis, labels, textData, lookup.isTick);

  const rotated = textData.some((d: AxisTextDatum) => d.rotate);
  // A `tickUnit` at `position: "top"` writes the unit on the top label drawn.
  axis._unitLabel = tickUnitOf(axis.schema.tickUnit).top
    ? topLabel(
        labels.filter((d: unknown) => {
          const t = lookup.text(d);
          return !!t && t.lines.length > 0 && !t.truncated;
        }),
        v => axis._getPosition(v),
        horizontal,
      )
    : undefined;

  let tickData: Record<string, unknown>[] = ticks
    .concat(labelOnly)
    .map((d: unknown) => {
      const data = lookup.text(d);

      const xPos = axis._getPosition(d);

      const labelOffset =
        data && axis.schema.labelOffset ? (data.offset ?? 0) : 0;

      const offset = margin[opposite],
        size = (hBuff + labelOffset) * (flip ? -1 : 1),
        yPos = flip ? bounds[y] + bounds[height] - offset : bounds[y] + offset;

      const box = labelBox(axis, data, {size, hBuff, labelHeight, rotated});

      const tickConfig: Record<string, unknown> = {
        id: d,
        labelBounds: periodShift(axis, d, xPos, box),
        rotate: data ? data.rotate : false,
        angle: data ? data.angle : 0,
        cut: !!data?.cut,
        lineHeight: data?.lineHeight,
        size:
          lookup.isLabel(d) ||
          (axis.schema.scale === "log" &&
            Math.log10(Math.abs(d as number)) % 1 === 0)
            ? size
            : lookup.isTick(d)
              ? Math.ceil(size / 2)
              : axis.schema.scale === "time"
                ? hasTimeNear(axis._scaleData, +(d as number), 0)
                : lookup.scaleValue(d)
                  ? Math.ceil(size / 4)
                  : 0,
        text: !data?.truncated && lookup.isLabel(d) ? tickFormat(d) : false,
        tick: lookup.isTick(d),
        [x]:
          xPos +
          (axis.schema.scale === "band" ? axis._d3Scale!.bandwidth!() / 2 : 0),
        [y]: yPos,
      };

      return tickConfig;
    });

  tickData = tickData.concat(minorTickData(axis, hBuff, tickData));

  if (axis.schema.shape === "Line") {
    // A crossing axis (see `crossAt`) draws its ticks across its line.
    const across = axis.schema.crossAt !== undefined;
    tickData = tickData.concat(
      tickData.map((d: Record<string, unknown>) => {
        const dupe = Object.assign({}, d);
        dupe[y] = (dupe[y] as number) + (d.size as number);
        return dupe;
      }),
      across
        ? tickData.map((d: Record<string, unknown>) => ({
            ...d,
            [y]: (d[y] as number) - (d.size as number),
          }))
        : [],
    );
  }

  return tickData;
}

/**
    Instantiates and renders the compute-mode tick Shape from `tickData`.
    Extracted from `Axis.render`; behavior is identical.
    @private
*/
export function configureTickShape(
  axis: Axis,
  tickData: Record<string, unknown>[],
): void {
  axis._tickShape = new (shapes as unknown as Record<string, new () => Shape>)[
    axis.schema.shape
  ]()
    // v4: tick shape is always compute-only — the Axis composes ticks into
    // its own toScene; the inner shape never auto-renders its own <svg>.
    // `.select(null)` is the formal no-mount signal that pairs with
    // compute mode; without it, a future Shape.render reorder that
    // moves the body-div fallback above the compute-mode early-return
    // would silently leak one <div> per tick render.
    .renderMode("compute")
    .select(null)
    .data(tickData)
    .duration(axis.schema.duration)
    .labelConfig({
      ellipsis: axisLabelEllipsis,
      // A label measured cut short mid-word (see `cutLabel`) is drawn so.
      truncateWord: (d: DataPoint) =>
        !!((d.cut !== undefined ? d : d.data) as DataPoint | undefined)?.cut,
      // Slanted labels wrap between words, as they were measured.
      ...(axis._labelRotation && axis._labelSlant
        ? {split: wholeWordSplit}
        : {}),
      // The label TextBox invokes this with the laid-out label record, whose
      // tick datum (carrying `rotate`) sits on `.data`; fall back to the raw
      // datum for any path that passes it directly.
      rotate: (d: DataPoint) => {
        const datum = (d.rotate !== undefined ? d : d.data) as
          DataPoint | undefined;
        return datum?.rotate ? Number(datum.angle ?? -90) : 0;
      },
    });
  // v4 scene-only: tick shape stays compute-mode; toScene() composes ticks.
  // No `g.ticks` DOM wrapper needed in the detached compute.
  axis
    ._tickShape!.config(
      configPrep.bind(axis as unknown as ConfigPrepHost)(
        axis.schema.shapeConfig,
      ) as Partial<BaseShapeConfig>,
    )
    .labelConfig({
      // Each label is painted with the line height it was measured with.
      lineHeight: (d: DataPoint, i: number) => {
        const datum = (d.lineHeight !== undefined ? d : d.data) as
          DataPoint | undefined;
        return typeof datum?.lineHeight === "number"
          ? datum.lineHeight
          : labelLineHeight(axis.schema.shapeConfig, datum?.id, i);
      },
      padding: 0,
    })
    .render();
}

/**
    Renders the axis title TextBox in compute mode. Extracted from
    `Axis.render`; behavior is identical.
    @private
*/
export function renderAxisTitle(
  axis: Axis,
  measure: AxisMeasure,
  group: D3Selection | null,
): void {
  const {range} = measure;
  const {horizontal} = axis._position;
  const margin: Record<string, number> = axis._margin;
  const bounds = axis._outerBounds;

  // Title TextBox runs in compute mode regardless. When there's no
  // parent group (standaloneCompute path above), skip the title's
  // DOM mount — its scene comes via toScene() anyway.
  axis._titleClass
    .renderMode("compute")
    .duration(axis.schema.duration)
    .select(
      !group
        ? (null as unknown as HTMLElement)
        : elem("g.d3plus-Axis-title", {parent: group}).node(),
    )
    .x(
      horizontal
        ? range[0]
        : axis.schema.orient === "left"
          ? bounds.x +
            margin.left / 2 -
            (range[range.length - 1] - range[0]) / 2
          : bounds.x +
            bounds.width -
            margin.right / 2 -
            (range[range.length - 1] - range[0]) / 2,
    )
    .y(
      horizontal
        ? axis.schema.orient === "bottom"
          ? bounds.y + bounds.height - margin.bottom
          : bounds.y
        : range[0] +
            (range[range.length - 1] - range[0]) / 2 -
            margin[axis.schema.orient] / 2,
    );
  // Wrapped as it was measured (see `titleRoom`), in the room it claimed.
  configureTitle(
    axis._titleClass,
    axis,
    range,
    margin[axis.schema.orient],
  ).render();
}
