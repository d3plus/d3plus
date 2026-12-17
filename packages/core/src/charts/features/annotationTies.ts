/**
    Which marks each laid-out annotation is about, so it fades with them
    (see `SceneNode.fadeWith` and `applyInteractionOpacity`): a callout row
    naming its mark by `id` follows its anchor mark, and one picked by
    `filter` the mark it was picked for;
    an enclosure follows every mark it takes in, so it fades only once they
    all fade. A callout placed by x/y values or `"plot"` fractions is about
    no mark and stays lit.
*/
import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import type {VizInstance} from "../viz/vizTypes.js";
import type {DeferredAnnotation} from "./annotationDeferred.js";
import {ENCLOSE, encloseMatcher} from "./encloseAnnotation.js";
import {
  idAnchored,
  markAnchor,
  markAnchorIndex,
  pickedMark,
  xRank,
  type MarkAnchor,
} from "./markAnchors.js";

/** The nodes of one callout row or enclosure, by their key prefix, and the rows of the marks they are about. */
export interface AnnotationTie {
  prefix: string;
  rows: {row: DataPoint; i: number}[];
}

/**
    The marks each annotation is about (see the module notes), by the key
    prefix of its nodes.
    @param viz The chart.
    @param jobs The laid-out annotations.
    @param marks The marks they were laid out over.
*/
export function annotationTies(
  viz: VizInstance,
  jobs: DeferredAnnotation[],
  marks: SceneNode[],
): AnnotationTie[] {
  let index: Map<string, MarkAnchor[]> | undefined;
  const anchors = () => (index ??= markAnchorIndex(viz, marks));
  const rank = xRank(viz);
  const out: AnnotationTie[] = [];
  for (const {annotation, key} of jobs) {
    if (annotation.shape === "Callout") {
      const data = Array.isArray(annotation.data) ? annotation.data : [];
      data.forEach((d, j) => {
        if (!d || !idAnchored(d)) return;
        const anchor = pickedMark(d) ?? markAnchor(anchors(), d.id, rank);
        if (anchor)
          out.push({
            prefix: `${key}-${j}`,
            rows: [{row: anchor.row, i: anchor.i}],
          });
      });
    } else if (annotation.shape === ENCLOSE) {
      const match = encloseMatcher(viz, annotation);
      if (!match) continue;
      const inside = new Set<MarkAnchor>();
      for (const list of anchors().values())
        for (const m of list)
          if (match({__d3plus__: true, data: m.row, i: m.i})) inside.add(m);
      if (inside.size)
        out.push({
          prefix: key,
          rows: [...inside].map(({row, i}) => ({row, i})),
        });
    }
  }
  return out;
}

/**
    Stamps each annotation node with the rows of the marks it is about: the
    nodes of the tie whose key prefix theirs starts with.
    @param nodes The annotations' nodes.
    @param ties Which marks each annotation is about.
*/
export function stampAnnotationTies(
  nodes: SceneNode[],
  ties: AnnotationTie[],
): void {
  if (!ties.length) return;
  const tieOf = (key: string) =>
    ties.find(t => key === t.prefix || key.startsWith(`${t.prefix}-`));
  const stamp = (node: SceneNode): void => {
    if (node.type === "group") {
      node.children.forEach(stamp);
      return;
    }
    const tie = tieOf(String(node.key));
    if (tie) node.fadeWith = tie.rows;
  };
  nodes.forEach(stamp);
}
