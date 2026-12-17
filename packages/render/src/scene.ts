import {lineLeft} from "./textAlign.js";
import {pathTextBoxes} from "./textPath.js";

/** A data row carried on a scene node, for event handlers and hit-testing. */
export interface DataPoint {
  [key: string]: string | number | boolean | DataPoint;
}

/**
    @type CurveName
    The name of a curve interpolator (e.g. "linear", "catmullRom", "stepAfter").
    A backend resolves the name to a concrete d3-shape curve factory at draw time,
    so the scene stays serializable and free of function references.
*/
export type CurveName = string;

/**
    A fully-resolved paint description. No accessor functions survive into a scene —
    every value here is a concrete primitive computed during scene construction,
    which is what lets a backend paint without re-running data accessors.
*/
export interface Paint {
  /**
      Resolved color, or a serializable special-fill token a backend
      materializes: `pattern:<json>` for a textures.js texture, or
      `gradient:<json>` for a {@link SceneGradient}. Tokens keep the scene
      free of `url(#…)` references that only resolve against one SVG document.
  */
  fill?: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  /** Normalized to numbers (the SVG Shape stores this as a string). */
  strokeDasharray?: number[];
  strokeLinecap?: "butt" | "round" | "square";
  vectorEffect?: "none" | "non-scaling-stroke";
  shapeRendering?: string;
  /** Node-level alpha. Hover/active dimming is expressed here, not via DOM surgery. */
  opacity?: number;
}

/**
    A 2D affine transform, replacing the SVG transform string that
    Shape._applyTransform builds today. Uniform scale only, matching Shape._scale.
*/
export interface Transform {
  x?: number;
  y?: number;
  scale?: number;
  /** Rotation in degrees. */
  rotate?: number;
  rotateAnchor?: [number, number];
}

/**
    A resolved, serializable gradient fill, encoded into `Paint.fill` as the
    token `gradient:<json>` (the same scheme as the `pattern:<json>` texture
    token). Coordinates are in objectBoundingBox units (0–1), so a backend
    scales the gradient to the painted node's bounds: the SVG backend maps
    them straight onto a `<linearGradient>` (whose default `gradientUnits` is
    already objectBoundingBox); the Canvas backend multiplies them by the
    node's bounding box to build a `CanvasGradient`.
*/
export interface SceneGradient {
  type: "linear";
  /**
      Coordinate space for `from`/`to`. Default (omitted) is objectBoundingBox
      (0–1, scaled to the node's bounds). `"userSpaceOnUse"` treats them as
      absolute scene coordinates — used by motion trails so the gradient stays
      put as the path's bounding box grows, instead of remapping (and snapping),
      and by marks colored by their values. On a node, they are the node's own
      coordinates (inside its `transform`), so the SVG backend keeps one
      `<linearGradient>` per node and paint, rewritten as the node's gradient
      changes from draw to draw.
  */
  units?: "userSpaceOnUse";
  /** Start point — objectBoundingBox units (0–1), or absolute for userSpaceOnUse. */
  from: [number, number];
  /** End point — objectBoundingBox units (0–1), or absolute for userSpaceOnUse. */
  to: [number, number];
  /** Color stops; `offset` in 0–1, sorted ascending. */
  stops: {offset: number; color: string}[];
}

/** Encodes a {@link SceneGradient} as a `gradient:<json>` `Paint.fill` token. */
export function gradientToken(g: SceneGradient): string {
  return `gradient:${JSON.stringify(g)}`;
}

/** Decodes a `gradient:<json>` token, or returns null if `fill` is not one. */
export function parseGradient(fill?: string): SceneGradient | null {
  if (!fill || !fill.startsWith("gradient:")) return null;
  try {
    return JSON.parse(fill.slice("gradient:".length)) as SceneGradient;
  } catch {
    return null;
  }
}

/**
    @type FontStyle
    The slant of a font face.
*/
export type FontStyle = "normal" | "italic";

