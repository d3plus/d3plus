/**
    Where the jogs of a layered graph's edges run in the gaps between its
    layers. Every piece of an edge from one layer to the next crosses one
    gap; pieces that leave one node on the same side share a stem and one
    jog (an org chart's fan-out), else pieces that reach one node on the
    same side do (a fan-in). Each such group's jog spans every end it
    joins, and groups whose jogs would overlap across the gap run on
    different tracks, ordered so their stems cross as few other jogs as
    they can.

    Positions are `across` the layers, and `along` the layers' direction.
*/

/** One end of a piece of an edge in a gap. */
export interface GapEnd {
  /** Where the end sits across the layers. */
  across: number;
  /** Its layer's position along the layers' direction. */
  along: number;
  /** The node at the end (a real node's id, or a virtual node's own key). */
  key: string;
  /** How far the node reaches from its center along the layers' direction. */
  reach: number;
}

/** The piece of edge `edge` from its bend `index` to the next, crossing one gap. */
export interface GapPiece {
  edge: number;
  index: number;
  /** The end nearer the start of the layers' direction. */
  lo: GapEnd;
  /** The end farther along it. */
  hi: GapEnd;
}

/** A group of pieces sharing one jog, and the ends its stems run to. */
export interface TrackGroup {
  pieces: GapPiece[];
  /** Where its stems leave toward the `lo` layer. */
  lo: number[];
  /** Where its stems leave toward the `hi` layer. */
  hi: number[];
  /** Its jog's extent across the layers. */
  span: [number, number];
}

/** A jog narrower than this (pixels) is drawn straight. */
export const JOG_MIN = 0.5;

/**
    Groups one gap's pieces by the stems they share: pieces that leave the
    same `lo` node, else pieces that reach the same `hi` node, else each
    piece on its own.
    @param pieces The pieces crossing one gap.
*/
export function trackGroups(pieces: readonly GapPiece[]): TrackGroup[] {
  const count = (side: "lo" | "hi") => {
    const out = new Map<string, number>();
    for (const p of pieces)
      out.set(p[side].key, (out.get(p[side].key) ?? 0) + 1);
    return out;
  };
  const lo = count("lo");
  const hi = count("hi");
  const groups = new Map<string, GapPiece[]>();
  for (const p of pieces) {
    const key =
      lo.get(p.lo.key)! > 1
        ? `lo\u0000${p.lo.key}`
        : hi.get(p.hi.key)! > 1
          ? `hi\u0000${p.hi.key}`
          : `piece\u0000${p.edge}\u0000${p.index}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  return [...groups.values()].map(members => {
    const los = [...new Set(members.map(p => p.lo.across))];
    const his = [...new Set(members.map(p => p.hi.across))];
    const all = [...los, ...his];
    return {
      pieces: members,
      lo: los,
      hi: his,
      span: [Math.min(...all), Math.max(...all)],
    };
  });
}

/** Whether two groups' jogs come within `gap` pixels of each other. */
export function jogsOverlap(
  a: TrackGroup,
  b: TrackGroup,
  gap: number,
): boolean {
  return a.span[0] <= b.span[1] + gap && b.span[0] <= a.span[1] + gap;
}

const inside = (x: number, [x0, x1]: [number, number]) =>
  x > x0 + JOG_MIN && x < x1 - JOG_MIN;
const near = (x: number, list: readonly number[]) =>
  list.some(y => Math.abs(x - y) < JOG_MIN);

/**
    How many crossings putting group `a`'s jog nearer the `lo` layer than
    `b`'s makes: each of `a`'s stems toward `hi` that passes through `b`'s
    jog, and each of `b`'s stems toward `lo` that passes through `a`'s. A
    stem that meets the other group's own stem there joins it instead.
*/
export function trackCost(a: TrackGroup, b: TrackGroup): number {
  let cost = 0;
  for (const x of a.hi) if (inside(x, b.span) && !near(x, b.hi)) cost++;
  for (const x of b.lo) if (inside(x, a.span) && !near(x, a.lo)) cost++;
  return cost;
}

/**
    Each group's track, from 0 nearest the `lo` layer, and how many
    tracks the gap takes. A group whose jog is straight takes none (-1).
    Groups whose jogs overlap (see `jogsOverlap`) take different tracks,
    in the order that crosses fewer stems (see `trackCost`); the rest
    share them.
    @param groups One gap's groups (see `trackGroups`).
    @param gap How close two jogs may come on one track.
*/
export function assignTracks(
  groups: readonly TrackGroup[],
  gap: number,
): {tracks: number[]; count: number} {
  const jogs = groups.flatMap((g, k) =>
    g.span[1] - g.span[0] >= JOG_MIN ? [k] : [],
  );
  const overlaps = (a: number, b: number) =>
    a !== b && jogsOverlap(groups[a], groups[b], gap);
  const score = new Map(
    jogs.map(a => [
      a,
      jogs.reduce(
        (sum, b) =>
          overlaps(a, b)
            ? sum +
              trackCost(groups[a], groups[b]) -
              trackCost(groups[b], groups[a])
            : sum,
        0,
      ),
    ]),
  );
  const center = (k: number) => groups[k].span[0] + groups[k].span[1];
  const order = [...jogs].sort(
    (a, b) => score.get(a)! - score.get(b)! || center(a) - center(b) || a - b,
  );
  const tracks = groups.map(() => -1);
  let count = 0;
  order.forEach((a, k) => {
    let track = 0;
    for (const b of order.slice(0, k))
      if (overlaps(a, b)) track = Math.max(track, tracks[b] + 1);
    tracks[a] = track;
    count = Math.max(count, track + 1);
  });
  return {tracks, count};
}

/**
    Where each of `count` tracks runs along the layers' direction, spread
    evenly between the gap's two layers, clear of the nodes that reach
    into it, or, with a `pitch`, that far apart about the middle of that
    room while they fit in it. A gap with no room left between its nodes
    spreads them over the whole gap.
    @param lo The position of the gap's `lo` layer.
    @param hi The position of its `hi` layer, past `lo`.
    @param count How many tracks the gap takes.
    @param reach How far the nodes reach into the gap from each layer.
    @param pitch How far apart to pack the tracks.
*/
export function trackPositions(
  lo: number,
  hi: number,
  count: number,
  reach: {lo: number; hi: number} = {lo: 0, hi: 0},
  pitch?: number,
): number[] {
  let start = lo + reach.lo;
  let end = hi - reach.hi;
  if (end <= start) {
    start = lo;
    end = hi;
  }
  if (pitch && pitch * (count + 1) <= end - start) {
    const middle = (start + end) / 2;
    return Array.from(
      {length: count},
      (_, t) => middle + (t - (count - 1) / 2) * pitch,
    );
  }
  return Array.from(
    {length: count},
    (_, t) => start + ((end - start) * (t + 1)) / (count + 1),
  );
}
