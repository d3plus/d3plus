/**
    The region a Plot offers for drawing a legend inside its empty space
    (see `legendInset`): the plot area, with the plotted marks as obstacles.
    @module
*/
import type {SceneNode} from "@d3plus/render";
import {insideLabels} from "../../components/Axis/axisInside.js";
import {sceneInsetRegion} from "../pipeline/insetPlacement.js";
import {markBoxes} from "../features/sceneBounds.js";
import type {InsetRegion} from "../features/insetState.js";
import type {VizInstance} from "../viz/vizTypes.js";

/** Axis groups carry tick data, but aren't marks to keep clear of. */
const AXIS_KEY = /^plot-(x|x2|y|y2)-axis$/;

/** The plot area in surface coordinates, with its marks (not its axes) as obstacles; null before layout. */
export function plotInsetRegion(viz: VizInstance): InsetRegion | null {
  const area = viz._plotArea,
    t = viz._chartTransform;
  if (!area || !t) return null;
  const region = sceneInsetRegion(
    viz,
    {
      x: area.x + (t.x ?? 0),
      y: area.y + (t.y ?? 0),
      width: area.width,
      height: area.height,
    },
    node => AXIS_KEY.test(String(node.key)),
  );
  region.obstacles.push(...insideLabelBoxes(viz));
  return region;
}

/** The boxes of the y and y2 axes' labels drawn inside the plot (`tickLabelPosition: "inside"`). */
function insideLabelBoxes(viz: VizInstance): ReturnType<typeof markBoxes> {
  const inline = new Set<string>();
  if (viz._yAxis && insideLabels(viz._yAxis)) inline.add("plot-y-axis");
  if (viz._y2Axis && insideLabels(viz._y2Axis)) inline.add("plot-y2-axis");
  if (!inline.size) return [];
  const labels: SceneNode[] = (viz._chartScene || []).flatMap(node =>
    node.type === "group" && inline.has(String(node.key))
      ? [{...node, children: node.children.filter(c => c.type === "text")}]
      : [],
  );
  return markBoxes(labels, viz._chartTransform, undefined, true);
}