/**
    Resolved font metrics for a TextNode. Text is laid out (wrapped, positioned)
    during scene construction, so backends only paint pre-computed lines.
*/
export interface FontSpec {
  family?: string;
  size?: number;
  weight?: number | string;
  style?: FontStyle;
  anchor?: "start" | "middle" | "end";
  baseline?: "alphabetic" | "middle" | "hanging";
  /** Writing direction; SVG maps this to the `dir` attribute. */
  dir?: "ltr" | "rtl";
}

/**
    An inline span within a TextLine with optional per-run style overrides
    (e.g. bold/italic produced by HTML markup in TextBox). Backends emit
    nested <tspan>s for SVG or weight-aware paints for Canvas.
*/
export interface TextRun {
  text: string;
  /**
      Positions the run on its own: its x is read like a line's, with the
      node's anchor and direction (justified text places each word this way).
      A run without one follows the run before it.
  */
  x?: number;
  style?: {
    weight?: number | string;
    style?: FontStyle;
  };
}

/**
    @type ClipShape
    A clipping region for a GroupNode. SVG maps this to a <clipPath>;
    Canvas maps it to ctx.clip().
*/
export type ClipShape =
  | {type: "rect"; x: number; y: number; width: number; height: number}
  | {type: "path"; d: string};

/**
    @type HitShape
    An optional explicit hit-test geometry that overrides a node's drawn geometry,
    replacing the invisible hit-area rects/paths used by the SVG Shape today.
*/
export type HitShape =
  | {type: "rect"; x: number; y: number; width: number; height: number}
  | {type: "circle"; cx: number; cy: number; r: number}
  | {type: "path"; d: string};

/**
    A plain geometry box used by the drill-morph enter/exit override
    (`DrawOptions.enterFrom`/`exitTo`): flip-eligible entering/exiting nodes
    collapse to/from this box instead of their own degenerate center.
*/
export interface TransitionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
    Accessibility metadata. The SVG backend applies these as role/aria-label
    attributes; the Canvas backend has no per-node DOM and ignores them.
*/
export interface AriaSpec {
  role?: string;
  label?: string;
  hidden?: boolean;
}

/**
    One point of a multi-point shape (Line/Area): its position in pre-zoom
    content space and the source datum it came from.
*/
export interface InteractionPoint {
  x: number;
  y: number;
  datum: DataPoint;
  index: number;
}

/**
    A composite shape (Box, Whisker) that drew a scene node through one of its
    inner shapes, and the datum and index it drew that part from.
*/
export interface ShapeOwner {
  /** The composite shape's type, as `"click.<shapeType>"` handlers name it. */
  shapeType: string;
  /** The composite's own datum for this part (a Box's box record). */
  datum: DataPoint;
  /** The datum's position in the composite's data. */
  index: number;
}

