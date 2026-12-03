/**
    Keyboard navigation for a legend drawn in a `legendTarget` element: the
    element holds a Tab stop of its own (in page order, where the element
    sits), and it works like an in-chart legend's entries do under the
    chart's keyboard navigation. The arrow keys, Home, and End move between
    entries, each move replayed as the pointer entering it (the chart
    highlights it and shows its tooltip), Enter or Space clicks it (Shift
    with it, as a Shift+click), and Escape leaves it. A focus ring outlines
    the focused entry, and the live region announces it.

    @module
*/

import type {SceneEvent, SceneNode} from "@d3plus/render";

import {focusRingNode} from "../viz/focusRing.js";
import {focusTargets, nextTarget} from "../viz/focusTargets.js";
import type {FocusTarget} from "../viz/focusTargets.js";
import {focusRingStyle, targetLabel} from "../viz/keyboardNav.js";
import {createKeyboardNavHost} from "../viz/keyboardNavHost.js";
import type {KeyboardNavHost} from "../viz/keyboardNavHost.js";
import type {VizInstance} from "../viz/vizTypes.js";

/** The instructions read when the legend gains focus. */
export const LEGEND_KEYS_INSTRUCTIONS =
  "Use arrow keys to move between legend entries, Enter to hide or show one, Shift+Enter to highlight it, and Escape to exit.";

/** The keyboard state of a legend drawn in another element. */
export interface LegendKeysState extends KeyboardNavHost {
  /** The focused entry's `id`, or null. */
  current: string | null;
  /** The entry the replayed pointer is over. */
  hovered: FocusTarget | null;
  /** The legend's scene nodes as last painted (without the ring). */
  nodes: SceneNode[];
  /** The host's DOM listeners, for removal. */
  listeners: [string, EventListener][];
}

/** The parts of the target legend the keys read. */
export interface LegendKeysSurface {
  host: HTMLElement;
  keys?: LegendKeysState;
  /** The painted surface's client rectangle. */
  origin(): {left: number; top: number};
  /** Paints the legend again (to move the focus ring). */
  repaint(): void;
}

/** The legend's entries, in reading order. */
export function legendKeyTargets(nodes: SceneNode[]): FocusTarget[] {
  return focusTargets(nodes).filter(t => t.group === "legend");
}

/** Sends one replayed pointer event over `target` (or a leave) to the chart's legend handlers. */
function send(
  viz: VizInstance,
  surface: LegendKeysSurface,
  type: string,
  target: FocusTarget | null,
  shiftKey = false,
): void {
  const point: [number, number] = target ? [...target.center] : [0, 0];
  const {left, top} = surface.origin();
  const nativeEvent = new MouseEvent(type, {
    clientX: left + point[0],
    clientY: top + point[1],
    shiftKey,
  });
  const pick = target
    ? {node: target.node, datum: target.node.datum, index: target.node.index}
    : null;
  const event: SceneEvent = {type, point, pick, nativeEvent};
  const nav = viz._keyboardNav;
  if (nav) nav.replaying = true;
  try {
    viz._dispatchPick?.(event);
  } finally {
    if (nav) nav.replaying = false;
  }
}

/** Replays the pointer leaving the entry it is over. */
function leave(viz: VizInstance, surface: LegendKeysSurface): void {
  const state = surface.keys;
  if (!state?.hovered) return;
  state.hovered = null;
  send(viz, surface, "mouseleave", null);
}

/** Focuses `target`: announces it, replays the pointer onto it, and moves the ring. */
function focusOn(
  viz: VizInstance,
  surface: LegendKeysSurface,
  target: FocusTarget,
): void {
  const state = surface.keys!;
  const moved = state.hovered?.node.key !== target.node.key;
  state.current = target.id;
  state.live.textContent = targetLabel(viz, target);
  if (moved) {
    leave(viz, surface);
    send(viz, surface, "mouseenter", target);
  }
  send(viz, surface, "mousemove", target);
  state.hovered = target;
  surface.repaint();
}

/** Clears the focused entry: its hover, tooltip, and ring. */
function clearFocus(viz: VizInstance, surface: LegendKeysSurface): void {
  const state = surface.keys;
  if (!state) return;
  const had = state.current !== null;
  state.current = null;
  leave(viz, surface);
  if (had) surface.repaint();
}

