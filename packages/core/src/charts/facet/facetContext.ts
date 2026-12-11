/**
    Small multiples' faded context (`facetConfig.context`): each panel draws
    the other panels' data marks behind its own, in one neutral color at a
    low opacity, so it reads against the whole; bars, boxes, and areas draw
    as thin outlines in a solid light tint, so where they overlap they never
    build up darker. The faded marks are inert: no hover, tooltips, keyboard
    focus, or labels.

    A chart opts in by leaving an empty group keyed `FACET_CONTEXT_KEY`
    where the context belongs among its nodes (see `facetContextSlot`); the
    Plot family leaves it above its grid lines and below its marks. Once
    every panel has drawn, `fillFacetContext` fills each panel's group with
    the other panels' marks, moved so their plot areas line up, for panels
    sharing scales whose plot areas are the same size and that show the
    same axis domains (a zoom window shows in each panel alike).

    @module
*/
import type {SceneNode} from "@d3plus/render";
import {rgb} from "d3-color";
import {interpolateRgb} from "d3-interpolate";

import {themeLight} from "../../utils/theme.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {resolveFacetContext} from "./facetConfig.js";
import type {FacetConfig} from "./facetConfig.js";
import {prefixKeys} from "./facetScene.js";

/** Key of the group a panel draws the other panels' faded marks into. */
export const FACET_CONTEXT_KEY = "facet-context";

/** The node types that draw data marks. */
const MARK_TYPES = new Set(["rect", "circle", "line", "area", "path"]);

/** Chart chrome that carries data but isn't a mark: axes, grid lines, and marginal strips. */
const CHROME_KEY = /^(plot-(x|x2|y|y2)-axis|marginal-)/;

/** The marks that draw as outlines: their fills would build up where they overlap. */
const OUTLINED = new Set(["Bar", "Box", "Area"]);

/**
    The faded marks' look: lines and points in `color` at `opacity`,
    outlined marks in the solid `outline`, or, with `filled`, every mark
    filled like a point.
*/
export interface ContextPaint {
  color: string;
  opacity: number;
  outline?: string;
  filled?: boolean;
}

/**
    The solid tint outlined context marks draw in: the context color mixed
    into the background, as far as twice the context's opacity takes it, so
    a thin line reads as faintly as a faded fill.
    @param color The context color.
    @param background The chart's background.
    @param opacity The context's opacity.
*/
export function contextOutline(
  color: string,
  background: string,
  opacity: number,
): string {
  // A see-through background mixes as the light theme's.
  const bg = rgb(background);
  const base =
    bg.displayable() && bg.opacity >= 1 ? background : themeLight.background;
  return interpolateRgb(base, color)(Math.min(1, opacity * 2));
}

/** A drawn panel, as `fillFacetContext` reads it. */
export interface ContextPanel {
  key: string;
  /** The panel's own chart nodes, before key prefixing. */
  scene: SceneNode[];
  /** The panel's plot area, in its chart transform's space. */
  plotArea?: {x: number; y: number; width: number; height: number};
  /** Chart state the panel captured: a Plot's drawn axis domains (`_plotAxisDomains`). */
  state?: Record<string, unknown>;
}

/**
    The empty group a panel's chart leaves for the context, while a small
    multiples panel draws with `facetConfig.context` on; else nothing.
    @param viz The chart.
*/
export function facetContextSlot(viz: VizInstance): SceneNode[] {
  const config = viz.schema.facetConfig as FacetConfig | undefined;
  return viz._facetStep === "panel" && resolveFacetContext(config?.context)
    ? [{type: "group", key: FACET_CONTEXT_KEY, children: []}]
    : [];
}

/** A copy of `node` with nothing to hover, focus, or announce. */
function inert<T extends SceneNode>(node: T): T {
  const next = {...node, interactive: false};
  for (const k of [
    "datum",
    "index",
    "id",
    "interactionPoints",
    "interactionGroup",
    "hoverMatch",
    "hoverKeys",
    "hoverPaint",
    "owners",
    "aria",
    "hit",
    "shapeType",
  ])
    delete (next as unknown as Record<string, unknown>)[k];
  return next;
}

/** A color that paints: set, and not `"none"` or transparent. */
const paints = (value: string | undefined): boolean =>
  !!value && value !== "none" && value !== "transparent";