/**
    Fields shared by every scene node.
*/
export interface NodeBase {
  /** Stable identity for enter/update/exit diffing and tween pairing (= Shape._id). */
  key: string | number;
  /**
      An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct
      from `key` (a renderer-only identity for diffing) so callers can address a
      mounted element from outside the scene graph.
  */
  id?: string;
  /** The original (unwrapped) datum, carried for interaction callbacks — not for drawing. */
  datum?: DataPoint;
  index?: number;
  /**
      For a multi-point shape (Line/Area), the per-point positions in pre-zoom
      content space paired with each point's source datum. Lets the pointer
      bridge resolve which point is nearest the cursor (e.g. for a series
      tooltip) instead of always reporting the whole-series aggregate.
      Interaction metadata only — backends never read it for drawing.
  */
  interactionPoints?: InteractionPoint[];
  /**
      The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …),
      carried so pointer handlers can route shape-class-scoped events
      (`"click.Bar"`) without reconstructing the source shape. Interaction
      metadata only — backends never read it for drawing.
  */
  shapeType?: string;
  /**
      The composite shapes this node was drawn as part of, innermost first. A
      Box draws its parts through inner shapes, so its whisker line carries
      `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType:
      "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped
      handlers (`"click.Box"`) with that owner's datum. Interaction metadata
      only — backends never read it for drawing.
  */
  owners?: ShapeOwner[];
  /**
      The chart-level interactive component this node belongs to ("legend"),
      stamped by Viz.toScene so the pointer bridge can route component-scoped
      handlers on every backend — including Canvas, where there is no per-shape
      DOM to walk. Interaction metadata only — backends never read it for drawing.
  */
  interactionGroup?: string;
  /**
      The value a chrome label stands for, such as a discrete axis tick:
      while marks are hovered (or active, or highlighted), the label keeps
      full opacity when a matched mark's datum, or a datum it wraps, has
      `field` equal to `value`, and dims with the other marks otherwise.
      Interaction metadata only — backends never read it for drawing.
  */
  hoverMatch?: {field: string; value: unknown};
  /**
      The rows of the marks an annotation node is about: while marks are
      hovered (or active, highlighted, or selected), the node keeps full
      opacity when one of these rows is matched, and fades with the other
      marks otherwise. Interaction metadata only — backends never read it
      for drawing.
  */
  fadeWith?: {row: DataPoint; i: number}[];
  /**
      The opacity a `fadeWith` node fades to, in place of the chart's own
      dimming or graying: the same under every kind of interaction.
      Interaction metadata only.
  */
  fadeOpacity?: number;
  /**
      Values a mark stands for beyond its datum, keyed by field, that
      `hoverMatch` labels match as if the datum held them (a polar wedge's
      slot). Interaction metadata only — backends never read it for drawing.
  */
  hoverKeys?: Record<string, unknown>;
  /**
      Paint laid over the node's own while its datum is hovered, as a
      bar's hit area shows its slot as a band. Interaction metadata only:
      the chart applies it before the scene reaches a backend.
  */
  hoverPaint?: Paint;
  paint?: Paint;
  transform?: Transform;
  /**
      When false, hit-testing ignores the node and the pointer passes through
      to whatever is painted beneath it. On a group this covers everything
      inside it, on both backends (SVG writes `pointer-events: none`, which
      the group's contents inherit): a child's own `interactive: true` does
      not opt it back in.
  */
  interactive?: boolean;
  hit?: HitShape;
  aria?: AriaSpec;
  /** Z-order within the parent group; stable sort key replacing DOM append order. */
  z?: number;
  /**
      Keeps the node over its raised (hovered, active or highlighted)
      siblings, as a label drawn outside its shape stays over every shape.
      Interaction metadata only — backends never read it for drawing.
  */
  aboveRaised?: boolean;
  /**
      Hint for the animate layer to draw a motion trail (a tapering cone that
      fades from the mark's color at its current position to transparent at its
      previous one) as it moves between frames — e.g. points sliding
      year-to-year on Timeline play. Honored for point (circle) and rect marks.
  */
  trail?: boolean;
  /**
      How many past moves the trail keeps visible (a persistent trail). `0`/unset
      is the default ephemeral trail (only the current move, fading out on
      arrival). A number keeps that many step-segments, fading older ones to
      transparent; `true` keeps a long slowly-fading tail. The animate layer
      chains each segment's cone geometry and gradient so the path curves and
      fades continuously through the mark's history.
  */
  trailPersist?: number | boolean;
  /**
      Explicit bounding box for an objectBoundingBox gradient fill on a node the
      Canvas backend can't measure geometrically (a `path`). The SVG backend
      derives the box from the element automatically; Canvas reads this instead
      of parsing `d`. Used by motion-trail cones.
  */
  gradientBounds?: {x: number; y: number; w: number; h: number};
  /**
      A radial node's angular range in radians (currently only Pie/Donut
      wedges). Interaction metadata only — backends never read it for
      drawing. Lets the drill-down morph's click capture (chart-agnostic)
      carry the clicked node's angular position through to the next draw,
      where the same chart that emitted it (the only place with an arc
      generator) can build a geometrically real entering-wedge start shape
      confined within it (see `PathNode.flipFromArc`).
  */
  startAngle?: number;
  endAngle?: number;
  /**
      When this node enters, the share of the transition it animates over,
      instead of the whole: it holds its enter start until `start`, then
      animates to its target over `[start, end]`. Both are shares (0–1) of the
      transition's eased progress, so nodes given consecutive windows enter
      one after another within the draw's one duration. Ignored when the
      node is updating or exiting. See `enterWindowProgress`.
  */
  enterWindow?: EnterWindow;
}

