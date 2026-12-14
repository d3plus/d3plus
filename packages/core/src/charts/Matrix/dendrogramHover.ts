/**
    Hovering a Matrix dendrogram's branch lights its cluster: the cells of
    the rows (or columns) under it through the chart's hover dimming, and
    the branch and those under it in a wider, opaque stroke, with the rest
    of that tree dimmed. Branches show no tooltip.
*/

import type {DataPoint} from "@d3plus/data";
import type {GroupNode, Scene, SceneEvent, SceneNode} from "@d3plus/render";

import getProp from "../../utils/getProp.js";
import {STROKE_EMPHASIS} from "../viz/emphasis.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {DendrogramHover, DendrogramViz} from "./dendrogram.js";

/** A chart's hover setter. */
type HoverHost = VizInstance & {hover(fn: unknown): unknown};

/**
    The hover predicate for a branch: a row lights when its value on the
    branch's axis is one of the branch's members.
    @param viz The chart.
    @param hover The branch.
*/
export function dendrogramHoverPredicate(
  viz: VizInstance,
  hover: DendrogramHover,
): (d: DataPoint, i: number) => boolean {
  const value = getProp.bind(viz as never) as (
    key: string,
    d: DataPoint,
    i: number,
  ) => unknown;
  return (d, i) => hover.members.has(`${value(hover.axis, d, i)}`);
}

/**
    Lights or clears a branch's cluster for a pointer event: moving onto a
    branch's hit path hovers its cluster (see `dendrogramHoverPredicate`),
    and moving anywhere else, or leaving the chart, clears that hover. Does
    nothing while a transition is in flight.
    @param viz The chart.
    @param event The pointer event.
*/
export function handleDendrogramHover(
  viz: VizInstance,
  event: SceneEvent,
): void {
  const state = viz as DendrogramViz;
  const moving = event.type === "mousemove" || event.type === "mouseenter";
  const settled = !viz._transitionEndsAt || Date.now() >= viz._transitionEndsAt;
  const node = moving && settled ? event.pick?.node : undefined;
  const hit = node ? state._dendrogramHits?.get(`${node.key}`) : undefined;
  const previous = state._dendrogramHover;
  if (hit === previous) return;
  state._dendrogramHover = hit;
  const host = viz as HoverHost;
  if (hit) {
    const predicate = dendrogramHoverPredicate(viz, hit);
    state._dendrogramPredicate = predicate;
    host.hover(predicate);
  } else if (viz._hover && viz._hover === state._dendrogramPredicate) {
    host.hover(false);
  } else viz._scheduleSceneRepaint();
}

/**
    A scene with the hovered branch's tree lit: the branch and those under
    it in the hover emphasis's wider stroke at full opacity, the tree's other
    branches dimmed to `hoverOpacity` (0.5 when unset). The scene as given
    when no branch is hovered.
    @param viz The chart.
    @param scene The chart's scene.
*/
export function lightDendrograms(viz: VizInstance, scene: Scene): Scene {
  const hover = (viz as DendrogramViz)._dendrogramHover;
  if (!hover) return scene;
  const prefix = `matrix-${hover.axis}-dendrogram-`;
  const sc = (viz.schema.shapeConfig ?? {}) as {hoverOpacity?: unknown};
  const dim = typeof sc.hoverOpacity === "number" ? sc.hoverOpacity : 0.5;
  const walk = (node: SceneNode): SceneNode => {
    const key = `${node.key}`;
    if (
      node.type === "path" &&
      key.startsWith(prefix) &&
      !key.endsWith("::hit")
    ) {
      const paint = node.paint ?? {};
      const width = paint.strokeWidth ?? 1;
      return hover.keys.has(key)
        ? {
            ...node,
            paint: {
              ...paint,
              strokeOpacity: 1,
              strokeWidth: width * STROKE_EMPHASIS.hover.width,
            },
          }
        : {...node, paint: {...paint, opacity: (paint.opacity ?? 1) * dim}};
    }
    const kids = (node as {children?: SceneNode[]}).children;
    return kids && kids.length
      ? ({...node, children: kids.map(walk)} as SceneNode)
      : node;
  };
  return {...scene, root: walk(scene.root) as GroupNode};
}