/** The keydown handler: arrows, Home/End, Enter/Space, and Escape. */
function onKeydown(
  viz: VizInstance,
  surface: LegendKeysSurface,
  e: Event,
): void {
  const event = e as KeyboardEvent;
  const state = surface.keys;
  if (!state || event.altKey || event.ctrlKey || event.metaKey) return;
  const targets = legendKeyTargets(state.nodes);
  const current = targets.find(t => t.id === state.current) ?? null;
  const arrows: Record<string, "up" | "down" | "left" | "right"> = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
  };
  const {key} = event;
  let next: FocusTarget | null | undefined;
  if (arrows[key]) next = nextTarget(targets, current, arrows[key]);
  else if (key === "Home") next = targets[0] ?? null;
  else if (key === "End") next = targets[targets.length - 1] ?? null;
  if (next !== undefined) {
    event.preventDefault();
    if (next) focusOn(viz, surface, next);
  } else if (current && (key === "Enter" || key === " ")) {
    event.preventDefault();
    send(viz, surface, "click", current, event.shiftKey);
  } else if (current && key === "Escape") {
    event.preventDefault();
    clearFocus(viz, surface);
  }
}

/** Focusing the legend focuses its first entry. */
function onFocus(viz: VizInstance, surface: LegendKeysSurface): void {
  const state = surface.keys;
  if (!state || state.current) return;
  const first = legendKeyTargets(state.nodes)[0];
  if (first) focusOn(viz, surface, first);
}

/** Removes the legend's Tab stop and its listeners. */
export function teardownLegendKeys(surface: LegendKeysSurface): void {
  const state = surface.keys;
  if (!state) return;
  surface.keys = undefined;
  for (const [type, fn] of state.listeners)
    state.host.removeEventListener(type, fn);
  state.host.remove();
}

/**
    Brings the legend's Tab stop in line with the chart after a paint:
    creates it (or removes it under `keyboardNav(false)`, or with no
    entries), names it, and keeps the legend's scene nodes for the keys.
    @param viz The chart.
    @param surface The target legend.
    @param nodes The legend's scene nodes, as painted.
*/
export function syncLegendKeys(
  viz: VizInstance,
  surface: LegendKeysSurface,
  nodes: SceneNode[],
): void {
  if (!viz.schema.keyboardNav || !legendKeyTargets(nodes).length) {
    teardownLegendKeys(surface);
    return;
  }
  if (!surface.keys) {
    const host = createKeyboardNavHost(surface.host, `${viz._uuid}-legend`);
    const state: LegendKeysState = {
      ...host,
      current: null,
      hovered: null,
      nodes,
      listeners: [],
    };
    surface.keys = state;
    state.listeners = [
      ["keydown", (e: Event) => onKeydown(viz, surface, e)],
      ["focus", () => onFocus(viz, surface)],
      ["blur", () => clearFocus(viz, surface)],
    ];
    for (const [type, fn] of state.listeners)
      state.host.addEventListener(type, fn);
  }
  const state = surface.keys;
  state.nodes = nodes;
  const t = (s: string): string => viz.schema.translate(s);
  Object.assign(state.host.style, {
    top: "0px",
    left: "0px",
    width: "100%",
    height: "100%",
  });
  state.host.setAttribute("aria-label", t("Legend"));
  state.host.setAttribute("aria-roledescription", t("interactive legend"));
  state.host.setAttribute("aria-describedby", state.desc.id);
  state.desc.textContent = t(LEGEND_KEYS_INSTRUCTIONS);
  if (
    state.current &&
    !legendKeyTargets(nodes).some(x => x.id === state.current)
  )
    state.current = null;
}

/**
    The focus ring for the target legend's scene, outlining the focused
    entry, or null when no entry has focus.
    @param viz The chart.
    @param surface The target legend.
    @param nodes The legend's scene nodes.
*/
export function legendFocusRing(
  viz: VizInstance,
  surface: LegendKeysSurface,
  nodes: SceneNode[],
): SceneNode | null {
  const id = surface.keys?.current;
  if (!id) return null;
  const target = legendKeyTargets(nodes).find(t => t.id === id);
  return target ? focusRingNode(target, focusRingStyle(viz, target)) : null;
}