/** The share of a transition's eased progress (0–1) an entering node animates over. See `NodeBase.enterWindow`. */
export interface EnterWindow {
  start: number;
  end: number;
}

export interface RectNode extends NodeBase {
  type: "rect";
  x: number;
  y: number;
  width: number;
  height: number;
  rx?: number;
  ry?: number;
  /**
      Where this rect starts whenever it enters: the chart's own collapsed
      start (e.g. an Icicle rect growing back in from an edge on zoom-out). It
      grows from there at its own opacity instead of fading in where it lands.
  */
  enterRect?: {x: number; y: number; width: number; height: number};
}

export interface CircleNode extends NodeBase {
  type: "circle";
  cx: number;
  cy: number;
  r: number;
}

export interface LineNode extends NodeBase {
  type: "line";
  points: [number, number][];
  curve?: CurveName;
}

export interface AreaNode extends NodeBase {
  type: "area";
  topline: [number, number][];
  baseline: [number, number][];
  curve?: CurveName;
}

/**
    The polar parameters a Pie/Donut wedge's `d` was (or should be) built
    from. Carrying these as plain numbers — not just the pre-serialized `d`
    string — lets the animate layer interpolate a wedge geometrically (lerp
    each number, rebuild `d` every frame via the real arc generator) instead
    of morphing the `d` STRING itself: a generic point-resampling path
    interpolator has no notion of "arc", so between two differently-curved
    paths it visibly bulges/pinches the radius partway through the
    transition. `@d3plus/render` depends on d3-shape already (every backend
    ships it for Path/Geomap), so this is a pure-geometry utility, not a
    chart-specific one.
*/
export interface ArcGeometry {
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  padAngle?: number;
}

/**
    The keyed points a line or area path's `d` is drawn through, in the
    path's own (transform-local) space. See `PathNode.series`.
*/
export interface PathSeries {
  /** Each point's stable key (such as its x value), in drawing order. */
  keys: (string | number)[];
  /** The line's points, or an area's top edge. */
  top: [number, number][];
  /** An area's base edge, point for point with `top`; absent for a line. */
  base?: [number, number][];
  /** The curve the path is drawn with (see `curveFor`). */
  curve?: CurveName;
}

