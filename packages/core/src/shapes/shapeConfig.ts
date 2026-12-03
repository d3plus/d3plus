/**
    Per-shape config types.

    Every `Shape` subclass exposes a `.config(c)` method that accepts a
    plain object whose keys match the class's accessor methods. The
    interfaces below enumerate those keys + their types so users (and
    chart-internal code) get autocomplete + compile-time validation
    instead of `Record<string, unknown>` everywhere.

    Pattern:
      - `BaseShapeConfig` holds the ~40 keys every shape inherits from
        `Shape` (fill, stroke, opacity, hover, label, etc.).
      - Each shape adds its own keys via interface extension
        (RectConfig adds width/height; CircleConfig adds r; etc.).
      - The discriminated union `AnyShapeConfig` is what callers
        composing a transient config object can use.

    These types are **declarative** — they don't change runtime behavior.
    Existing chart code that passes `Record<string, unknown>` still
    works (TypeScript allows a Record where a Partial<Interface> is
    expected if the keys overlap). The win is types AT THE BOUNDARY
    for new code and editor autocomplete on existing call sites.

    @module
*/

import type {DataPoint} from "@d3plus/data";
import type {Paint} from "@d3plus/render";

import type {AccessorFn} from "../utils/index.js";

/**
    A value that can either be a function (called per-datum) or a literal
    that wraps as `constant(_)`. Mirrors the runtime "const" coerce.
*/
export type ConstOrAccessor<T = unknown> = T | AccessorFn;

/**
    A CSS color string, like `"#4d79a7"`, `"rgb(77, 121, 167)"`, or
    `"transparent"`. Any string is accepted; the intersection only keeps the
    name, so docs and editors show the setting takes a color.
*/
export type CssColor = string & Record<never, never>;

/** Layout direction of a chart or Box shape. */
export type Orient = "horizontal" | "vertical";

/** Side a Whisker shape points toward. */
export type SideOrient = "top" | "bottom" | "left" | "right";

/**
    A value that can be a function, a string key (wrapped in `accessor`),
    or a literal (wrapped in `constant`). Mirrors the "accessor" coerce.
*/
export type StringOrAccessor<T = unknown> = T | string | AccessorFn;

/**
    Common props inherited from `Shape` — every shape subclass accepts
    these via `.config(...)` regardless of geometry.
*/
export interface BaseShapeConfig {
  /** Data array driving the shape. */
  data?: DataPoint[];

  /** Predicate or null marking which data points are currently active. */
  active?: ((d: DataPoint, i: number) => boolean) | null;
  /** Opacity applied to non-active data points (default ~0.25). */
  activeOpacity?: number;
  /** Style overrides for active data points. */
  activeStyle?: Record<string, unknown>;

  /** ARIA label per datum (accessibility). */
  ariaLabel?: ConstOrAccessor<string>;
  /**
      An image drawn inside each shape: a URL (or `data:` URI), or an accessor
      returning one per datum (a falsy value draws none). Every chart's filled
      data shapes support it; stroked marks like lines and links, and Gauge
      needles, don't. Set it
      for all shapes in `shapeConfig`, or for one shape kind under its name
      (like `shapeConfig.Rect.backgroundImage`). The image is clipped to the
      shape's outline, sized by `backgroundImageFit`, and drawn over the
      shape's fill and under its label.
  */
  backgroundImage?: ConstOrAccessor<string>;
  /**
      How a `backgroundImage` fits its shape: `"cover"` (default) fills the
      shape's bounding box, cropping the overflow and clipping to the outline;
      `"contain"` fits the whole image, centered and fully visible, inside the
      shape's largest inscribed rectangle.
  */
  backgroundImageFit?: ConstOrAccessor<"cover" | "contain">;

  /** Discrete-axis key ("x" | "y") for charts that flip layout per axis. */
  discrete?: "x" | "y";
  /** Animation duration in ms. */
  duration?: number;

