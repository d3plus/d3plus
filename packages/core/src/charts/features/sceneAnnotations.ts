/**
    The `annotations` of a chart without axes (everything but the Plot
    family): callouts and enclosures anchored on the drawn marks they name
    by `id` or `filter`, laid out over the chart's view (see `chartViews`)
    so they follow its zoom and pan at their own size. The kinds that need
    axes (brackets, reference lines and bands, quadrants, and Shape
    annotations) are skipped with a warning.
*/
import type {DataPoint} from "@d3plus/data";
import type {SceneNode, Transform} from "@d3plus/render";

import {warnConfigOnce} from "../../utils/configWarnings.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {AnnotationFrame} from "./annotationFrame.js";
import {
  dropEmptyGroups,
  layoutDeferredAnnotations,
  placeholderGroup,
  type DeferredAnnotation,
} from "./annotationDeferred.js";
import type {Annotation} from "./annotationTypes.js";
import {ENCLOSE, encloseMatcher} from "./encloseAnnotation.js";
import {idAnchored, markAnchorIndex, type MarkAnchor} from "./markAnchors.js";

/** The annotation kinds a chart without axes draws. */
export const SCENE_ANNOTATION_KINDS: ReadonlySet<string> = new Set([
  "Callout",
  ENCLOSE,
]);

/** One stretch of a chart's drawing that annotations lay out over: the whole chart, or one small-multiples panel. */
export interface ChartView {
  /** Prefixes the keys of the nodes laid out over it. */
  key: string;
  /** Its data marks, in the chart's own space. */
  marks: SceneNode[];
  /** The transforms that map the marks onto the chart, outermost first. */
  chain: Transform[];
  /** The chart area annotations stay inside, in the chart's pixels. */
  area: {x: number; y: number; width: number; height: number};
}

/** The nodes of one callout row or enclosure, by their key prefix, and the rows of the marks they are about. */
export interface AnnotationTie {
  prefix: string;
  rows: {row: DataPoint; i: number}[];
}

/** Annotation groups behind the marks and in front of them, and which marks their nodes are about. */
export interface AnnotationLayers {
  back: SceneNode[];
  front: SceneNode[];
  ties?: AnnotationTie[];
}

/**
    The annotations a chart without axes draws: its callouts and
    enclosures. Any other kind logs a warning, once per kind and chart.
    @param viz The chart.
*/
export function sceneAnnotationList(viz: VizInstance): Annotation[] {
  const own = (viz._annotations || []) as unknown as Annotation[];
  return own.filter(d => {
    if (!d || typeof d.shape !== "string") return false;
    if (SCENE_ANNOTATION_KINDS.has(d.shape)) return true;
    warnConfigOnce(
      viz,
      `annotation-${d.shape}`,
      `annotations: a "${d.shape}" annotation needs a chart with axes; this chart draws only "Callout" and "Enclose" annotations, so it is skipped.`,
    );
    return false;
  });
}

/**
    The marks of a view in the chart's pixels: wrapped in a group for each
    transform of its chain.
    @param view The view.
*/
export function viewMarks(view: ChartView): SceneNode[] {
  return view.chain.reduceRight<SceneNode[]>(
    (inner, transform, k) => [
      {type: "group", key: `${view.key}view-${k}`, transform, children: inner},
    ],
    view.marks,
  );
}

/**
    A view's frame: its chart area as the plot, with no axes, so rows
    anchor by `id` or by `"plot"` fractions of the area.
    @param view The view.
*/
export function viewFrame(view: ChartView): AnnotationFrame {
  const {x, y, width, height} = view.area;
  return {plot: {x0: x, y0: y, x1: x + width, y1: y + height}, axes: {}};
}

/**
    An annotation with the defaults of a chart without axes: a callout
    without droplines, which need axes, and an enclosure without a fill,
    since the marks it sits in front of fill the chart.
    @param annotation The annotation as set.
*/
export function sceneAnnotationDefaults(annotation: Annotation): Annotation {
  if (annotation.shape === "Callout")
    return {...annotation, dropline: () => false};
  return annotation.fill === undefined
    ? {...annotation, fill: "none"}
    : annotation;
}

/**
    The marks each laid-out annotation is about, so it can fade with them:
    a callout row naming its mark by `id` (or picked by `filter`), the marks
    with that id; an enclosure, every mark it takes in. A callout placed by
    `"plot"` fractions is about no mark.
    @param viz The chart.
    @param jobs The laid-out annotations.
    @param marks The view's marks, in the chart's pixels.
*/
export function annotationTies(
  viz: VizInstance,
  jobs: DeferredAnnotation[],
  marks: SceneNode[],
): AnnotationTie[] {
  let index: Map<string, MarkAnchor[]> | undefined;
  const anchors = () => (index ??= markAnchorIndex(viz, marks));
  const rowsOf = (list: MarkAnchor[]) => list.map(({row, i}) => ({row, i}));
  const out: AnnotationTie[] = [];
  for (const {annotation, key} of jobs) {
    if (annotation.shape === "Callout") {
      const data = Array.isArray(annotation.data) ? annotation.data : [];
      data.forEach((d, j) => {
        if (!d || !idAnchored(d)) return;
        const found = anchors().get(`${d.id}`);
        if (found?.length)
          out.push({prefix: `${key}-${j}`, rows: rowsOf(found)});
      });
    } else if (annotation.shape === ENCLOSE) {
      const match = encloseMatcher(viz, annotation);
      if (!match) continue;
      const inside = new Set<MarkAnchor>();
      for (const list of anchors().values())
        for (const m of list)
          if (match({__d3plus__: true, data: m.row, i: m.i})) inside.add(m);
      if (inside.size) out.push({prefix: key, rows: rowsOf([...inside])});
    }
  }
  return out;
}

/**
    The annotation groups laid out over each view: in front of the marks
    unless `layer: "back"`, with every label in front. Callouts keep clear of the
    marks, of `chrome` (an overlay's labels), and of each other.
    @param viz The chart.
    @param views The chart's views.
    @param chrome Nodes already drawn over the marks.
*/
export function sceneAnnotationLayers(
  viz: VizInstance,
  views: ChartView[],
  chrome: SceneNode[] = [],
): AnnotationLayers {
  const list = sceneAnnotationList(viz);
  if (!list.length) return {back: [], front: []};
  const ties: AnnotationTie[] = [];
  const out: AnnotationLayers = {back: [], front: [], ties};
  for (const view of views) {
    const jobs: DeferredAnnotation[] = list.map((annotation, i) => {
      const layer = annotation.layer || "front";
      const key = `${view.key}annotation-${layer}-${i}`;
      const job: DeferredAnnotation = {
        annotation: sceneAnnotationDefaults(annotation),
        key,
        body: placeholderGroup(key),
        labels: placeholderGroup(`${key}-labels`),
      };
      (layer === "front" ? out.front : out.back).push(job.body);
      return job;
    });
    const marks = viewMarks(view);
    layoutDeferredAnnotations(viz, jobs, {
      marks,
      chrome,
      frame: viewFrame(view),
    });
    ties.push(...annotationTies(viz, jobs, marks));
    out.front.push(...jobs.map(job => job.labels));
  }
  dropEmptyGroups(out.back);
  dropEmptyGroups(out.front);
  return out;
}
