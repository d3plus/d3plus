/**
    `legendTarget`: the chart's legend drawn in another page element. The
    legend lays out as it does inside the chart (see `featuresLegend.ts`),
    at the element's width and claiming no margin, and the chart leaves it
    out of its own scene; after every paint, a renderer of the chart's kind
    (SVG or Canvas) mounted in the element paints it, with the same
    hover dimming. Its pointer events go to the chart's legend handlers, so
    hovering, clicking, and tooltips work as they do inside the chart, and
    it holds a Tab stop of its own for the keyboard (see
    `legendTargetKeys.ts`).

    @module
*/

import {CanvasRenderer, SvgRenderer} from "@d3plus/render";
import type {Renderer, Scene, SceneEvent, SceneNode} from "@d3plus/render";

import {applyLegendOpacity} from "../viz/interactionOpacity.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  legendFocusRing,
  syncLegendKeys,
  teardownLegendKeys,
} from "./legendTargetKeys.js";
import type {LegendKeysSurface} from "./legendTargetKeys.js";

/** The legend drawn in another element: the element, the host inside it, and the renderer painting it. */
export interface LegendTargetState extends LegendKeysSurface {
  element: HTMLElement;
  kind: "svg" | "canvas";
  renderer: Renderer;
  /** The legend scene last painted there. */
  scene?: Scene;
}

/** The parts of a chart the target legend reads. */
type TargetHost = Pick<VizInstance, "schema"> &
  Partial<Pick<VizInstance, "_ssr" | "_legendTarget" | "_renderer">>;

/**
    Stamps `interactionGroup` onto a component's scene subtree so the pointer
    bridge can route its nodes to component-scoped handlers (e.g. legend) on
    every backend — including Canvas, where there is no per-shape DOM to walk.
*/
export function tagInteractionGroup(node: SceneNode, group: string): void {
  (node as {interactionGroup?: string}).interactionGroup = group;
  const kids = (node as {children?: SceneNode[]}).children;
  if (kids) for (const child of kids) tagInteractionGroup(child, group);
}

/**
    The element `legendTarget` names (an element, or a selector matching
    one), or null when it is `false`, names nothing, or the chart is drawn
    on a server.
    @param viz The chart.
*/
export function legendTargetElement(viz: TargetHost): HTMLElement | null {
  const target = viz.schema.legendTarget as unknown;
  if (!target || viz._ssr || typeof document === "undefined") return null;
  if (typeof target === "string") {
    try {
      return document.querySelector<HTMLElement>(target);
    } catch {
      return null;
    }
  }
  return typeof HTMLElement !== "undefined" && target instanceof HTMLElement
    ? target
    : null;
}

/**
    Whether the legend shows because it is drawn in a `legendTarget`
    element: there, the legend is on even on a chart whose default hides
    it, unless `legend` was set (to `false`, or a function deciding).
    @param viz The chart.
*/
export function targetLegendShown(
  viz: TargetHost & {_defaultConfig?: () => Record<string, unknown>},
): boolean {
  if (!legendTargetElement(viz)) return false;
  const defaults = viz._defaultConfig?.();
  return !defaults || viz.schema.legend === defaults.legend;
}

/**
    The width the legend lays out at in its element: the element's width
    inside its padding, or `fallback` while it has none (not yet laid out,
    or hidden).
    @param element The element.
    @param fallback The width to use when the element has none.
*/
export function legendTargetWidth(
  element: HTMLElement,
  fallback: number,
): number {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  const pad = style
    ? (parseFloat(style.paddingLeft) || 0) +
      (parseFloat(style.paddingRight) || 0)
    : 0;
  const width = element.clientWidth - pad;
  return width > 0 ? width : fallback;
}

/**
    The height the legend can take in its element: the element's own
    height inside its padding (not counting the legend drawn there), or
    `fallback` while it has none (an element as tall as its content).
    @param element The element.
    @param host The host the legend is drawn in, inside the element.
    @param fallback The height to use when the element has none.
*/
export function legendTargetHeight(
  element: HTMLElement,
  host: HTMLElement | undefined,
  fallback: number,
): number {
  const held = host?.style.height ?? "";
  if (host) host.style.height = "0px";
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  const pad = style
    ? (parseFloat(style.paddingTop) || 0) +
      (parseFloat(style.paddingBottom) || 0)
    : 0;
  const height = element.clientHeight - pad;
  if (host) host.style.height = held;
  return height > 0 ? height : fallback;
}

/** Tears the target legend's renderer and host down. */
export function releaseLegendTarget(viz: TargetHost): void {
  const state = viz._legendTarget;
  if (!state) return;
  teardownLegendKeys(state);
  state.renderer.destroy?.();
  state.host.remove();
  viz._legendTarget = undefined;
}

