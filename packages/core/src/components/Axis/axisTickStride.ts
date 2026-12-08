/**
    Thins an axis's unlabeled ticks when they crowd together (one tick per
    day across a few hundred pixels): every labeled tick stays, and the
    ticks between labels keep an even stride, the smallest step that
    divides the labels' own step and leaves the ticks `MIN_TICK_GAP` apart.

    @module
*/
import type Axis from "./Axis.js";
import type {AxisTextDatum} from "./axisLayoutLabels.js";

/** The fewest pixels between two neighboring ticks an axis draws. */
export const MIN_TICK_GAP = 5;

/** The middle value of `values` (the mean of the middle two for an even count). */
function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The most frequent value in `values`, the larger on a tie; 0 when empty. */
function mode(values: number[]): number {
  const counts = new Map<number, number>();
  let best = 0,
    bestCount = 0;
  for (const v of values) {
    const c = (counts.get(v) ?? 0) + 1;
    counts.set(v, c);
    if (c > bestCount || (c === bestCount && v > best)) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

/**
    How many ticks apart the kept ticks sit: the smallest divisor of the
    labels' usual step (`labelStep`, in ticks) at least `need`, so the kept
    ticks keep landing on the labels, else the label step itself. With no
    label step to follow, `need`.
*/
export function tickStrideStep(labelStep: number, need: number): number {
  if (labelStep < 1) return need;
  for (let d = 1; d <= labelStep; d++)
    if (labelStep % d === 0 && d >= need) return d;
  return labelStep;
}

/**
    Which ticks an axis keeps, given each tick's position along the axis
    (sorted) and whether it carries a shown label. When the ticks sit
    closer than `minGap` pixels (by their median gap), every labeled tick
    stays and the others are kept every few ticks, counted from the label
    before them, leaving out any that would land nearer the next label
    than the stride.
*/
export function tickStride(
  positions: number[],
  labeled: boolean[],
  minGap = MIN_TICK_GAP,
): boolean[] {
  const keep = positions.map(() => true);
  if (positions.length < 3) return keep;
  const gaps: number[] = [];
  for (let i = 1; i < positions.length; i++) {
    const gap = Math.abs(positions[i] - positions[i - 1]);
    if (gap > 0 && Number.isFinite(gap)) gaps.push(gap);
  }
  if (!gaps.length) return keep;
  const gap = median(gaps);
  if (gap >= minGap) return keep;

  const marks: number[] = [];
  labeled.forEach((on, i) => on && marks.push(i));
  const steps = marks.slice(1).map((m, i) => m - marks[i]);
  const k = tickStrideStep(mode(steps), Math.ceil(minGap / gap));
  if (k <= 1) return keep;

  let prev: number | undefined;
  let next = 0;
  return positions.map((_, i) => {
    if (labeled[i]) {
      prev = i;
      return true;
    }
    while (next < marks.length && marks[next] <= i) next++;
    const after = next < marks.length ? marks[next] : undefined;
    const anchor = prev ?? after ?? 0;
    const onStride = (((i - anchor) % k) + k) % k === 0;
    return onStride && (after === undefined || after - i >= k);
  });
}

/** A tick or label value as a key that matches across the two lists. */
const valueKey = (d: unknown): unknown => (d instanceof Date ? +d : d);

/**
    The ticks an axis draws once its labels are laid out (`textData`, one
    per value in `labels`): crowded ticks thinned by `tickStride`, keeping
    every tick under a shown label (one with text that the layout didn't
    hide as `truncated`).
*/
export function strideTicks(
  ticks: unknown[],
  labels: unknown[],
  textData: AxisTextDatum[],
  position: (d: unknown) => number,
): unknown[] {
  const shown = new Set(
    labels
      .filter((_, i) => textData[i]?.lines?.length && !textData[i].truncated)
      .map((d: unknown) => valueKey(d)),
  );
  const keep = tickStride(
    ticks.map(position),
    ticks.map(d => shown.has(valueKey(d))),
  );
  return ticks.filter((_, i) => keep[i]);
}

/**
    The ticks `axis` draws once its labels are laid out, thinned by
    `strideTicks`; its visible ticks (`axis._visibleTicks`) follow.
*/
export function thinAxisTicks(
  axis: Axis,
  ticks: unknown[],
  labels: unknown[],
  textData: AxisTextDatum[],
): unknown[] {
  const kept = strideTicks(ticks, labels, textData, d => axis._getPosition(d));
  if (kept.length < ticks.length) {
    const drawn = new Set(kept);
    axis._visibleTicks = axis._visibleTicks.filter(t => drawn.has(t));
  }
  return kept;
}
