/**
    The `annotations` of a chart without axes (everything but the Plot
    family): callouts and enclosures anchored on the drawn marks they name
    by `id` or `filter`, laid out over the chart's view (see `chartViews`)
    so they follow its zoom and pan at their own size. The kinds that need
    axes (brackets, reference lines and bands, quadrants, and Shape
    annotations) are skipped with a warning.
*/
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
import {liftCards} from "./calloutCards.js";
import {ENCLOSE} from "./encloseAnnotation.js";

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

/** Annotation groups behind the marks and in front of them, and the callout cards over both (see `calloutCards.ts`). */
export interface AnnotationLayers {
  back: SceneNode[];
  front: SceneNode[];
  cards: SceneNode[];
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
    The annotation groups laid out over each view: in front of the marks
    unless `layer: "back"`, with every label in front, and every callout's
    card over them all. Callouts keep clear of the marks, of `chrome` (an
    overlay's labels), and of each other.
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
  const out: AnnotationLayers = {back: [], front: [], cards: []};
  if (!list.length) return out;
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
    out.front.push(...jobs.map(job => job.labels));
  }
  out.cards = [...liftCards(out.back), ...liftCards(out.front)];
  dropEmptyGroups(out.back);
  dropEmptyGroups(out.front);
  return out;
}
