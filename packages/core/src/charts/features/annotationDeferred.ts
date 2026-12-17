/**
    Annotations laid out once a Plot's data marks are drawn: enclosures,
    which outline marks, and callouts placed for you, which keep clear of
    the marks, the other annotations, and each other (see
    `calloutPlacement.ts`). `emitAnnotations` holds a place for each in its
    layer; `layoutDeferredAnnotations` fills them in.
*/
import {annotationTies, stampAnnotationTies} from "./annotationTies.js";
import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import type {VizInstance} from "../viz/vizTypes.js";
import type {AnnotationFrame} from "./annotationFrame.js";
import {sceneObstacles, type SceneObstacles} from "./annotationObstacles.js";
import type {Annotation} from "./annotationTypes.js";
import type {Box, Point} from "./calloutLayout.js";
import {
  calloutAutoPlaced,
  calloutRowLayout,
  calloutRowNodes,
  calloutRowScene,
  connectorCurves,
  droplineNodes,
  type CalloutRowLayout,
} from "./calloutScene.js";
import {liftCards} from "./calloutCards.js";
import {placeCallouts, type CalloutRequest} from "./calloutPlacement.js";
import {ENCLOSE, encloseNodes} from "./encloseAnnotation.js";
import type {EmittedAnnotations} from "./plotAnnotations.js";
import {placeReferenceLabels} from "./referenceLabelPlacement.js";
import {markBoxes} from "./sceneBounds.js";
import {
  filterAnchorRows,
  idAnchored,
  markAnchor,
  markAnchorIndex,
  pickedMark,
  xRank,
  withRowChanges,
  type MarkAnchor,
} from "./markAnchors.js";

/** An annotation waiting on the drawn marks, and the groups it fills. */
export interface DeferredAnnotation {
  annotation: Annotation;
  key: string;
  /** The group its drawing goes in, in its layer. */
  body: SceneNode & {type: "group"};
  /** The group its labels go in, above the data. */
  labels: SceneNode & {type: "group"};
}

/**
    Whether an annotation waits for the drawn marks: an enclosure, or a
    callout that picks its marks by `filter` or has a row placed for you or
    naming its mark by `id`.
*/
export function isDeferred(annotation: Annotation): boolean {
  if (annotation.shape === ENCLOSE) return true;
  if (annotation.shape !== "Callout") return false;
  if (typeof annotation.filter === "function") return true;
  const data = Array.isArray(annotation.data) ? annotation.data : [];
  return data.some(
    d => d && (calloutAutoPlaced(annotation, d) || idAnchored(d)),
  );
}

/**
    The deferred jobs with the marks they read: each callout's `filter`
    rows added to its `data` (see `filterAnchorRows`), and the frame able to
    find the marks rows name by `id`. The marks are indexed only when a
    callout reads them.
    @param viz The chart.
    @param jobs The deferred annotations.
    @param ctx The data marks and the frame.
*/
export function anchorJobs(
  viz: VizInstance,
  jobs: DeferredAnnotation[],
  ctx: {marks: SceneNode[]; frame: AnnotationFrame},
): AnnotationFrame {
  let index: Map<string, MarkAnchor[]> | undefined;
  const marks = () => (index ??= markAnchorIndex(viz, ctx.marks));
  const rank = xRank(viz);
  // A row's mark: the one a filter picked it for, else the one its id names.
  const rowAnchor = (d: Record<string, unknown>) =>
    pickedMark(d) ?? markAnchor(marks(), d.id, rank);
  for (const job of jobs) {
    const {annotation} = job;
    if (annotation.shape !== "Callout") continue;
    const own = Array.isArray(annotation.data) ? annotation.data : [];
    const picked =
      typeof annotation.filter === "function"
        ? filterAnchorRows(
            viz,
            annotation.filter as (d: DataPoint, i: number) => unknown,
            marks(),
            annotation.label !== undefined,
          )
        : [];
    const data = [...own, ...picked];
    if (!data.some(d => d && idAnchored(d))) continue;
    // A connector to a circle ends at its edge, unless a standoff is set.
    const edge = (d: Record<string, unknown>) => {
      if (!d || !idAnchored(d) || d.standoff !== undefined) return d;
      const r = rowAnchor(d)?.r ?? 0;
      return r > 0 ? withRowChanges(d, {standoff: r}) : d;
    };
    job.annotation = {
      ...annotation,
      data: annotation.standoff === undefined ? data.map(edge) : data,
    };
  }
  return {
    ...ctx.frame,
    anchorOf: (id, row) => rowAnchor(row ?? {id})?.point ?? null,
  };
}

