/**
    Repaints a chart's scene in a forced-colors palette: text, axes,
    gridlines, and outlines in the palette's text color over its background
    color, hidden legend entries in its gray, the keyboard focus ring and the
    hovered, active, highlighted, or selected marks in its highlight, and the
    series the chart told apart by color told apart by texture (filled marks)
    and dash (lines, and a line legend's swatches).

    @module
*/

import {color as parseColor} from "d3-color";
import type {GroupNode, Paint, Scene, SceneNode} from "@d3plus/render";

import {textureKey} from "../../shapes/textureKey.js";

/** The system colors a forced-colors chart paints with. */
export interface ForcedPalette {
  /** The background (CSS `Canvas`). */
  canvas: string;
  /** Text and outlines (CSS `CanvasText`). */
  canvasText: string;
  /** Hidden legend entries (CSS `GrayText`). */
  grayText: string;
  /** The focus ring, the timeline's selection, and the marks a chart picks out (CSS `Highlight`). */
  highlight: string;
}

/**
    Which texture and dash each series color took, kept across a chart's
    draws so a series keeps its texture when others hide or appear.
*/
export interface ForcedSeriesMemo {
  fills: Map<string, number>;
  strokes: Map<string, number>;
}

/** What `forcedColorsScene` needs beyond the scene. */
export interface ForcedSceneOptions {
  palette: ForcedPalette;
  memo: ForcedSeriesMemo;
  /** The legend's hidden-entry color, painted gray instead of textured. */
  hidden?: string;
  /** The theme's accent (the timeline's selection), painted in highlight. */
  accent?: string;
  /** Paints a background behind the scene when it has none. */
  background?: boolean;
  /** Picks out the hovered, active, highlighted, or selected marks, painted in highlight. */
  emphasized?: (node: SceneNode) => boolean;
}

/** The textures filled series take, in order; the first is a plain outline. */
export const FORCED_TEXTURES: (Record<string, unknown> | null)[] = [
  null,
  {texture: "lines", orientation: ["diagonal"], size: 8},
  {texture: "circles", size: 8, radius: 1.5},
  {texture: "lines", orientation: ["horizontal"], size: 8},
  {texture: "crosses", size: 10},
  {texture: "lines", orientation: ["vertical"], size: 8},
  {texture: "grid", size: 8},
  {texture: "lines", orientation: ["6/8"], size: 8},
  {texture: "waves", size: 10},
  {texture: "lines", orientation: ["diagonal", "6/8"], size: 10},
];

/** The dashes stroked series take, in order; the first is solid. */
export const FORCED_DASHES: number[][] = [
  [],
  [8, 4],
  [2, 3],
  [10, 3, 2, 3],
  [4, 4],
  [12, 3, 3, 3, 3, 3],
  [1, 5],
  [16, 4],
];

/**
    The width a line legend's swatch takes under forced colors: a full
    period of the longest dash (27px) and then some.
*/
export const FORCED_LINE_SWATCH = 32;

/** A fresh, empty series memo. */
export function forcedSeriesMemo(): ForcedSeriesMemo {
  return {fills: new Map(), strokes: new Map()};
}

/** Whether a paint value shows a color (not `none`, transparent, or unset). */
function shows(value: string | undefined): value is string {
  return !!value && value !== "none" && value !== "transparent";
}

/**
    The color a fill stands for: a texture token's background, a gradient's
    first stop, or the color itself, as hex when it parses.
*/
export function paintColor(fill: string): string {
  let raw = fill;
  try {
    if (fill.startsWith("pattern:"))
      raw = String(JSON.parse(fill.slice(8)).background ?? "");
    else if (fill.startsWith("gradient:"))
      raw = String(JSON.parse(fill.slice(9)).stops?.[0]?.color ?? "");
  } catch {
    return fill;
  }
  const c = parseColor(raw);
  return c ? c.formatHex() : raw;
}

/** The position `key` holds in `map`, adding it at the end when new. */
function indexOf(map: Map<string, number>, key: string): number {
  let i = map.get(key);
  if (i === undefined) {
    i = map.size;
    map.set(key, i);
  }
  return i;
}

/**
    The fill token for the `index`th series texture in a palette: the plain
    background for the first, then textures drawn in the text color. A
    `lit` (hovered or active) mark takes the highlight in place of the text
    color, and fills the first solid.
*/
export function forcedTexture(
  index: number,
  palette: ForcedPalette,
  lit = false,
): string {
  const spec = FORCED_TEXTURES[index % FORCED_TEXTURES.length];
  if (!spec) return lit ? palette.highlight : palette.canvas;
  const ink = lit ? palette.highlight : palette.canvasText;
  const key = textureKey(
    {...spec},
    () => palette.canvas,
    () => ink,
    {
      strokeWidth: 1,
    },
  );
  return key ? `pattern:${key}` : palette.canvas;
}

/** The dash for the `index`th stroked series. */
export function forcedDash(index: number): number[] {
  return FORCED_DASHES[index % FORCED_DASHES.length];
}

/** Where a node sits: among the chart's data marks, or its chrome. */
type Zone = "data" | "chrome";

/**
    Groups whose marks stand for series (their axes and backgrounds are
    chrome: a group named for an axis, and any node without a datum).
*/
const DATA_GROUPS = new Set([
  "viz-chart-cells",
  "viz-legend",
  "viz-colorScale",
]);

