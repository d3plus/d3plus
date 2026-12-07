/**
    A legend drawn in a `legendTarget` element, composed back into the
    chart's saved images (the download button's PNG, JPG, and SVG, and
    `toSVGString()`), so a saved chart still explains its colors. The legend
    is laid out again as it would sit in the chart (on the side its
    `legendPosition` names), and the image grows on that side to hold it.

    @module
*/

import type {Scene, SceneNode} from "@d3plus/render";

import Legend from "../../components/Legend/Legend.js";
import {sceneMarkup} from "../Dashboard/dashboardScene.js";
import {resolveSpec} from "../pipeline/resolveSpec.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {sanitizePosition} from "./features.js";
import {buildLegendData, legendVisible, paintLegend} from "./featuresLegend.js";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Whether the chart's legend is drawn in another element, with entries to show. */
export function hasTargetLegend(
  viz: Partial<Pick<VizInstance, "_legendTarget">>,
): boolean {
  return Boolean(viz._legendTarget?.scene?.root.children.length);
}

/** The side the legend sits on inside the chart, or false when it is hidden. */
function legendSide(
  viz: VizInstance,
): "top" | "right" | "bottom" | "left" | false {
  const side = sanitizePosition(
    viz.schema.legendPosition.bind(viz)(resolveSpec(viz)),
    viz,
  );
  return side === false ? false : (side as "top" | "right" | "bottom" | "left");
}

/**
    The legend laid out to sit beside a `width` × `height` image on `side`:
    a centered row above or below it, or a column, vertically centered,
    beside it, as the in-chart legend lays out (`legendConfig` still
    applies). Returns its scene and the size it adds, or null when it has
    nothing to show.
*/
function sideLegend(
  viz: VizInstance,
  side: "top" | "right" | "bottom" | "left",
  width: number,
  height: number,
): {node: SceneNode; x: number; y: number; pad: number; size: number} | null {
  if (typeof document === "undefined") return null;
  const built = buildLegendData(viz);
  if (!legendVisible(viz, built)) return null;
  const wide = side === "top" || side === "bottom";
  const legend = new Legend();
  const group = document.createElementNS(SVG_NS, "g");
  paintLegend(
    viz,
    built,
    {
      x: 0,
      y: 0,
      width,
      height,
      align: wide ? "center" : side,
      direction: wide ? "row" : "column",
      verticalAlign: wide ? "top" : "middle",
      visible: true,
    },
    legend,
    group,
  );
  const bounds = legend.outerBounds();
  if (!bounds.width || !bounds.height) return null;
  const pad = Number(legend.padding()) || 0;
  return {
    node: legend.toScene(),
    x: bounds.x,
    y: bounds.y,
    pad,
    size: (wide ? bounds.height : bounds.width) + pad * 2,
  };
}

/**
    The scene a saved image is drawn from: `scene` with the chart's `legendTarget` legend
    composed back in on the side its `legendPosition` names, the image grown
    on that side to hold it. Returns `scene` itself when the legend is
    drawn in the chart, or has nothing to show.
    @param viz The chart.
    @param scene The scene the image is saved from.
*/
export function withTargetLegend(viz: VizInstance, scene: Scene): Scene {
  if (!hasTargetLegend(viz)) return scene;
  const side = legendSide(viz);
  if (!side) return scene;
  const legend = sideLegend(viz, side, scene.width, scene.height);
  if (!legend) return scene;
  const {size, pad} = legend;
  const offset = {
    top: {chart: {x: 0, y: size}, legend: {x: 0, y: pad - legend.y}},
    bottom: {
      chart: {x: 0, y: 0},
      legend: {x: 0, y: scene.height + pad - legend.y},
    },
    left: {chart: {x: size, y: 0}, legend: {x: pad - legend.x, y: 0}},
    right: {
      chart: {x: 0, y: 0},
      legend: {x: scene.width + pad - legend.x, y: 0},
    },
  }[side];
  const wide = side === "top" || side === "bottom";
  return {
    width: scene.width + (wide ? 0 : size),
    height: scene.height + (wide ? size : 0),
    root: {
      type: "group",
      key: "legend-target-export",
      children: [
        {
          type: "group",
          key: "legend-target-export-chart",
          transform: offset.chart,
          children: [scene.root],
        },
        {
          type: "group",
          key: "viz-legend",
          transform: offset.legend,
          children: [legend.node],
        },
      ],
    },
  };
}

/**
    A chart's SVG markup with its `legendTarget` legend composed back in
    (see `withTargetLegend`), or null when its legend isn't drawn in another
    element.
    @param viz The chart.
*/
export function targetLegendMarkup(viz: VizInstance): string | null {
  if (!hasTargetLegend(viz) || !viz._paintedScene) return null;
  return sceneMarkup(withTargetLegend(viz, viz._paintedScene));
}
