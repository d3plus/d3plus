/**
    Inline tick labels (`tickLabelPosition: "inside"`) and tick units
    (`tickUnit`): a vertical axis can draw its
    labels inside the plot, each just above its grid line and aligned with
    the axis line, claiming no room at the chart's edge; and any axis can
    wrap its labels in a unit, on every label or on the top one only.
*/
import type Axis from "./Axis.js";

/** The space between an inline label and the grid line under it, in pixels. */
export const INSIDE_LABEL_GAP = 2;

/**
    Whether an axis draws its tick labels inside the plot: a vertical axis
    with `tickLabelPosition: "inside"`. A horizontal axis draws them at its
    ticks.
    @param axis The axis.
*/
export function insideLabels(axis: Pick<Axis, "schema">): boolean {
  const {orient, tickLabelPosition} = axis.schema;
  return (
    tickLabelPosition === "inside" && (orient === "left" || orient === "right")
  );
}

/**
    An inline label's box, relative to its tick: past the axis line into
    the plot, its bottom `INSIDE_LABEL_GAP` above the grid line, and as wide
    as the label (or the room it was measured in).
    @param orient The axis's orient (`"left"` or `"right"`).
    @param width The label's width, its padding included.
    @param height The label's height.
    @param p The axis's padding.
*/
export function insideLabelBox(
  orient: string,
  width: number,
  height: number,
  p: number,
): {x: number; y: number; width: number; height: number} {
  return {
    x: orient === "right" ? -width - p : p,
    y: -height - INSIDE_LABEL_GAP,
    width,
    height,
  };
}

/** An axis's `tickUnit`: its prefix and suffix, and whether only the top label writes them. */
export interface TickUnit {
  prefix: string;
  suffix: string;
  top: boolean;
}

/**
    Reads an axis's `tickUnit` config (`{prefix, suffix, position}`), any
    missing or non-text part empty.
    @param value The axis's `tickUnit`.
*/
export function tickUnitOf(value: unknown): TickUnit {
  const unit = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    prefix: text(unit.prefix),
    suffix: text(unit.suffix),
    top: unit.position === "top",
  };
}

/**
    Of the values an axis labels, the one at its far end, where a
    `tickUnit` at `position: "top"` writes the unit: the topmost on a vertical axis, the
    rightmost on a horizontal one.
    @param labels The labeled values.
    @param position Maps a value to its pixel position along the axis.
    @param horizontal Whether the axis runs horizontally.
*/
export function topLabel(
  labels: unknown[],
  position: (d: unknown) => number,
  horizontal: boolean,
): unknown {
  let best: unknown,
    at = NaN;
  for (const d of labels) {
    const p = position(d);
    if (!Number.isFinite(p)) continue;
    if (Number.isNaN(at) || (horizontal ? p > at : p < at)) [best, at] = [d, p];
  }
  return best;
}

/**
    Wraps a tick formatter in the axis's `tickUnit`: its prefix before each
    label and its suffix after it, on every label, or at `position: "top"`
    on the axis's top label only (`axis._unitLabel`, the top of the labels
    drawn, else of `getLabels()`).
    @param axis The axis.
    @param format The tick formatter.
    @param getLabels The values the axis labels.
*/
export function withTickUnit(
  axis: Axis,
  format: (d: unknown) => string,
  getLabels: () => unknown[],
): (d: unknown) => string {
  const {prefix, suffix, top: topOnly} = tickUnitOf(axis.schema.tickUnit);
  if (!prefix && !suffix) return format;
  const wrap = (d: unknown) => {
    const text = format(d);
    return text === "" ? text : `${prefix}${text}${suffix}`;
  };
  if (!topOnly) return wrap;
  return (d: unknown) => {
    const top =
      axis._unitLabel !== undefined
        ? axis._unitLabel
        : topLabel(
            getLabels(),
            v => axis._getPosition(v),
            axis._position.horizontal,
          );
    const same =
      top === d ||
      (top instanceof Date && !Number.isNaN(+top) && +top === Number(d));
    return top !== undefined && same ? wrap(d) : format(d);
  };
}