/**
    A panel's data marks, faded and inert: its shapes that carry a datum,
    in their groups (clips and transforms kept), without its axes, grid
    lines, marginal strips, labels, or hit areas.
    @param nodes The panel's chart nodes.
    @param paint The faded marks' color and opacity.
*/
export function contextMarks(
  nodes: SceneNode[],
  paint: ContextPaint,
): SceneNode[] {
  const out: SceneNode[] = [];
  for (const node of nodes) {
    const key = String(node.key);
    if (
      key.endsWith("::hit") ||
      key === FACET_CONTEXT_KEY ||
      CHROME_KEY.test(key) ||
      node.interactionGroup === "axis"
    )
      continue;
    if (node.type === "group") {
      const children = contextMarks(node.children, paint);
      if (children.length) out.push({...inert(node), children});
      continue;
    }
    if (!MARK_TYPES.has(node.type) || node.datum === undefined) continue;
    const p = node.paint ?? {};
    const shape = (node as {shapeType?: string}).shapeType;
    if (!paint.filled && (shape ? OUTLINED.has(shape) : node.type === "rect")) {
      out.push({
        ...inert(node),
        paint: {
          fill: "none",
          stroke: paint.outline ?? paint.color,
          strokeWidth: 1,
        },
      } as SceneNode);
      continue;
    }
    out.push({
      ...inert(node),
      paint: {
        ...p,
        fill: paints(p.fill) ? paint.color : p.fill,
        stroke: paints(p.stroke) ? paint.color : p.stroke,
        opacity: (p.opacity ?? 1) * paint.opacity,
      },
    } as SceneNode);
  }
  return out;
}

/** The node keyed `key` among `nodes`, at any depth. */
function findNode(nodes: SceneNode[], key: string): SceneNode | undefined {
  for (const node of nodes) {
    if (node.key === key) return node;
    if (node.type === "group") {
      const found = findNode(node.children, key);
      if (found) return found;
    }
  }
  return undefined;
}

/** Whether two plot areas are the same size, so one's marks line up in the other. */
const samePlot = (
  a: NonNullable<ContextPanel["plotArea"]>,
  b: NonNullable<ContextPanel["plotArea"]>,
): boolean =>
  Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;

/** The axis domains a panel drew, as text that matches when they do. */
const domainsOf = (panel: ContextPanel): string =>
  JSON.stringify(panel.state?._plotAxisDomains ?? null);

/**
    Fills each panel's context group in the composed small-multiples scene
    with the other panels' faded marks, moved onto its plot area.
    @param viz The chart.
    @param composed The composed panels (their keys prefixed by panel).
    @param panels The drawn panels, in order.
    @param shared Whether the panels share scales: panels that fit their
    own draw no context, as their marks read on different scales.
*/
export function fillFacetContext(
  viz: VizInstance,
  composed: SceneNode[],
  panels: ContextPanel[],
  shared: boolean,
): void {
  const config = viz.schema.facetConfig as FacetConfig | undefined;
  const context = resolveFacetContext(config?.context);
  if (!context || !shared) return;
  const color = context.color ?? viz._theme?.context ?? themeLight.context;
  const background = viz._theme?.background ?? themeLight.background;
  const paint = {
    color,
    opacity: context.opacity,
    outline: contextOutline(color, background, context.opacity),
  };
  const marks = panels.map(p => contextMarks(p.scene, paint));
  const domains = panels.map(domainsOf);
  panels.forEach((panel, i) => {
    const slot = findNode(composed, `${panel.key}/${FACET_CONTEXT_KEY}`);
    const area = panel.plotArea;
    if (!slot || slot.type !== "group" || !area) return;
    slot.children = panels.flatMap((other, j): SceneNode[] => {
      const from = other.plotArea;
      if (j === i || !marks[j].length || !from || !samePlot(area, from))
        return [];
      // Marks drawn over other domains wouldn't line up.
      if (domains[j] !== domains[i]) return [];
      const key = `${panel.key}/${FACET_CONTEXT_KEY}/${other.key}`;
      return [
        {
          type: "group",
          key,
          transform: {x: area.x - from.x, y: area.y - from.y},
          interactive: false,
          children: prefixKeys(marks[j], key),
        },
      ];
    });
  });
}