/**
    An empty group, keyed and inert, to fill in later.
    @param key Its key.
*/
export function placeholderGroup(key: string): SceneNode & {type: "group"} {
  return {type: "group", key, interactive: false, children: []};
}

/** Each chart's callouts' spots on its last draw, by panel and row key. */
const heldSpots = new WeakMap<VizInstance, Map<string, number>>();

/** Marks every node of a list inert. */
function inert(nodes: SceneNode[]): SceneNode[] {
  const mark = (node: SceneNode): void => {
    node.interactive = false;
    if (node.type === "group") node.children.forEach(mark);
  };
  nodes.forEach(mark);
  return nodes;
}

/** A measured callout row and the job it came from. */
interface CalloutRow {
  job: DeferredAnnotation;
  layout: CalloutRowLayout;
  auto: boolean;
}

/** The measured rows of the deferred callouts. */
function calloutRows(
  viz: VizInstance,
  jobs: DeferredAnnotation[],
  frame: AnnotationFrame,
): CalloutRow[] {
  return jobs.flatMap(job => {
    if (job.annotation.shape !== "Callout") return [];
    const data = Array.isArray(job.annotation.data)
      ? (job.annotation.data as Record<string, unknown>[])
      : [];
    return data.flatMap((d, i): CalloutRow[] => {
      const row = {d, i, key: `${job.key}-${i}`};
      const layout = calloutRowLayout(viz, job.annotation, frame, row);
      if (!layout) return [];
      return [{job, layout, auto: calloutAutoPlaced(job.annotation, d)}];
    });
  });
}

/**
    Places the deferred callouts: the rows with their own `dx`/`dy` at
    their offsets, then the rest by `priority` (see `placeCallouts`), clear
    of the marks, the annotations drawn so far, and each other. Each row's
    nodes go in its callout's group.
*/
function layoutCallouts(
  viz: VizInstance,
  jobs: DeferredAnnotation[],
  ctx: {frame: AnnotationFrame; obstacles: SceneObstacles},
): void {
  const {frame, obstacles} = ctx;
  const rows = calloutRows(viz, jobs, frame);
  const fixed = rows.filter(r => !r.auto);
  const auto = rows.filter(r => r.auto);
  fixed.forEach(r => {
    const nodes = calloutRowNodes(viz, r.job.annotation, frame, r.layout.row);
    r.job.body.children.push(...nodes);
  });
  // The fixed callouts, and the placed ones' droplines.
  const own = sceneObstacles(
    [],
    [
      ...fixed.flatMap(r => r.job.body.children),
      ...auto.flatMap(({layout: l}) =>
        droplineNodes(l.pick, frame.plot, l.row, l.anchor, l.style.fontColor),
      ),
    ],
  );
  const held = heldSpots.get(viz) ?? new Map<string, number>();
  heldSpots.set(viz, held);
  const panel = viz._facetPanelKey ?? "";
  const heldKey = (r: CalloutRow) => `${panel}|${r.layout.row.key}`;
  const requests: CalloutRequest[] = auto.map(r => {
    const priority = Number(r.layout.pick("priority") ?? NaN);
    return {
      anchor: r.layout.anchor,
      size: r.layout.size,
      priority: Number.isFinite(priority) ? priority : undefined,
      clamp: r.layout.pick("clamp") !== false,
      previous: held.get(heldKey(r)),
    };
  });
  const anchors: Point[] = rows.map(r => r.layout.anchor);
  const placed = placeCallouts(
    requests,
    {
      hard: [...obstacles.hard, ...own.hard],
      labels: obstacles.labels,
      soft: obstacles.soft,
      segments: [
        ...obstacles.segments,
        // Numbered past the chart's lines, so each stays its own line.
        ...own.segments.map(seg => ({
          ...seg,
          line: obstacles.segments.length + (seg.line ?? 0),
        })),
      ],
      anchors,
    },
    frame.plot,
  );
  placed.forEach((spot, k) => {
    const r = auto[k];
    if (!spot) {
      held.delete(heldKey(r));
      return;
    }
    held.set(heldKey(r), spot.index);
    r.job.body.children.push(
      ...calloutRowScene(
        viz,
        r.layout,
        frame.plot,
        spot.box,
        connectorCurves(r.layout.pick, spot.curve),
      ),
    );
  });
}