/** Pre-serialized SVG path data (the Path shape, Geomap, d3-geo output). */
export interface PathNode extends NodeBase {
  type: "path";
  d: string;
  /**
      The keyed points `d` is the line (or, with a `base`, the area) through.
      When a path's previous and next draws both carry one, it tweens point
      by point by key: a kept point slides to its new place, a new point
      grows out of its nearest kept neighbor, and a dropped point folds into
      its nearest kept neighbor, with `d` rebuilt from the points each
      frame. Streaming data then slides along instead of morphing.
  */
  series?: PathSeries;
  /**
      What hover and active emphasis change on this path beyond the thicker,
      darker stroke every emphasized mark takes: the `d` it is drawn with
      under each (an edge cut back inside its larger arrowheads, an
      arrowhead grown with its edge's stroke), and whether it is a filled
      glyph (an arrowhead) whose fill darkens instead of gaining an outline.
      Interaction metadata only — backends never read it for drawing.
  */
  emphasis?: {
    d?: {hover?: string; active?: string};
    fill?: boolean;
  };
  /** This wedge's own current polar parameters (Pie/Donut only) — see {@link ArcGeometry}. */
  arc?: ArcGeometry;
  /**
      Tweens a change of `d` as a polygon morph (see `morphPathD`): the
      rings of the old and new outlines are paired and resampled, so a
      region's outline turns into a circle or square and back without
      folding over itself. Read from the new node.
  */
  morph?: boolean;
  /**
      A chart-computed override for the drill-morph enter start (see
      `collapseTo`'s `shapeType: "Pie"` case): this wedge's real polar
      parameters, already confined to the clicked parent's angular range at
      full final radius — interpolated numerically against `arc` (angle by
      angle, exact radius throughout) instead of `collapseTo`'s generic
      shared-transform fallback, since only the chart that owns the arc
      generator can construct a geometrically real "narrower slice of the
      same arc" shape.
  */
  flipFromArc?: ArcGeometry;
  /**
      The drill-UP counterpart of `flipFromArc`, for the reappearing parent
      wedge a Back click's reunion resolved (`DrawOptions.reunionEnterKey`):
      a full circle (startAngle 0, endAngle a full turn) at this wedge's own
      real radii — "instantly" showing the full layout its children
      currently occupy (a filled-in ring/disc, matching how a Treemap
      reunion parent starts at the FULL body rect its children occupied),
      then animating the angles down to its own real slice. Interpolated
      numerically against `arc`, same as `flipFromArc`.
  */
  reunionFromArc?: ArcGeometry;
  /**
      The full angular range this wedge's ring spans (Pie/Donut only), when it
      isn't one turn from 12 o'clock: a wedge entering or exiting without a
      drill grows from, or shrinks into, whichever end of it is nearer.
  */
  sweep?: {startAngle: number; endAngle: number};
  /**
      Where this wedge starts whenever it enters: the chart's own collapsed
      start (e.g. a Sunburst arc sweeping back in from 0 or 2π on zoom-out).
      It grows from there at its own opacity, interpolated numerically against
      `arc`, instead of fading in where it lands.
  */
  enterArc?: ArcGeometry;
  /**
      Where this path starts whenever it enters: the chart's own collapsed
      `d` (e.g. a Violin's outline flattened onto its center line), with the
      same commands and point count as `d` so it morphs point by point. It
      grows from there at its own opacity instead of fading in where it lands.
      An `"Area"` path also sinks back onto it as it exits.
  */
  enterD?: string;
}

export interface ImageNode extends NodeBase {
  type: "image";
  x: number;
  y: number;
  width: number;
  height: number;
  href: string;
  /**
      SVG `preserveAspectRatio` value controlling how the image fits its
      `width`×`height` box: `none` stretches it, and an alignment
      (`xMinYMin` … `xMaxYMax`) with `meet` (CSS `contain`, the default) or
      `slice` (CSS `cover`) places it. Passed straight through by the SVG
      backend; the Canvas backend reads it the same way (see
      `parsePreserveAspectRatio`). Omitted or invalid = the SVG default,
      `xMidYMid meet`.
  */
  preserveAspectRatio?: string;
}

/** A single laid-out line of text within a TextNode. */
export interface TextLine {
  text: string;
  x: number;
  y: number;
  width: number;
  /** Optional inline runs with style overrides (bold/italic from HTML markup). */
  runs?: TextRun[];
}

/**
    The path a text node's line follows (an SVG `<textPath>`). The line's `x`
    is then its distance along the path, read with the node's anchor and
    direction, and its `y` is unused: the baseline sits on the path.
*/
export interface TextPath {
  /** The path's `d`, in the node's local coordinates. */
  d: string;
  /**
      Which side of the path the text sits on, read in the path's direction:
      `"left"` (the default) follows the path as drawn, and `"right"` follows
      it backwards, so the text sits on its other side.
  */
  side?: "left" | "right";
}