  /** Fill color or accessor returning one. */
  fill?: ConstOrAccessor<CssColor>;
  /** Fill opacity (0..1). */
  fillOpacity?: ConstOrAccessor<number>;

  /** Predicate or null marking which data points are currently hovered. */
  hover?: ((d: DataPoint, i: number) => boolean) | null;
  /** Opacity applied to non-hovered data points. */
  hoverOpacity?: number;
  /** Style overrides for hovered data points. */
  hoverStyle?: Record<string, unknown>;

  /**
      An invisible hover and click target drawn behind each mark: bounds
      (`x`, `y`, `width`, `height`, relative to the mark's position), or a
      function returning them per datum. A Line takes a wide transparent
      stroke along its path. Side-by-side bars in a Plot (a BarChart that
      isn't stacked, or a Histogram) fill their whole slot by default, from
      one edge of the plot to the other, so a short bar is as easy to hover
      as a tall one; `shapeConfig: {Bar: {hitArea: false}}` limits them to
      the bars themselves. A Waffle (and Parliament) draws one behind each
      category's cells, covering the gaps between them, so the pointer
      stays on a category as it crosses from cell to cell;
      `shapeConfig: {hitArea: false}` turns them off.
  */
  hitArea?:
    | ((
        d: DataPoint,
        i: number,
        aes: unknown,
      ) => Record<string, unknown> | false | null)
    | Record<string, unknown>
    | false;

  /** Unique-id accessor per datum (used for keyed enter/update/exit). */
  id?: AccessorFn;
  /** Label text(s) per datum. False/undefined skips. */
  label?: ConstOrAccessor<string | string[] | false>;
  /** Label-bounds accessor (where to mount the label). */
  labelBounds?:
    | ((
        d: DataPoint,
        i: number,
        aes: unknown,
      ) => Record<string, unknown> | Record<string, unknown>[])
    | Record<string, unknown>;
  /** Label TextBox config (font, padding, etc.). */
  labelConfig?: Record<string, unknown>;

  /** Overall opacity (0..1). */
  opacity?: ConstOrAccessor<number>;
  /** SVG `pointer-events` attribute per datum. */
  pointerEvents?: ConstOrAccessor<string>;
  /** ARIA role per datum (accessibility). */
  role?: ConstOrAccessor<string>;

  /** Rotation in degrees per datum. */
  rotate?: ConstOrAccessor<number>;
  /** SVG `rx` (rect rounded-corner x) — applies to Rect/Bar. */
  rx?: ConstOrAccessor<number>;
  /** SVG `ry` (rect rounded-corner y) — applies to Rect/Bar. */
  ry?: ConstOrAccessor<number>;
  /** Scale factor (1 = identity). */
  scale?: ConstOrAccessor<number>;

  /** "full" runs the DOM enter/update/exit; "compute" skips DOM. */
  renderMode?: "full" | "compute";
  /** Where to mount the shape's DOM (CSS selector, element, or null). */
  select?: string | HTMLElement | SVGElement | null;

  /** SVG `shape-rendering` attribute per datum. */
  shapeRendering?: ConstOrAccessor<string>;

  /** d3-style sort comparator. */
  sort?: ((a: DataPoint, b: DataPoint) => number) | null;

  /** Stroke color. */
  stroke?: ConstOrAccessor<CssColor>;
  /** SVG `stroke-dasharray`. */
  strokeDasharray?: ConstOrAccessor<string>;
  /** SVG `stroke-linecap`. */
  strokeLinecap?: ConstOrAccessor<string>;
  /** SVG `stroke-opacity`. */
  strokeOpacity?: ConstOrAccessor<number>;
  /** Stroke width in pixels. */
  strokeWidth?: ConstOrAccessor<number>;

  /** SVG `text-anchor` for labels. */
  textAnchor?: ConstOrAccessor<string>;
  /** Texture (per textures.js) — name string or full config. */
  texture?: ConstOrAccessor<string | Record<string, unknown>>;
  /** Default texture config merged into the per-datum texture. */
  textureDefault?: Record<string, unknown>;

