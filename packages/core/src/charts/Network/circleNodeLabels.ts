/** The labels of a Network's nodes around its circle (`layout: "circle"`). */

import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import {pointLabelSettings} from "../features/circleLabels.js";
import {emitSpokeLabels} from "../features/spokeLabels.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {CircleNetwork} from "./circleLayout.js";

/**
    Under `layout: "circle"`, the labels the layout placed along each node's
    spoke (see `layoutCircleNetwork`), for the nodes whose label shows.
*/
export function circleNodeLabels<T extends {id: string; data?: DataPoint}>(
  viz: VizInstance,
  circle: CircleNetwork,
  values: T[],
  labelFn: (d: T, i: number) => unknown,
): SceneNode[] {
  const settings = pointLabelSettings(viz);
  const labels = values.flatMap((d, i) => {
    const label = circle.labels.get(d.id);
    if (!label || !labelFn(d, i)) return [];
    return [
      {
        ...label.place,
        id: `network-label-${d.id}`,
        text: label.text,
        datum: (d.data ?? d) as DataPoint,
        fontSize: label.fontSize,
      },
    ];
  });
  return emitSpokeLabels(viz, labels, {
    fontSize: settings.fontSize,
    text: settings.text,
  });
}
