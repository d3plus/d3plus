/**
    How a stacked area crosses a step it has no value at, between its first
    and last values (see `connectGaps`). The stack takes the value its band
    would have there, read straight across from the values either side, so
    the bands above it keep their shape. The band then draws across the gap
    (`true`, the default), leaves it open (`false`, `"dashed"`, or a gap
    wider than `maxSpan`), or pinches to 0 there (`"zero"`, which also
    stacks 0). Before a band's first value and after its last it stacks 0.
*/
import {resolveConnectGaps} from "./connectGaps.js";

/** A formatted Plot data row. */
type Row = Record<string, unknown>;

/** What a stacked area holds at a step it has no value at. */
export interface StackGap {
  /** The value it stacks there. */
  value: number;
  /** Whether its band leaves the step open. */
  open: boolean;
}

/** Where a step lies along the discrete axis, for reading values across it. */
function stepPosition(value: unknown, index: number): number {
  return value instanceof Date
    ? +value
    : typeof value === "number"
      ? value
      : index;
}

/**
    The gaps of each stacked area: keyed by series and then by step (an
    index into `groups`), what it stacks at each step inside its run that it
    has no row at.
    @param setting The chart's `connectGaps`.
    @param groups The stacked rows of each step, in order along the axis.
    @param discrete The discrete axis's key.
    @param opp The value axis's key.
*/
export function stackGaps(
  setting: unknown,
  groups: Row[][],
  discrete: string,
  opp: string,
): Map<string, Map<number, StackGap>> {
  const out = new Map<string, Map<number, StackGap>>();
  const gaps = resolveConnectGaps(setting);
  const positions = groups.map((g, i) => stepPosition(g[0]?.[discrete], i));
  // A category axis measures a gap in steps (see `gapSpan`).
  const category = !groups.some(
    g =>
      g[0]?.[discrete] instanceof Date || typeof g[0]?.[discrete] === "number",
  );
  const series = new Map<string, Map<number, number>>();
  groups.forEach((group, i) =>
    group.forEach(row => {
      if (row.shape !== "Area") return;
      const id = `${row.id}`;
      if (!series.has(id)) series.set(id, new Map());
      series.get(id)!.set(i, Number(row[opp]) || 0);
    }),
  );
  series.forEach((values, id) => {
    const steps = [...values.keys()].sort((a, b) => a - b);
    const own = new Map<number, StackGap>();
    steps.slice(1).forEach((next, k) => {
      const prev = steps[k];
      if (next - prev < 2) return;
      const span = category ? next - prev : positions[next] - positions[prev];
      const open =
        !!gaps &&
        !gaps.zero &&
        !(gaps.maxSpan !== undefined && !gaps.bridge && span <= gaps.maxSpan);
      const a = values.get(prev)!,
        b = values.get(next)!;
      for (let i = prev + 1; i < next; i++) {
        const t =
          (positions[i] - positions[prev]) /
          (positions[next] - positions[prev]);
        const value = gaps?.zero
          ? 0
          : a + (b - a) * (Number.isFinite(t) ? t : 0);
        own.set(i, {value, open});
      }
    });
    if (own.size) out.set(id, own);
  });
  return out;
}
