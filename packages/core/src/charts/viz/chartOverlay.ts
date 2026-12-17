/**
    What a chart draws over its marks in the chart's own pixels rather than
    inside its zoom: a chart's `overlay` (Geomap's region labels) and, on a
    chart without axes, its `annotations`. Each is laid out again when the
    view moves (a zoom or pan, a redraw), so it follows the marks at its
    own size, and reused on the repaints between (a hover).
*/
import type {ClipShape, SceneNode} from "@d3plus/render";

import type {ChartDefinition} from "../definition/ChartDefinition.js";
import {chartBounds} from "../features/chartGeometry.js";
import {
  sceneAnnotationLayers,
  type AnnotationLayers,
  type ChartView,
} from "../features/sceneAnnotations.js";
import {applyInteractionOpacity} from "./interactionOpacity.js";
import type {VizInstance} from "./vizTypes.js";

/**
    The views annotations and overlays lay out over: each small-multiples
    panel, or the whole chart, each with the transforms that place its
    marks (the zoom, then its chart transform).
    @param viz The chart.
*/
export function chartViews(viz: VizInstance): ChartView[] {
  const zoom = viz._zoomTransform;
  const outer = zoom ? [zoom] : [];
  if (viz._facetPanels?.length)
    return viz._facetPanels.map(panel => ({
      key: `${panel.key}/`,
      marks: panel.scene,
      chain: panel.chartTransform ? [...outer, panel.chartTransform] : outer,
      area: panel.area,
    }));
  const chart = viz._chartTransform;
  return [
    {
      key: "",
      marks: viz._chartScene ?? [],
      chain: chart ? [...outer, chart] : outer,
      area: {x: viz._margin.left, y: viz._margin.top, ...chartBounds(viz)},
    },
  ];
}

/** The chart's definition, when a `makeChart` class built it. */
function definitionOf(viz: VizInstance): ChartDefinition | undefined {
  return (viz.constructor as {_definition?: ChartDefinition})._definition;
}

/** Each chart's last layers, the scene and view they were laid out for. */
const laidOut = new WeakMap<
  VizInstance,
  {scene: unknown; view: string; layers: AnnotationLayers}
>();

/** What the layers depend on besides the scene: where the view sits. */
function viewSignature(viz: VizInstance): string {
  return JSON.stringify([
    viz._zoomTransform ?? null,
    viz._chartTransform ?? null,
    viz._margin,
    viz.schema.width,
    viz.schema.height,
  ]);
}

/**
    The nodes drawn over the chart's marks: behind them (`back`), the
    annotations drawn behind the marks, in front (`front`), the chart's
    overlay, then the annotations drawn over the marks, and over all of
    them (`cards`), the cards of the callouts in front. Reused while the scene and view
    stay the same.
    @param viz The chart.
*/
export function chartOverlayLayers(viz: VizInstance): AnnotationLayers {
  const def = definitionOf(viz);
  const annotations = !viz._ownAnnotations && viz._annotations?.length;
  if (!def?.overlay && !annotations) return {back: [], front: [], cards: []};
  const scene = viz._facetPanels ?? viz._chartScene;
  const view = viewSignature(viz);
  const last = laidOut.get(viz);
  if (last && last.scene === scene && last.view === view) return last.layers;
  const views = chartViews(viz);
  const overlay = def?.overlay ? def.overlay(viz, views) : [];
  const drawn = annotations
    ? sceneAnnotationLayers(viz, views, overlay)
    : {back: [], front: [], cards: []};
  const layers: AnnotationLayers = {
    back: drawn.back,
    front: [...overlay, ...drawn.front],
    cards: drawn.cards,
  };
  laidOut.set(viz, {scene, view, layers});
  return layers;
}

/**
    The chart cells group of `Viz.toScene`: the zoomed chart body between
    the layers drawn behind and in front of its marks, with the callout
    cards on top (see `chartOverlayLayers`), under the chart's clip. The nodes in front that
    carry a mark's datum (Geomap's region labels) fade with their mark on
    hover, as `applyInteractionOpacity` fades the marks, and annotations
    fade with the marks they are about (see `annotationTies`).
    @param viz The chart.
    @param body The zoom group holding the chart body.
    @param clip The chart's clip.
*/
export function chartCellsNode(
  viz: VizInstance,
  body: SceneNode[],
  clip: ClipShape | undefined,
): SceneNode {
  const layers = chartOverlayLayers(viz);
  const back = applyInteractionOpacity(layers.back, viz);
  const front = applyInteractionOpacity(layers.front, viz);
  const cards = applyInteractionOpacity(layers.cards, viz);
  const layer = (key: string, children: SceneNode[]): SceneNode[] =>
    children.length ? [{type: "group", key, interactive: false, children}] : [];
  return {
    type: "group",
    key: "viz-chart-cells",
    ...(clip ? {clip} : {}),
    children: [
      ...layer("viz-annotations-back", back),
      ...body,
      ...layer("viz-annotations-front", front),
      ...layer("viz-annotations-cards", cards),
    ],
  };
}