export interface TextNode extends NodeBase {
  type: "text";
  x: number;
  y: number;
  /** Pre-wrapped, pre-positioned lines — backends do not re-measure or re-wrap. */
  lines: TextLine[];
  font: FontSpec;
  /** Draws the first line along a path instead of at its x/y. */
  path?: TextPath;
  /**
      Layout box width/height (the wrap box the lines were positioned in). Used
      only as a fallback to center a font-size transition's scale when a node has
      no laid-out lines.
  */
  width?: number;
  height?: number;
  /**
      A chart-computed override for the drill-morph enter start (see
      `collapseTo`'s `shapeType: "Label"` case): this label's own real
      position (`transform.x/y`), remapped the same geometric way its shape
      is — e.g. a Pie/Donut label keeps its own radius but has its ANGLE
      confined within the clicked parent's old angular range, mirroring
      `PathNode.flipFromArc` — instead of `collapseTo`'s generic Cartesian
      body→target point mapping (`proportionalPoint`), which has no notion
      of a circular layout and puts the label somewhere unrelated to where
      its own (angularly confined) shape actually starts.
  */
  flipFromTransform?: {x: number; y: number};
  /**
      Moves by fading instead of gliding: when an animated draw changes this
      label's text, position, or size, it fades out in place over the first
      `out` share of the transition's eased progress, takes its new layout
      while hidden, and fades back in over the last `in` share. Entering, it
      stays hidden until that last share; exiting, it fades out over the
      first. A draw that leaves it unchanged leaves it alone. See
      `fadeSwapOpacity`.
  */
  fadeSwap?: FadeSwap;
  /**
      Paints the text's stroke (`paint.stroke`, `paint.strokeWidth`) under its
      fill with round joins, as a halo that keeps it readable over the marks
      behind it.
  */
  halo?: boolean;
  /**
      Whether the text was cut short to fit its box, so `lines` hold less than
      the whole text.
  */
  truncated?: boolean;
}

/** The fade-out and fade-in windows of a `TextNode.fadeSwap`, as shares (0–1) of a transition's eased progress. */
export interface FadeSwap {
  out: number;
  in: number;
}

/**
    The center of a text node's visible glyph box in its local coordinate space,
    derived from the laid-out lines. Unlike the layout box center
    (`[width/2, height/2]`), this reflects the actual text-anchor and vertical
    alignment — `start`/`end` text sits to one side of its box, `top`-aligned
    text near the top. A font-size transition glides this *visual* center so the
    label stays put even when the anchor/alignment flips (e.g. Rings' ring →
    center re-focus, where `text-anchor` changes start/end → middle).
*/
export function textVisualCenter(node: TextNode): [number, number] {
  const lines = node.lines;
  const fs = node.font?.size ?? 0;
  if (!lines || !lines.length)
    return [(node.width ?? 0) / 2, (node.height ?? 0) / 2];
  if (node.path) {
    // Text on a path: the middle of the boxes its glyphs cover.
    const boxes = pathTextBoxes(node);
    if (!boxes.length) return [0, 0];
    const mid = boxes[Math.floor(boxes.length / 2)];
    return [mid.x, mid.y];
  }
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const ln of lines) {
    const w = ln.width || 0;
    const left = lineLeft(ln, node.font);
    if (left < minX) minX = left;
    if (left + w > maxX) maxX = left + w;
    if (ln.y < minY) minY = ln.y;
    if (ln.y > maxY) maxY = ln.y;
  }
  // `y` is a baseline; glyphs extend ~0.8em above and ~0.2em below it, so the
  // optical mid-line sits ~0.3em above the baseline midpoint.
  return [(minX + maxX) / 2, (minY + maxY) / 2 - fs * 0.3];
}

