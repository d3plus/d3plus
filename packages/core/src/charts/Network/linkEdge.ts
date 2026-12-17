/**
    A Network link's visible stroke and arrowheads (see `networkLinkEdge`).
*/

import type {DataPoint} from "@d3plus/data";
import type {Paint} from "@d3plus/render";

import {
  edgeArrowTrims,
  scaledArrowSize,
  scaledStrokeWidth,
  straightEdgeArrows,
  straightEdgeD,
} from "../features/edgeArrows.js";
import type {ArrowEdge, ArrowValue} from "../features/edgeArrows.js";
import {selfLoopArrows, selfLoopD} from "../features/selfLoops.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {bundledLinkEdge} from "./bundle.js";
import type {NetworkLink} from "./emit.js";

/** A link's end as its straight edge reads it. */
type EdgeEnd = DataPoint & {
  x: number;
  y: number;
  r: number;
  shape: string;
  width?: number;
  height?: number;
};

/**
    A link's visible stroke and arrowheads (straight, center-to-center,
    along its loop, or along its bundle), drawn `scale` times as wide (see
    `emphasizedArrowEdge`): cut short at each node's outline, or at its
    arrowheads' bases (see `edgeArrowTrims`), so the line doesn't overlap
    them. `arrowSize` sets its heads' size at `scale`, for a link sharing a
    stem (see `stemArrowSizes`).
*/
export function networkLinkEdge(
  viz: VizInstance,
  link: NetworkLink,
  datum: DataPoint,
  i: number,
  paint: Paint,
  keyPrefix: string,
  scale: number,
  arrowSize?: (scale: number) => number,
): ArrowEdge {
  const common = {
    arrows: viz.schema.arrows as ArrowValue,
    arrowSize: arrowSize
      ? arrowSize(scale)
      : scaledArrowSize(viz.schema.arrowSize, scale),
    strokeWidth: scaledStrokeWidth(
      typeof paint.strokeWidth === "number" ? paint.strokeWidth : undefined,
      scale,
    ),
    datum,
    i,
    keyPrefix,
    fill: typeof paint.stroke === "string" ? paint.stroke : undefined,
  };
  const trims = edgeArrowTrims(common);
  if (link.loop)
    return {
      d: selfLoopD(link.loop, trims),
      arrows: selfLoopArrows({...common, loop: link.loop}),
    };
  if (link.points)
    return bundledLinkEdge(viz, {...link, points: link.points}, common);
  const ends = {
    source: link.source as EdgeEnd,
    target: link.target as EdgeEnd,
  };
  return {
    d: straightEdgeD(ends.source, ends.target, trims),
    arrows: straightEdgeArrows({...common, ...ends}),
  };
}