  /** SVG `vector-effect` (e.g. "non-scaling-stroke"). */
  vectorEffect?: ConstOrAccessor<string>;
  /** Label vertical-align ("top"/"middle"/"bottom"). */
  verticalAlign?: ConstOrAccessor<string>;

  /** X position. */
  x?: ConstOrAccessor<number>;
  /** Y position. */
  y?: ConstOrAccessor<number>;

  /** Event handlers (Object.<event, handler>). */
  on?: Record<string, (...args: unknown[]) => unknown>;

  [key: string]: unknown;
}

/** Rect-specific config (width + height on top of base). */
export interface RectConfig extends BaseShapeConfig {
  width?: ConstOrAccessor<number>;
  height?: ConstOrAccessor<number>;
  /** Sweep a tapering motion trail behind the rect as it moves between frames. */
  trail?: boolean;
  /** Steps of trail history to keep (number), or `true` for a long fading tail. */
  trailPersist?: number | boolean;
}

/** Tick-specific config: a short bar centered on each point. */
export interface TickConfig extends RectConfig {
  /** The tick's length in pixels (default `20`; a Plot sizes it to its band). */
  length?: ConstOrAccessor<number>;
  /** `"horizontal"` (default) runs the tick along x, `"vertical"` along y. */
  orient?: ConstOrAccessor<Orient>;
  /** The tick's thickness in pixels (default `2`). */
  thickness?: ConstOrAccessor<number>;
}

/** Circle-specific config (radius). */
export interface CircleConfig extends BaseShapeConfig {
  r?: ConstOrAccessor<number>;
  /** Sweep a tapering motion trail behind the point as it moves between frames. */
  trail?: boolean;
  /** Steps of trail history to keep (number), or `true` for a long fading tail. */
  trailPersist?: number | boolean;
}

/** Line-specific config (curve + defined). */
export interface LineConfig extends BaseShapeConfig {
  curve?: ConstOrAccessor<string>;
  defined?: AccessorFn;
  /**
      Each point's stable key (such as its x value). With one, a redraw
      tweens the line point by point: kept points slide, new points grow out
      of their neighbors, and dropped points fold into theirs. Without one
      (the default), the line morphs from its old shape to its new one.
  */
  pointKey?: AccessorFn | null;
}

/** Area-specific config (curve, defined, dual-edge x/y). */
export interface AreaConfig extends BaseShapeConfig {
  curve?: ConstOrAccessor<string>;
  /** Determines whether a data point is defined (a gap in the area when false). */
  defined?: (d: DataPoint) => boolean;
  x0?: ConstOrAccessor<number>;
  x1?: ConstOrAccessor<number> | null;
  y0?: ConstOrAccessor<number>;
  y1?: ConstOrAccessor<number> | null;
  /**
      Each point's stable key (such as its x value). With one, a redraw
      tweens the area point by point: kept points slide, new points grow out
      of their neighbors, and dropped points fold into theirs. Without one
      (the default), the area morphs from its old shape to its new one.
  */
  pointKey?: AccessorFn | null;
}

/** Path-specific config (raw SVG path d string or generator). */
export interface PathConfig extends BaseShapeConfig {
  d?: ConstOrAccessor<string>;
}

/** Bar-specific config (Rect + start/end coords). */
export interface BarConfig extends RectConfig {
  /**
      The band a hovered bar's `hitArea` shows: while a bar is hovered (on
      the bar, or anywhere in its slot), its hit area is drawn behind the
      bars with this paint (`fill`, `fillOpacity`, `stroke`,
      `strokeWidth`, `opacity`), showing the slot a click acts on. A
      Plot's side-by-side bars default to the theme's text color at 10%
      opacity, and stacked bars take a band over their slot that the
      pointer passes through. `false` draws no band, and neither does
      `hitArea: false`.
  */
  hitAreaStyle?: Paint | false;
  x0?: ConstOrAccessor<number>;
  x1?: ConstOrAccessor<number> | null;
  y0?: ConstOrAccessor<number>;
  y1?: ConstOrAccessor<number> | null;
}