/**
    Fills in the deferred annotations' groups, once the data marks are
    drawn: enclosures first (their labels joining the obstacles), then the
    callouts. Their groups' nodes are marked inert.
    @param viz The chart.
    @param jobs The deferred annotations.
    @param ctx The data marks, the annotations drawn so far, and the plot area and its axes.
*/
export function layoutDeferredAnnotations(
  viz: VizInstance,
  jobs: DeferredAnnotation[],
  ctx: {marks: SceneNode[]; chrome: SceneNode[]; frame: AnnotationFrame},
): void {
  if (!jobs.length) return;
  const {marks, chrome} = ctx;
  const frame = anchorJobs(viz, jobs, ctx);
  const obstacles = sceneObstacles(marks, chrome);
  const labelBoxes: Box[] = [];
  jobs
    .filter(job => job.annotation.shape === ENCLOSE)
    .forEach(job => {
      const drawn = encloseNodes(viz, job.annotation, job.key, {
        marks,
        obstacles: {...obstacles, hard: [...obstacles.hard, ...labelBoxes]},
        plot: frame.plot,
      });
      job.body.children.push(...drawn.body);
      job.labels.children.push(...drawn.labels);
      if (drawn.labelBox) labelBoxes.push(drawn.labelBox);
    });
  layoutCallouts(viz, jobs, {
    frame,
    obstacles: {...obstacles, hard: [...obstacles.hard, ...labelBoxes]},
  });
  const ties = annotationTies(viz, jobs, marks);
  jobs.forEach(job => {
    stampAnnotationTies([job.body, job.labels], ties);
    inert(job.body.children);
    inert(job.labels.children);
  });
}

/** Whether a node is neither a group nor text, so `markBoxes` skips it when collecting label boxes. */
const notText = (node: SceneNode): boolean =>
  node.type !== "group" && node.type !== "text";

/**
    The annotations drawn above a Plot's data marks, once those are drawn:
    the front groups, with reference labels moved clear of the data labels
    (see `placeReferenceLabels`), then the enclosures' and placed callouts'
    groups, laid out clear of both (see `layoutDeferredAnnotations`).
    @param viz The chart.
    @param annotations What `emitAnnotations` drew.
    @param ctx The data marks, and the plot area and its axes.
*/
export function finishAnnotations(
  viz: VizInstance,
  annotations: EmittedAnnotations,
  ctx: {marks: SceneNode[]; frame: AnnotationFrame},
): SceneNode[] {
  const {marks, frame} = ctx;
  const front = placeReferenceLabels(
    annotations.front,
    markBoxes(marks, undefined, notText, true),
    frame.plot,
  );
  layoutDeferredAnnotations(viz, annotations.deferred, {
    marks,
    chrome: front,
    frame,
  });
  return [...front, ...annotations.deferredFront];
}

/**
    Takes the callouts' cards out of the front annotation groups among
    `nodes` (see `liftCards`), then drops the groups left empty. Returns
    the cards, for the chart to draw on top of everything. A callout with
    `layer: "back"` keeps its card behind the data.
    @param nodes A Plot's scene nodes.
*/
export function settleAnnotations(nodes: SceneNode[]): SceneNode[] {
  const cards = liftCards(
    nodes.filter(n => /^annotation-(?!back-)/.test(String(n.key))),
  );
  dropEmptyGroups(nodes);
  return cards;
}

/** Removes the empty annotation groups from `nodes`: deferred annotations that drew nothing. */
export function dropEmptyGroups(nodes: SceneNode[]): void {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (
      node.type === "group" &&
      !node.children.length &&
      String(node.key).startsWith("annotation-")
    )
      nodes.splice(i, 1);
  }
}
