/**
    Dragging the nodes of a Network's `layout: "hierarchical"`: a node
    moves along its layer only (across the chart when the layers run down
    or up, along it when they run right or left), stays where it is
    dropped, and the links to it bend to follow. The layers keep their
    order; letting the node go returns it to its laid-out place.
*/

import type {Point} from "../features/polyline.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {GraphLink, GraphNode} from "./graph.js";
import {layoutDirectionOf} from "./hierarchicalLayout.js";
import {networkLive} from "./liveForce.js";
import type {Bounds, Position} from "./livePositions.js";

/**
    The axis a node of a hierarchical Network moves along: `"x"` when its
    layers run down or up, `"y"` when they run right or left. Undefined
    for the other layouts, whose nodes move freely.
*/
export function layerAxis(viz: VizInstance): "x" | "y" | undefined {
  if (viz.schema.layout !== "hierarchical") return undefined;
  const direction = layoutDirectionOf(viz.schema.layoutDirection);
  return direction === "down" || direction === "up" ? "x" : "y";
}

/**
    `to`, kept on the layer `from` sits in: only its coordinate along
    `axis` is taken, the other stays `from`'s. Without an axis, `to`.
*/
export function alongLayer(
  to: Position,
  from: Position,
  axis: "x" | "y" | undefined,
): Position {
  if (axis === "x") return {x: to.x, y: from.y};
  if (axis === "y") return {x: from.x, y: to.y};
  return to;
}

/**
    Moves one end of a path by `by`, the points between following less the
    farther along the path they are from that end, so the path stays
    smooth and its other end stays put. Changes `points` in place.
    @param points The path, from its start to its end.
    @param by How far the end moves, `[dx, dy]`.
    @param atStart Whether the end that moves is the path's start.
*/
export function bendPath(
  points: Point[],
  [dx, dy]: [number, number],
  atStart: boolean,
): void {
  if (!points.length || (!dx && !dy)) return;
  const along = [0];
  for (let k = 1; k < points.length; k++)
    along.push(
      along[k - 1] +
        Math.hypot(
          points[k][0] - points[k - 1][0],
          points[k][1] - points[k - 1][1],
        ),
    );
  const total = along[along.length - 1];
  points.forEach((p, k) => {
    const share =
      total > 0
        ? along[k] / total
        : points.length > 1
          ? k / (points.length - 1)
          : 0;
    const w = atStart ? 1 - share : share;
    p[0] += dx * w;
    p[1] += dy * w;
  });
}

/**
    Places the nodes of a hierarchical Network for this draw: each node's
    laid-out place is remembered as where it returns when let go, a node
    that was dropped (see `networkNodeDrag`) moves along its layer to
    where it was dropped (kept inside the chart), and the paths of its
    links bend to follow (see `bendPath`). Remembers where every node is
    drawn, for the next drag.
    @param viz The Network.
    @param nodes The nodes, at their laid-out places.
    @param paths Each laid-out link's path, changed in place.
    @param bounds The chart area.
*/
export function placeLayeredNodes(
  viz: VizInstance,
  nodes: GraphNode[],
  paths: ReadonlyMap<GraphLink, Point[]>,
  bounds: Bounds,
): void {
  if (viz._facetStep) return;
  const state = networkLive(viz);
  const axis = layerAxis(viz);
  state.bounds = bounds;
  state.laid = new Map(nodes.map(n => [n.id, {x: n.x ?? 0, y: n.y ?? 0}]));
  const moved = new Map<GraphNode, [number, number]>();
  for (const n of nodes) {
    const pin = state.pinned.get(n.id);
    if (!pin) continue;
    const from = {x: n.x ?? 0, y: n.y ?? 0};
    const to = alongLayer(pin, from, axis);
    const r = n.r ?? 0;
    const x = Math.max(r, Math.min(bounds.width - r, to.x));
    const y = Math.max(r, Math.min(bounds.height - r, to.y));
    n.x = n.fx = x;
    n.y = n.fy = y;
    moved.set(n, [x - from.x, y - from.y]);
  }
  for (const [l, points] of paths) {
    const s = moved.get(l.source);
    const t = moved.get(l.target);
    if (s) bendPath(points, s, true);
    if (t) bendPath(points, t, false);
  }
  state.custom = moved.size > 0;
  state.positions = new Map(
    nodes.map(n => [n.id, {x: n.x ?? 0, y: n.y ?? 0}] as const),
  );
}
