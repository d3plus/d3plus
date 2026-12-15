/**
    Under a high-contrast theme, every label in a chart's scene reads in pure
    black or white: a text color that isn't (one a user's `fontColor` set,
    say) becomes whichever of the two contrasts more with what it sits on.
    The theme's own colors and quiet grays that clear 7:1 are left as they
    are.

    @module
*/

import {color as parseColor, type RGBColor} from "d3-color";
import {polygonContains} from "d3-polygon";

import {path2polygon} from "@d3plus/math";
import type {Scene, SceneNode, TextNode, Transform} from "@d3plus/render";

import {MUTED_CONTRAST, textOn, type InkHost} from "../../utils/markInk.js";
import type {ResolvedTheme} from "../../utils/theme.js";
import {contrastBetween} from "../../utils/themeHighContrastColors.js";
import {mapBox, mapper, ownBoxes} from "../features/sceneBounds.js";

type Point = [number, number];

/** A filled shape a label may sit on, in scene coordinates. */
interface Backdrop {
  polygon: Point[];
  fill: string;
}

/** A label to recolor, and the shapes painted before it. */
interface Candidate {
  node: TextNode;
  chain: Transform[];
  below: number;
}

/** A CSS color as `#rrggbb`, or nothing when it isn't a plain color. */
function hex(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const c = parseColor(value);
  return c ? (c.rgb() as RGBColor).formatHex() : undefined;
}

/** Every color a theme names, as `#rrggbb`. */
export function themeColors(theme: ResolvedTheme): Set<string> {
  const out = new Set<string>(["#000000", "#ffffff"]);
  const add = (value: unknown): void => {
    if (value && typeof value === "object") Object.values(value).forEach(add);
    else {
      const h = hex(value);
      if (h) out.add(h);
    }
  };
  add(theme);
  return out;
}

/** Whether a color is a gray (its channels within a step of each other). */
function isGray(value: string): boolean {
  const {r, g, b} = parseColor(value)!.rgb();
  return Math.max(r, g, b) - Math.min(r, g, b) <= 1;
}

/** The share of a node's fill that shows. */
function alpha(node: SceneNode): number {
  const p = node.paint ?? {};
  return (p.fillOpacity ?? 1) * (p.opacity ?? 1);
}

/** A node's own outline, before its transforms. */
function outline(node: SceneNode): Point[] {
  switch (node.type) {
    case "rect": {
      const {x, y, width: w, height: h} = node;
      return [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];
    }
    case "circle":
      return Array.from({length: 24}, (_, k): Point => {
        const a = (k / 24) * Math.PI * 2;
        return [node.cx + node.r * Math.cos(a), node.cy + node.r * Math.sin(a)];
      });
    case "path":
      return path2polygon(node.d, 4) as Point[];
    case "area":
      return [...node.topline, ...[...node.baseline].reverse()];
    default:
      return [];
  }
}

/** A filled node as a backdrop, when its fill is a solid color that mostly shows. */
function backdrop(node: SceneNode, chain: Transform[]): Backdrop | null {
  if (node.type === "text" || String(node.key).endsWith("::hit")) return null;
  const fill = hex(node.paint?.fill);
  if (!fill || alpha(node) < 0.5) return null;
  const map = mapper(chain);
  const polygon = outline(node).map(map);
  return polygon.length > 2 ? {polygon, fill} : null;
}

/** A label's middle, in scene coordinates. */
function middle(node: TextNode, chain: Transform[]): Point | null {
  const boxes = ownBoxes(node).map(b => mapBox(b, mapper(chain)));
  if (!boxes.length) return null;
  const x0 = Math.min(...boxes.map(b => b.x)),
    y0 = Math.min(...boxes.map(b => b.y)),
    x1 = Math.max(...boxes.map(b => b.x + b.width)),
    y1 = Math.max(...boxes.map(b => b.y + b.height));
  return [(x0 + x1) / 2, (y0 + y1) / 2];
}

/** The fill a label sits on: the last backdrop painted under its middle, else the theme's background. */
function behind(
  c: Candidate,
  backdrops: Backdrop[],
  theme: ResolvedTheme,
): string {
  const p = middle(c.node, c.chain);
  if (p)
    for (let k = c.below - 1; k >= 0; k--)
      if (polygonContains(backdrops[k].polygon, p)) return backdrops[k].fill;
  return theme.background;
}

/**
    The color a label keeps under high contrast: its own when it's pure, one
    of the theme's, or a gray clearing `MUTED_CONTRAST` against what it sits on,
    and otherwise pure black or white, whichever contrasts more with that.
    @param host The chart.
    @param fill The label's color.
    @param background What it sits on.
    @param kept The theme's colors (see `themeColors`).
*/
export function highContrastFill(
  host: InkHost,
  fill: string,
  background: string,
  kept: Set<string>,
): string {
  const h = hex(fill);
  if (!h || kept.has(h)) return fill;
  if (isGray(h) && contrastBetween(h, background) >= MUTED_CONTRAST)
    return fill;
  return textOn(host, background);
}

/** Collects, in paint order, the backdrops and the labels that may need recoloring. */
function collect(
  root: SceneNode,
  kept: Set<string>,
): {backdrops: Backdrop[]; candidates: Candidate[]} {
  const backdrops: Backdrop[] = [];
  const candidates: Candidate[] = [];
  const walk = (node: SceneNode, chain: Transform[]): void => {
    const next = node.transform ? [...chain, node.transform] : chain;
    if (node.type === "group") {
      node.children.forEach(c => walk(c, next));
      return;
    }
    if (node.type === "text") {
      const h = hex(node.paint?.fill);
      if (h && !kept.has(h))
        candidates.push({node, chain: next, below: backdrops.length});
      return;
    }
    const b = backdrop(node, next);
    if (b) backdrops.push(b);
  };
  walk(root, []);
  return {backdrops, candidates};
}

/** The scene with the given text nodes recolored (copies along the way). */
function recolor(node: SceneNode, fills: Map<TextNode, string>): SceneNode {
  if (node.type === "group")
    return {...node, children: node.children.map(c => recolor(c, fills))};
  if (node.type === "text" && fills.has(node))
    return {...node, paint: {...node.paint, fill: fills.get(node)}};
  return node;
}

/**
    A chart's scene with every label in pure black or white under a
    high-contrast theme (see the module comment); the scene itself, untouched,
    under any other theme.
    @param host The chart.
    @param scene Its scene.
*/
export function highContrastText(host: InkHost, scene: Scene): Scene {
  const theme = host._theme;
  if (!theme?.highContrast) return scene;
  const kept = themeColors(theme);
  const {backdrops, candidates} = collect(scene.root, kept);
  const fills = new Map<TextNode, string>();
  for (const c of candidates) {
    const fill = c.node.paint!.fill!;
    const next = highContrastFill(
      host,
      fill,
      behind(c, backdrops, theme),
      kept,
    );
    if (next !== fill) fills.set(c.node, next);
  }
  if (!fills.size) return scene;
  return {...scene, root: recolor(scene.root, fills) as Scene["root"]};
}