/** Image-specific config (url + dimensions). */
export interface ImageConfig {
  data?: DataPoint[];
  duration?: number;
  height?: ConstOrAccessor<number>;
  id?: AccessorFn;
  opacity?: ConstOrAccessor<number>;
  pointerEvents?: ConstOrAccessor<string>;
  /**
      How each image fits its `width`×`height` box, as an SVG
      `preserveAspectRatio` value: `"none"` stretches it, and an alignment
      (`"xMinYMin"` … `"xMaxYMax"`) with `meet` or `slice` fits it inside the
      box or covers the box, cropped. Unset, it is SVG's `"xMidYMid meet"`,
      the whole image centered in its box. Applies on SVG and Canvas.
  */
  preserveAspectRatio?: ConstOrAccessor<string>;
  select?: string | HTMLElement | SVGElement | null;
  /** URL accessor returning the image src. */
  url?: AccessorFn;
  width?: ConstOrAccessor<number>;
  x?: ConstOrAccessor<number>;
  y?: ConstOrAccessor<number>;
}

/** Box-specific config (whisker + median + outliers; subset of Shape). */
export interface BoxConfig {
  /** An image drawn inside each box (see `ShapeConfig.backgroundImage`); `rectConfig.backgroundImage` overrides it. */
  backgroundImage?: ConstOrAccessor<string>;
  /** How the box's `backgroundImage` fits it: `"cover"` (default) or `"contain"`. */
  backgroundImageFit?: ConstOrAccessor<"cover" | "contain">;
  /** Precomputed boxes: each row's observation count, for `boxNotch` and `boxWidthByCount`. */
  boxCount?: string | ((d: DataPoint, i: number) => number);
  /** Precomputed boxes: each row's upper whisker end, a data key or accessor in the same units as the value axis's `x` or `y`. See `boxMedian`. */
  boxMax?: string | ((d: DataPoint, i: number) => number);
  /**
      Draws a diamond at each box's mean (styled by `meanConfig`): `true`
      averages a computed box's values, and a data key or accessor reads it
      from each box's datum, in the same units as `x` or `y`. Off by default.
  */
  boxMean?: boolean | string | ((d: DataPoint, i: number) => number);
  /**
      Precomputed boxes: each row's median, a data key or accessor in the
      same units as the value axis's `x` or `y`. Setting it, `boxMin`,
      `boxQ1`, `boxQ3`, or `boxMax` makes each row one box drawn from those
      values, with nothing computed and `whiskerMode` unused. All five are
      needed (a warning names any left unset), and a row whose values aren't
      all numbers draws no box.
  */
  boxMedian?: string | ((d: DataPoint, i: number) => number);
  /** Precomputed boxes: each row's lower whisker end. See `boxMedian`. */
  boxMin?: string | ((d: DataPoint, i: number) => number);
  /**
      Notches each box around its median: `true` spans
      `median ± 1.58·IQR/√n` (a precomputed box needs `boxCount`), and an
      accessor returns each box's `[lower, upper]`. The notch stops at the
      box's edges. Off by default.
  */
  boxNotch?: boolean | ((d: DataPoint, i: number) => [number, number]);
  /** Precomputed boxes: each row's outliers, a data key or accessor returning an array of values drawn past the whiskers. See `boxMedian`. */
  boxOutliers?: string | ((d: DataPoint, i: number) => number[]);
  /** Precomputed boxes: each row's lower quartile, where the box starts. See `boxMedian`. */
  boxQ1?: string | ((d: DataPoint, i: number) => number);
  /** Draws each computed box's observations inside its whiskers as points (styled by `pointConfig`), spread across the box by `jitter`; outliers move to their jittered places. Off by default. */
  boxPoints?: boolean;
  /** Precomputed boxes: each row's upper quartile, where the box ends. See `boxMedian`. */
  boxQ3?: string | ((d: DataPoint, i: number) => number);
  /** Scales each box's width by the square root of its count relative to the largest box's. Off by default. */
  boxWidthByCount?: boolean;
  data?: DataPoint[];
  /** Each box's fill, resolved against its merged datum (white when unset); `rectConfig.fill` overrides it. Outliers take it too, resolved against each observation, and the median line defaults to black or white, whichever contrasts with it, or to the whiskers' line color where it has no box body behind it (a box whose quartiles meet). */
  fill?: ConstOrAccessor<string>;
  /** Each box's id, read from its first row; keys every part the box draws. Defaults to the box's x (vertical) or y (horizontal) value. */
  id?: ConstOrAccessor<string | number>;
  /** How far `boxPoints` spread across each box: `true` (default) is 0.6 of its width, a number that share, `false` none. */
  jitter?: boolean | number;
  /** Path config for the `boxMean` diamond; its fill defaults to the median's. */
  meanConfig?: Record<string, unknown>;
  medianConfig?: Record<string, unknown>;
  /** Orientation: "vertical" or "horizontal". */
  orient?: ConstOrAccessor<Orient>;
  /**
      The shape each outlier draws as: `"Circle"` (default) or `"Rect"`, or
      `false` to draw no point. An accessor receives each outlier's
      observation (a precomputed box's row). In BoxWhisker, the value axis
      leaves out the outliers it hides and reaches only as far as the
      whiskers.
  */
  outlier?: ConstOrAccessor<"Circle" | "Rect" | false>;
  outlierConfig?: Record<string, unknown>;
  /** Circle config for the `boxPoints` (default radius 2.5, half-opaque, in the median's ink). */
  pointConfig?: Record<string, unknown>;
  rectConfig?: Record<string, unknown>;
  rectWidth?: ConstOrAccessor<number>;
  select?: string | HTMLElement | SVGElement | null;
  /** Each box's outline color, resolved against its merged datum (black when unset); `rectConfig.stroke` overrides it. */
  stroke?: ConstOrAccessor<string>;
  /** Texture (per textures.js) filling each box; `rectConfig.texture` overrides it. */
  texture?: ConstOrAccessor<string | Record<string, unknown>>;
  /** Default texture config merged into the box's texture. */
  textureDefault?: Record<string, unknown>;
  whiskerConfig?: Record<string, unknown>;
  /** Whisker mode: single mode string/number or [low, high] pair. */
  whiskerMode?: (string | number)[] | string | number;
  x?: ConstOrAccessor<number>;
  y?: ConstOrAccessor<number>;

  [key: string]: unknown;
}

/** Whisker-specific config. */
export interface WhiskerConfig {
  data?: DataPoint[];
  /** End-cap shape name (e.g. "Rect"). */
  endpoint?: ConstOrAccessor<string>;
  endpointConfig?: Record<string, unknown>;
  /** Whisker length in pixels. */
  length?: ConstOrAccessor<number>;
  lineConfig?: Record<string, unknown>;
  /** Side the whisker points toward. */
  orient?: ConstOrAccessor<SideOrient>;
  select?: string | HTMLElement | SVGElement | null;
  x?: ConstOrAccessor<number>;
  y?: ConstOrAccessor<number>;

  [key: string]: unknown;
}

/**
    Union of every shape config — useful for code that composes
    transient configs at runtime without knowing the shape ahead of
    time (Plot's `shapeConfig`, axis decorators, etc.).
*/
export type AnyShapeConfig =
  | BaseShapeConfig
  | RectConfig
  | TickConfig
  | CircleConfig
  | LineConfig
  | AreaConfig
  | PathConfig
  | BarConfig
  | ImageConfig
  | BoxConfig
  | WhiskerConfig;
