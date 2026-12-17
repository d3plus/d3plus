/**
    One arrowhead for each stem routed links share (see `routeLayeredEdges`):
    links that reach a node by the same stem take heads of one size, and
    the head is drawn once, lit while any of those links is.
*/

import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import {
  arrowEnds,
  arrowSizeFor,
  scaledArrowSize,
  scaledStrokeWidth,
} from "../features/edgeArrows.js";
import type {ArrowValue} from "../features/edgeArrows.js";
import type {VizInstance} from "../viz/vizTypes.js";

/** A link as the stems read it. */
export interface StemLink {
  datum: DataPoint;
  index: number;
  stems?: {source: string; target: string};
  /** Its stroke width at rest. */
  strokeWidth?: number;
}

/**
    The stems more than one link's arrowhead sits on, and those links (by
    their place in `links`): a link's target head sits on its target stem,
    its source head on its source stem.
    @param viz The chart.
    @param links The links.
*/
export function sharedStems(
  viz: VizInstance,
  links: readonly StemLink[],
): Map<string, number[]> {
  const stems = new Map<string, number[]>();
  links.forEach((l, k) => {
    if (!l.stems) return;
    const ends = arrowEnds(viz.schema.arrows as ArrowValue, l.datum, l.index);
    for (const end of ["target", "source"] as const) {
      if (!ends[end]) continue;
      const key = l.stems[end];
      if (!stems.has(key)) stems.set(key, []);
      const members = stems.get(key)!;
      if (!members.includes(k)) members.push(k);
    }
  });
  for (const [key, members] of stems) if (members.length < 2) stems.delete(key);
  return stems;
}

/**
    The arrowhead size each link sharing a stem takes at `scale` times its
    stroke (see `scaledStrokeWidth`): the largest of the links whose heads
    share stems with it, directly or through others. Undefined for a link
    whose heads share no stem.
    @param viz The chart.
    @param links The links.
    @param stems The shared stems (see `sharedStems`).
*/
export function stemArrowSizes(
  viz: VizInstance,
  links: readonly StemLink[],
  stems: ReadonlyMap<string, number[]>,
): ((scale: number) => number)[] {
  const root = links.map((_, k) => k);
  const find = (k: number): number => {
    while (root[k] !== k) k = root[k] = root[root[k]];
    return k;
  };
  for (const members of stems.values())
    for (const k of members.slice(1)) root[find(k)] = find(members[0]);
  const groups = new Map<number, number[]>();
  const shared = new Set([...stems.values()].flat());
  links.forEach((_, k) => {
    if (!shared.has(k)) return;
    const r = find(k);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(k);
  });
  const out: ((scale: number) => number)[] = [];
  for (const members of groups.values()) {
    const size = (scale: number) =>
      Math.max(
        ...members.map(k =>
          arrowSizeFor(
            scaledArrowSize(viz.schema.arrowSize, scale),
            links[k].datum,
            links[k].index,
            scaledStrokeWidth(links[k].strokeWidth, scale) ?? 1,
          ),
        ),
      );
    for (const k of members) out[k] = size;
  }
  return out;
}

/** Which end of its link an arrowhead marks, by its key's suffix. */
const arrowEnd = (node: SceneNode): "source" | "target" | undefined =>
  /-t$/.test(`${node.key}`)
    ? "target"
    : /-s$/.test(`${node.key}`)
      ? "source"
      : undefined;

/**
    Sorts each link's arrowheads into those it draws itself and those on
    shared stems, then returns the shared stems' heads: one per stem, the
    first link's, lit while any link on the stem is (through its
    `interactionPoints`, at the node the stem reaches).
    @param links The links.
    @param stems The shared stems (see `sharedStems`).
    @param arrows Each link's arrowheads; the shared ones are taken out.
    @param at Where each link's stem node sits, by end.
*/
export function mergeStemArrows(
  links: readonly StemLink[],
  stems: ReadonlyMap<string, number[]>,
  arrows: SceneNode[][],
  at: (k: number, end: "source" | "target") => [number, number],
): SceneNode[] {
  const heads = new Map<string, SceneNode>();
  const points = new Map<string, NonNullable<SceneNode["interactionPoints"]>>();
  arrows.forEach((list, k) => {
    const stemsOf = links[k].stems;
    if (!stemsOf) return;
    arrows[k] = list.filter(node => {
      const end = arrowEnd(node);
      const key = end && stemsOf[end];
      if (!key || !stems.has(key)) return true;
      if (!heads.has(key)) {
        const rest = {...node} as SceneNode & {datum?: unknown};
        delete rest.datum;
        heads.set(key, {
          ...rest,
          key: `network-arrow-stem-${key.split("\u0000").join("-")}`,
        } as SceneNode);
        points.set(key, []);
      }
      const [x, y] = at(k, end);
      points
        .get(key)!
        .push({x, y, datum: links[k].datum, index: links[k].index});
      return false;
    });
  });
  return [...heads].map(
    ([key, node]) =>
      ({...node, interactionPoints: points.get(key)}) as SceneNode,
  );
}
