/**
    Plot annotations: user `annotations` rendered in compute mode through the
    plot's axis functions, layered behind ("back") or in front of the data
    shapes, and grouped into inert, stably-keyed scene groups.
*/

import type {SceneNode} from "@d3plus/render";

import * as shapes from "../../shapes/index.js";
import {markSharedConfig} from "../../utils/configWarnings.js";
import type {VizInstance as Viz} from "../viz/vizTypes.js";
import {makeShape} from "./emitHelpers.js";
import type {PlotAxisFn, PlotDatum} from "./plotPaint.js";
import {effectiveDuration} from "../viz/reducedMotion.js";
import type {AnnotationFrame} from "./annotationFrame.js";
import {calloutNodes} from "./calloutScene.js";
import {
  REFERENCE_BAND,
  REFERENCE_LINE,
  referenceBandNodes,
  referenceLineNodes,
} from "./referenceAnnotations.js";
import {QUADRANTS, quadrantNodes} from "./referenceQuadrants.js";
import {collectReferenceHighlight} from "./referenceHighlight.js";
import {referenceDragState} from "./referenceDrag.js";
import {GRIP_KEY} from "./referenceDragGrip.js";
import {plotAnnotationList} from "./plotAnnotationList.js";
import {bracketNodes} from "./bracketAnnotation.js";
import {BRACKET} from "./bracketLayout.js";
import {
  isDeferred,
  placeholderGroup,
  type DeferredAnnotation,
} from "./annotationDeferred.js";
import {ENCLOSE} from "./encloseAnnotation.js";

import type {Annotation} from "./annotationTypes.js";
import {vizDiscrete} from "../viz/discrete.js";

export type {Annotation};
export {plotAnnotationList};

/**
    Annotations are decorative chrome, not data marks. Stamp their scene nodes
    `interactive: false` so the renderer's hit-test skips them: they fire no
    shape tooltips and let pointer events pass through to the data shapes
    beneath — matching v3, where annotations had no tooltips.
*/
function markAnnotationsInert(nodes: SceneNode[]): SceneNode[] {
  const mark = (node: SceneNode): void => {
    (node as {interactive?: boolean}).interactive = false;
    const kids = (node as {children?: SceneNode[]}).children;
    if (kids) for (const child of kids) mark(child);
  };
  nodes.forEach(mark);
  return nodes;
}

/**
    Wraps one annotation's scene in its OWN stable-keyed group, keeping the
    shape's node group and label group as distinct sub-groups (rather than
    flattening them into the chart-cell siblings, as `collectComputed` would).

    The per-annotation `key` scopes the renderer's keyed join: ids reused
    across different annotation shapes (e.g. "curve-mask" on both a Circle and
    a Rect) no longer collide into one sibling list, so each annotation's nodes
    match old→new by id frame-to-frame and TWEEN instead of exit/entering. The
    subtree is marked inert (annotations never show tooltips).
*/
export function collectAnnotationGroup(
  inst: shapes.Shape,
  key: string,
): SceneNode | null {
  const children: SceneNode[] = [];
  try {
    const s = inst.toScene();
    if (s && Array.isArray(s.children) && s.children.length)
      children.push(s as unknown as SceneNode);
    const lbl = (
      inst as {_labelClass?: {toScene?: () => {children?: unknown[]}}}
    )._labelClass;
    if (lbl && typeof lbl.toScene === "function") {
      const ls = lbl.toScene();
      if (ls && Array.isArray(ls.children) && ls.children.length)
        children.push(ls as unknown as SceneNode);
    }
  } catch {
    return null;
  }
  if (!children.length) return null;
  const group: SceneNode = {type: "group", key, children} as SceneNode;
  markAnnotationsInert([group]);
  return group;
}

/**
    Renders one annotation in compute mode: the annotation's own config, with
    positions mapped from data space through the plot's axis functions — the
    same mapping user `annotations` get.
*/
export function renderPlotAnnotation(
  viz: Viz,
  annotation: Annotation,
  x: PlotAxisFn,
  y: PlotAxisFn,
  domains: Record<string, unknown[]>,
  yOffset: number,
): shapes.Shape {
  // `shape` and `layer` pick the class and z-layer; the rest is shape config.
  const config: Record<string, unknown> = Object.assign({}, annotation);
  delete config.shape;
  delete config.layer;
  const inst = makeShape(annotation.shape)
    .renderMode("compute")
    .duration(effectiveDuration(viz))
    .config(config)
    .config(
      markSharedConfig({
        x: (d: PlotDatum) => (d.x2 ? x(d.x2, "x2") : x(d.x)),
        x0:
          vizDiscrete(viz) === "x"
            ? (d: PlotDatum) => (d.x2 ? x(d.x2, "x2") : x(d.x))
            : x(domains.x[0]),
        x1:
          vizDiscrete(viz) === "x"
            ? null
            : (d: PlotDatum) => (d.x2 ? x(d.x2, "x2") : x(d.x)),
        y: (d: PlotDatum) => (d.y2 ? y(d.y2, "y2") : y(d.y)),
        y0:
          vizDiscrete(viz) === "y"
            ? (d: PlotDatum) => (d.y2 ? y(d.y2, "y2") : y(d.y))
            : y(domains.y[1]) - yOffset,
        y1:
          vizDiscrete(viz) === "y"
            ? null
            : (d: PlotDatum) => (d.y2 ? y(d.y2, "y2") : y(d.y) - yOffset),
      }),
    );
  inst.render();
  return inst;
}

/** The annotation kinds drawn straight into the scene rather than through a Shape class. */
const SCENE_ANNOTATIONS: Record<
  string,
  (
    viz: Viz,
    annotation: Annotation,
    frame: AnnotationFrame,
    key: string,
  ) => SceneNode[]