/** A transform/clip container; mirrors the nested <g> structure of the SVG output. */
export interface GroupNode extends NodeBase {
  type: "group";
  children: SceneNode[];
  clip?: ClipShape;
}

/**
    Embedded HTML at an absolute pixel position over the scene. The renderer
    mounts the HTML in a sibling `<div>` (NOT inside the SVG) positioned via
    CSS. Backends that can't host DOM (pure-Canvas-export, server-side
    rendering) skip these nodes — chart logic that depends on HTML overlays
    (zoom controls, attribution links, the Tooltip portal) must degrade
    gracefully when picked up by a non-DOM backend.

    The `html` field is rendered as HTML (innerHTML). Callers that need
    user-supplied text MUST sanitize before assigning.

    Serializability note: `onMount` is the documented escape from the
    "scene is pure data" principle. Pure scene types use no functions;
    HtmlOverlay is the explicit interactive surface and accepts a callback
    for post-mount event wiring (e.g. zoom control buttons). Renderers call
    it once after the host div is first appended, and again on each update
    so consumers can re-bind handlers if they replace innerHTML. Consumers
    are responsible for idempotent wiring (remove old listeners first).
*/
export interface HtmlOverlayNode extends NodeBase {
  type: "htmlOverlay";
  /** Top-left x position in scene coordinates. */
  x: number;
  /** Top-left y position in scene coordinates. */
  y: number;
  /** Optional explicit width (defaults to content-driven). */
  width?: number;
  /** Optional explicit height (defaults to content-driven). */
  height?: number;
  /** Raw HTML (innerHTML) for the overlay. Caller is responsible for sanitization. */
  html: string;
  /** Optional CSS class names applied to the host <div>. */
  className?: string;
  /** Optional inline-style key/value record applied to the host <div>. */
  style?: Record<string, string | number>;
  /**
      Declarative event wiring — a record of CSS-selector → event-name →
      handler. The renderer attaches one listener per (selector, event)
      pair and dispatches by `event.target.closest(selector)` matching.
      Prefer this over `onMount` for click/hover/keyboard wiring: the
      declarative form is serializable, survives scene snapshots, and
      keeps closures off the scene primitive.

      Example:
        events: {
          ".zoom-in": {click: e => viz.zoomIn()},
          ".zoom-out": {click: e => viz.zoomOut()},
        }
  */
  events?: Record<string, Partial<Record<string, (e: Event) => void>>>;
  /**
      Optional callback fired ONCE after the overlay's host `<div>` is
      first created — AFTER `innerHTML` / `style` / `dimensions` are
      written so the consumer can `host.querySelector(...)` inside the
      callback. Prefer `events` over `onMount` when possible; this is the
      escape hatch for non-event setup (e.g. instantiating a third-party
      widget on the host element).
  */
  onMount?: (el: HTMLDivElement) => void;

  /**
      Optional callback fired on EVERY draw (including the first). Mirror
      of `onMount` for state that must reflect each render's data —
      typically reading `node.html` is enough and you don't need this.
      Use when listeners must rebind because their closures captured
      stale-by-design state.
  */
  onUpdate?: (el: HTMLDivElement) => void;
}

/**
    @type SceneNode
    The discriminated union of every drawable primitive. Chart logic emits these;
    a Renderer backend consumes them. Contains only resolved values — no accessors,
    no DOM references, no closures — so a scene is serializable and memoizable.
*/
export type SceneNode =
  | RectNode
  | CircleNode
  | LineNode
  | AreaNode
  | PathNode
  | ImageNode
  | TextNode
  | GroupNode
  | HtmlOverlayNode;

/**
    A complete, backend-agnostic description of one frame of a visualization.
*/
export interface Scene {
  root: GroupNode;
  width: number;
  height: number;
  meta?: {
    background?: string;
    /** Device pixel ratio hint for HiDPI canvas rendering. */
    pixelRatio?: number;
  };
}