/** Mounts a renderer of `kind` in a host appended to `element`, bridged to the chart's legend handlers. */
function mountLegendTarget(
  viz: VizInstance,
  element: HTMLElement,
  kind: "svg" | "canvas",
): LegendTargetState {
  const host = element.ownerDocument.createElement("div");
  host.className = "d3plus-legend-target";
  host.style.position = "relative";
  element.appendChild(host);
  const renderer: Renderer =
    kind === "canvas" ? new CanvasRenderer() : new SvgRenderer();
  renderer.mount({container: host, width: 1, height: 1});
  renderer.on((event: SceneEvent) => routeLegendTargetEvent(viz, event));
  const state: LegendTargetState = {
    element,
    host,
    kind,
    renderer,
    origin: () => surfaceRect(state),
    repaint: () => paintLegendTarget(viz, 0),
  };
  return state;
}

/** The client rectangle of the surface the target legend paints on. */
function surfaceRect(state: LegendTargetState): {left: number; top: number} {
  const surface = state.renderer
    .elements?.()
    .find(el => el.localName === "svg" || el.localName === "canvas");
  return (surface ?? state.host).getBoundingClientRect();
}

/**
    Routes a pointer event from the target legend to the chart's handlers:
    an entry's events to its legend handlers (hover, click, tooltip), and
    leaving one to its `mouseleave` handlers. Events over the element's
    empty space do nothing.
*/
export function routeLegendTargetEvent(
  viz: Pick<VizInstance, "_dispatchPick">,
  event: SceneEvent,
): void {
  if (event.type !== "mouseleave" && !event.pick?.node) return;
  viz._dispatchPick?.(event);
}

/**
    The legend's scene, as the chart's own scene holds it: tagged so its
    entries route to the legend handlers, and dimmed for the chart's hover.
    Null when the legend has nothing to draw.
*/
function legendScene(viz: VizInstance): SceneNode | null {
  const legend = viz._legendClass;
  if (!legend || !legend._select?.node?.() || !legend._data?.length)
    return null;
  const scene = legend.toScene();
  tagInteractionGroup(scene, "legend");
  return applyLegendOpacity(scene, viz);
}

/**
    Paints the legend in the `legendTarget` element, mounting (or, for a new
    element or renderer kind, remounting) its renderer there, sized to the
    element's width and the legend's height. Tears it down once
    `legendTarget` names no element. Runs after every paint of the chart.
    @param viz The chart.
    @param duration The paint's transition duration.
*/
export function paintLegendTarget(viz: VizInstance, duration: number): void {
  const element = legendTargetElement(viz);
  if (!element) {
    releaseLegendTarget(viz);
    return;
  }
  const kind = viz._renderer === "canvas" ? "canvas" : "svg";
  let state = viz._legendTarget;
  if (
    state &&
    (state.element !== element ||
      state.kind !== kind ||
      !element.contains(state.host))
  ) {
    releaseLegendTarget(viz);
    state = undefined;
  }
  if (!state) state = viz._legendTarget = mountLegendTarget(viz, element, kind);
  const node = legendScene(viz);
  const legend = viz._legendClass;
  const bounds = legend?.outerBounds() ?? {};
  const width = Math.max(1, Math.ceil(Number(legend?.schema.width) || 1));
  const height = node
    ? Math.ceil(
        (bounds.y ?? 0) +
          (bounds.height ?? 0) +
          Number(legend?.schema.padding ?? 0),
      )
    : 0;
  state.host.style.height = `${height}px`;
  state.renderer.resize(width, Math.max(1, height));
  const nodes: SceneNode[] = node
    ? [{type: "group", key: "viz-legend", children: [node]}]
    : [];
  syncLegendKeys(viz, state, nodes);
  const ring = legendFocusRing(viz, state, nodes);
  const scene: Scene = {
    width,
    height,
    root: {
      type: "group",
      key: "root",
      children: ring ? [...nodes, ring] : nodes,
    },
  };
  state.scene = scene;
  state.renderer.drawScene(scene, {duration});
}

/**
    The scene a hovered legend node was painted in, and that scene's client
    origin, when it is the target legend's (for its tooltip's anchor, see
    `keyTooltipAnchor`).
    @param viz The chart.
    @param node The hovered node.
*/
export function legendTargetSurface(
  viz: Pick<VizInstance, "_legendTarget">,
  node: SceneNode,
): {scene: Scene; origin: {left: number; top: number}} | undefined {
  const state = viz._legendTarget;
  if (!state?.scene) return undefined;
  let found = false;
  const walk = (n: SceneNode): void => {
    if (found) return;
    if (n === node || n.key === node.key) found = true;
    else (n as {children?: SceneNode[]}).children?.forEach(walk);
  };
  walk(state.scene.root);
  if (!found) return undefined;
  const rect = surfaceRect(state);
  return {scene: state.scene, origin: {left: rect.left, top: rect.top}};
}