> = {
  Callout: calloutNodes,
  [BRACKET]: bracketNodes,
  [ENCLOSE]: () => [],
  [QUADRANTS]: quadrantNodes,
  [REFERENCE_BAND]: referenceBandNodes,
  [REFERENCE_LINE]: referenceLineNodes,
};

/** The annotation kinds drawn in front of the data unless they set a `layer`. */
const FRONT_KINDS = new Set(["Callout", BRACKET]);

/**
    The layer an annotation draws in: its own `layer`, else `"front"` for a
    callout or a bracket and `"back"` for everything else.
    @param annotation The annotation.
*/
export function annotationLayer(annotation: Annotation): string {
  return (
    annotation.layer || (FRONT_KINDS.has(annotation.shape) ? "front" : "back")
  );
}

/** The annotations `emitAnnotations` drew in front of the data, and those it holds a place for. */
export interface EmittedAnnotations {
  /** The front-layer groups, and the labels of back-layer annotations. */
  front: SceneNode[];
  /**
      Enclosures and callouts placed for you, which wait for the data marks
      (see `layoutDeferredAnnotations`), with the groups they fill: each
      body group sits in its layer, back ones on `out` and front ones in
      `deferredFront`, and each label group in `deferredFront`.
  */
  deferred: DeferredAnnotation[];
  /** The deferred annotations' front-layer groups, to place above `front`. */
  deferredFront: SceneNode[];
  /** The brackets, drawn outside the plot, clear of its clips. */
  outside: SceneNode[];
}

/**
    Renders back/front annotations, pushing back-layer scenes onto `out` and
    returning the front-layer groups, which the caller places above the data
    shapes. A back-layer reference line or band's label joins the front
    groups, so the data never covers it. Enclosures and callouts placed for
    you get empty groups in their layers, to fill in once the data marks
    are drawn.
*/
export function emitAnnotations(
  viz: Viz,
  out: SceneNode[],
  axes: {x: PlotAxisFn; y: PlotAxisFn; frame: AnnotationFrame},
  domains: Record<string, number[]>,
  yOffset: number,
): EmittedAnnotations {
  // Shape annotations run in `renderMode("compute")` and their scenes are
  // absorbed into `_chartScene`; callouts and reference lines and bands
  // build their nodes straight from the frame. Layering: "back" groups
  // push here (before the main shape loop), "front" groups return to be
  // pushed AFTER the shape loop, giving back → shapes → front.
  const {x, y, frame} = axes;
  const front: SceneNode[] = [];
  const deferred: DeferredAnnotation[] = [];
  const deferredFront: SceneNode[] = [];
  const outside: SceneNode[] = [];
  const all = plotAnnotationList(viz);
  collectReferenceHighlight(viz, all);
  // The draggable lines register again as they paint.
  const drag = referenceDragState(viz);
  drag.targets.clear();
  drag.bodies.clear();

  Object.keys(viz._previousAnnotations!).forEach(layer => {
    const annotationData = all.filter(d => annotationLayer(d) === layer);
    annotationData.forEach((annotation, i) => {
      const key = `annotation-${layer}-${i}`;
      const sceneKind = SCENE_ANNOTATIONS[annotation.shape];
      if (!sceneKind) {
        const group = collectAnnotationGroup(
          renderPlotAnnotation(viz, annotation, x, y, domains, yOffset),
          key,
        );
        if (group) (layer === "front" ? front : out).push(group);
        return;
      }
      if (isDeferred(annotation)) {
        const job: DeferredAnnotation = {
          annotation,
          key,
          body: placeholderGroup(key),
          labels: placeholderGroup(`${key}-labels`),
        };
        deferred.push(job);
        (layer === "front" ? deferredFront : out).push(job.body);
        deferredFront.push(job.labels);
        return;
      }
      const nodes = sceneKind(viz, annotation, frame, key);
      if (annotation.shape === BRACKET) {
        const group = annotationSceneGroup(nodes, key);
        if (group) outside.push(group);
        return;
      }
      // A reference line, band, or quadrant behind the data keeps its label above it.
      const lift = layer === "back" && annotation.shape !== "Callout";
      const group = annotationSceneGroup(
        lift ? nodes.filter(n => !above(n)) : nodes,
        key,
      );
      if (group) (layer === "front" ? front : out).push(group);
      const labels =
        lift && annotationSceneGroup(nodes.filter(above), `${key}-labels`);
      if (labels) front.push(labels);
    });
    const annotationShapes = annotationData
      .map(d => d.shape)
      .filter(shape => !SCENE_ANNOTATIONS[shape]);
    // Exits: render with empty data in compute mode so their scenes go
    // empty; no DOM to clean up.
    const exitAnnotations = viz._previousAnnotations![layer].filter(
      (d: string) => !annotationShapes.includes(d),
    );
    exitAnnotations.forEach(shape => {
      makeShape(shape).renderMode("compute").data([]).render();
    });

    viz._previousAnnotations![layer] = annotationShapes;
  });

  return {front, deferred, deferredFront, outside};
}

/** Whether a lifted annotation node draws above the data: a label, or a drag grip. */
const above = (n: SceneNode): boolean =>
  n.type === "text" || String(n.key).endsWith(GRIP_KEY);

/** Wraps scene-built annotation nodes in their own inert, stably-keyed group, or null when there are none. */
function annotationSceneGroup(
  children: SceneNode[],
  key: string,
): SceneNode | null {
  if (!children.length) return null;
  const group: SceneNode = {type: "group", key, children} as SceneNode;
  markAnnotationsInert([group]);
  return group;
}