/**
    A data mark's paint: its series texture or dash, outlined in text color,
    or in highlight while hovered or active.
*/
function dataPaint(node: SceneNode, p: Paint, opts: ForcedSceneOptions): Paint {
  const {palette, memo} = opts;
  const lit = opts.emphasized?.(node) ?? false;
  const ink = lit ? palette.highlight : palette.canvasText;
  const out: Paint = {...p};
  if (shows(p.fill)) {
    const key = paintColor(p.fill);
    const hidden = opts.hidden && key === paintColor(opts.hidden);
    out.fill = hidden
      ? palette.canvas
      : p.fill.startsWith("gradient:")
        ? lit
          ? palette.highlight
          : palette.canvas
        : forcedTexture(indexOf(memo.fills, key), palette, lit);
    out.stroke = hidden ? palette.grayText : ink;
    out.strokeWidth = Math.max(lit ? 2 : 1, p.strokeWidth ?? 0);
    out.strokeOpacity = 1;
  } else if (shows(p.stroke)) {
    out.stroke = ink;
    const ownDash = p.strokeDasharray?.some(v => v > 0);
    if (node.interactive !== false && !ownDash) {
      const dash = forcedDash(indexOf(memo.strokes, paintColor(p.stroke)));
      if (dash.length) out.strokeDasharray = dash;
    }
  }
  return out;
}

/** Whether a node draws part of a legend entry's Line glyph. */
function lineSwatch(node: SceneNode): boolean {
  const datum = node.datum as {shape?: unknown} | undefined;
  return node.interactionGroup === "legend" && datum?.shape === "Line";
}

/**
    A line legend entry's glyph: its stroke drawn as a line in its series'
    dash, and no dot over it.
*/
function lineSwatchNode(
  node: SceneNode,
  p: Paint,
  opts: ForcedSceneOptions,
): SceneNode {
  if (node.type === "circle")
    return {...node, paint: {...p, fill: "none", stroke: "none"}};
  if (node.type !== "rect" || !shows(p.fill)) return node;
  const {palette} = opts;
  const key = paintColor(p.fill);
  const hidden = opts.hidden && key === paintColor(opts.hidden);
  const dash = hidden ? [] : forcedDash(indexOf(opts.memo.strokes, key));
  const lit = opts.emphasized?.(node) ?? false;
  const y = node.y + node.height / 2;
  return {
    type: "line",
    key: `${node.key}::dash`,
    points: [
      [node.x, y],
      [node.x + node.width, y],
    ],
    ...(node.transform ? {transform: node.transform} : {}),
    datum: node.datum,
    ...(node.aria ? {aria: node.aria} : {}),
    interactionGroup: node.interactionGroup,
    paint: {
      stroke: hidden
        ? palette.grayText
        : lit
          ? palette.highlight
          : palette.canvasText,
      strokeWidth: 2,
      ...(dash.length ? {strokeDasharray: dash} : {}),
    },
  };
}

/** A chrome node's paint: backgrounds and text in the palette's pair. */
function chromePaint(
  node: SceneNode,
  p: Paint,
  opts: ForcedSceneOptions,
): Paint {
  const {palette} = opts;
  const key = String(node.key);
  const out: Paint = {...p};
  if (key.startsWith("viz-focus-ring")) {
    out.stroke = palette.highlight;
    return out;
  }
  if (key.startsWith("viz-focus-halo")) {
    out.stroke = palette.canvas;
    return out;
  }
  if (shows(p.fill))
    out.fill =
      key === "viz-background"
        ? palette.canvas
        : opts.accent && paintColor(p.fill) === paintColor(opts.accent)
          ? palette.highlight
          : palette.canvas;
  if (shows(p.stroke)) out.stroke = palette.canvasText;
  return out;
}

/** One node, repainted, with its children (copies; the input is untouched). */
function repaint(
  node: SceneNode,
  zone: Zone,
  opts: ForcedSceneOptions,
): SceneNode {
  if (node.type === "image" || node.type === "htmlOverlay") return node;
  if (node.type === "group") {
    const key = String(node.key);
    const inner: Zone = DATA_GROUPS.has(key)
      ? "data"
      : /axis/i.test(key)
        ? "chrome"
        : zone;
    return {
      ...node,
      children: node.children.map(c => repaint(c, inner, opts)),
    };
  }
  const p = node.paint;
  if (!p) return node;
  if (node.type === "text") {
    const paint: Paint = {...p};
    if (shows(p.fill)) paint.fill = opts.palette.canvasText;
    if (shows(p.stroke) || zone === "data") {
      // Labels over textured marks read over a halo of the background.
      paint.stroke = opts.palette.canvas;
      paint.strokeWidth = p.strokeWidth ?? 3;
      return {...node, paint, halo: true};
    }
    return {...node, paint};
  }
  const mark = zone === "data" && node.datum !== undefined;
  if (mark && lineSwatch(node)) return lineSwatchNode(node, p, opts);
  const paint = mark ? dataPaint(node, p, opts) : chromePaint(node, p, opts);
  return {...node, paint} as SceneNode;
}

/**
    The scene repainted in a forced-colors palette (see the module comment).
    Returns new nodes; the scene passed in is left as it was.
    @param scene The chart's scene.
    @param opts The palette, the chart's series memo, and the colors that
    mean something of their own.
*/
export function forcedColorsScene(
  scene: Scene,
  opts: ForcedSceneOptions,
): Scene {
  const root = repaint(scene.root, "chrome", opts) as GroupNode;
  const painted = root.children.some(c => c.key === "viz-background");
  if (opts.background && !painted)
    root.children = [
      {
        type: "rect",
        key: "viz-background",
        x: 0,
        y: 0,
        width: scene.width,
        height: scene.height,
        interactive: false,
        paint: {fill: opts.palette.canvas},
      },
      ...root.children,
    ];
  return {...scene, root};
}
