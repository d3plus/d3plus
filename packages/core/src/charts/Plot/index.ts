/* eslint no-cond-assign: 0*/

import {zoomTransform} from "d3-zoom";

import {assign} from "@d3plus/dom";

import {fieldAccessor} from "../../utils/fieldAccessor.js";
import {installFluent, mergeConfigBag, resolvesReset} from "../../fluent.js";
import {baselineValue, setBaseline} from "./baselineDomain.js";
import {initPlotAxes, initPlotDefaults, plotSchema} from "./plotInit.js";

import {keepOrderField} from "./orderPath.js";
import {plotDef, plotSizeLegendScale} from "./pipeline.js";
import {drawPlot} from "./draw.js";
import {
  resolveStackOffset,
  resolveStackOrder,
  type StackOffsetFn,
  type StackOrderFn,
  type StackOrderInput,
} from "./stackHelpers.js";
import type {PlotPaintContext} from "../features/plotPaint.js";
import {paintZoomablePlot, zoomPlot, type ZoomState} from "./plotZoom.js";
import {validateConfidenceConfig} from "./confidenceConfig.js";
import {resolveConfidenceAxes, syncConfidenceAxes} from "./confidenceAxes.js";
import type {ConfidenceAxes} from "./confidenceAxes.js";
import {
  resolveConfidenceBands,
  type ConfidenceBand,
} from "./confidenceBands.js";
import {trendLineDefaults, type TrendLineType} from "./trendLines.js";
import {contentPoint, handleSharedHover} from "./sharedHover.js";
import {handleAxisHover} from "./axisHover.js";
import {appendSharedHoverNodes} from "./sharedHoverScene.js";
import Viz from "../viz/Viz.js";
import {plotInsetRegion} from "./insetRegion.js";
import {plotFacetHooks} from "./plotFacet.js";
import {
  plotStackThreshold,
  plotStackThresholdLegend,
} from "./stackThreshold.js";

import type {
  InteractionPoint,
  PickResult,
  Scene,
  SceneEvent,
  SceneNode,
} from "@d3plus/render";
import type {DataPoint} from "@d3plus/data";
import type {VizInstance} from "../viz/vizTypes.js";
import {isPointShape} from "../viz/nearestHover.js";

/** Accessor function or string key for a plotted value. */
type PlotAccessor = (d: DataPoint, i: number) => number | Date | string;
/** Function-or-string-key value accepted by accessor setters. */
type PlotAccessorArg = string | PlotAccessor;
/** An `x`/`y` setting: one level, or the levels of a multi-level axis. */
type PlotAxisArg = PlotAccessorArg | PlotAccessorArg[];

import {defaultBuffers} from "../plotBuffers/defaultBuffers.js";
import {displayName} from "../../utils/displayName.js";
import {axisAccessorInput, levelAggs} from "./plotLevels.js";
import {vizDiscrete} from "../viz/discrete.js";
import {resolveDiscrete} from "./inferDiscrete.js";
import {timeNestKeys} from "./timeNestKeys.js";

/** A y-axis config patch with its `domain` array reversed (y scales run top-down). */
function reverseDomain(patch: unknown): unknown {
  const domain = (patch as {domain?: unknown} | undefined)?.domain;
  return Array.isArray(domain)
    ? {...(patch as object), domain: domain.slice().reverse()}
    : patch;
}

/**
    Creates an x/y plot based on an array of data.
*/
export default class Plot extends Viz {
  static readonly _displayName: string = "Plot";
  _trendLine: TrendLineType = plotDef.defaults!.trendLine as TrendLineType;
  _trendLineConfig: Record<string, unknown> = trendLineDefaults();

  /**
      Invoked when creating a new class instance, and sets any default parameters.
      @private
*/
  constructor() {
    super();
    // E4: install identity-coerce accessors on Plot.prototype. Defaults
    // are applied after it from plotDef; installFluent skips slots that
    // are already set, so the constructor wins.
    installFluent(this, plotSchema);
    initPlotDefaults(this);
    initPlotAxes(this);
    this._constructed(new.target, Plot);
  }

  /**
      Extends the preDraw behavior of the abstract Viz class.
      @private
*/
  _preDraw() {
    keepOrderField(this as unknown as VizInstance);
    levelAggs(this as unknown as VizInstance);
    // `discrete`, else an axis of text values, else x under bars, areas, or
    // boxes, is the discrete axis.
    resolveDiscrete(this as unknown as VizInstance);
    // Rows at different times stay apart, wherever the discrete axis is.
    this._nestKeys = timeNestKeys(this as unknown as VizInstance);
    // logic repeated for each axis
    ["x", "y", "x2", "y2"].forEach(k => {
      // if user has supplied a String key as the main method value
      if (this[`_${k}Key`]) {
        const str = this[`_${k}Key`];

        // if axis is discrete and numerical, do not sum values
        if (!this.schema.aggs[str] && vizDiscrete(this) === k) {
          this.schema.aggs[str] = (
            a: DataPoint[],
            c: (d: DataPoint) => unknown,
          ) => {
            const v = Array.from(new Set(a.map(c)));
            return v.length === 1 ? v[0] : v;
          };
        }

        // set axis title if not discrete
        if (
          str !== k &&
          this[`_${k}Title`] === this[`_${k}Config`].title &&
          vizDiscrete(this) !== k
        ) {
          this[`_${k}Title`] = str;
          this[`_${k}Config`].title = str;
        }
      }
    });

    super._preDraw();
  }

  /**
      The legend rows with a stacked chart's threshold bucket folded into
      one entry (see `stackThreshold.ts`).
      @private
*/
  _thresholdLegend(legendData: DataPoint[]): DataPoint[] {
    return plotStackThresholdLegend(this as unknown as VizInstance, legendData);
  }

  /**
      Folds a stacked chart's small series into one threshold bucket (see
      `stackThreshold.ts`).
      @private
*/
  _thresholdFunction(
    data: DataPoint[],
    _tree?: unknown,
    all?: DataPoint[],
  ): DataPoint[] {
    return plotStackThreshold(this as unknown as VizInstance, data, all);
  }

  /**
      Composes the chart's scene graph: the native shape scenes from Viz.toScene
      (bars/lines/areas + labels) plus snapshots of the rendered axes, so a Plot
      renders fully — geometry and axes — through the @d3plus/render backends.
*/
  toScene(): Scene {
    const scene = (Viz.prototype.toScene as () => Scene).call(this);
    // Skip the axis walk when an explicit empty-data render just
    // happened. Axes are constructor-allocated and never reset between
    // renders, so a previous-render's axis._select.node() still exists
    // after `.data([]).render()` — emitting its toScene snapshot
    // would leak stale tick marks + grid lines under the no-data
    // overlay. We test `length === 0` explicitly so test fixtures that
    // construct viz without ever calling .render() (and leave
    // _filteredData undefined) don't trip the early-return.
    if (
      Array.isArray(this._filteredData) &&
      this._filteredData.length === 0 &&
      (!this._annotations || this._annotations.length === 0)
    )
      return scene;
    const axisNodes: SceneNode[] = [];
    for (const name of ["_xAxis", "_x2Axis", "_yAxis", "_y2Axis"]) {
      const axis = this[name];
      if (
        axis &&
        typeof axis.toScene === "function" &&
        axis._select &&
        typeof axis._select.node === "function" &&
        axis._select.node()
      ) {
        // Wrap in a uniquely-keyed group so sibling axes never collide (axis
        // snapshots reuse a per-call key counter).
        axisNodes.push({
          type: "group",
          key: `plot-${name}`,
          children: [axis.toScene()],
        });
      }
    }
    // Axes are drawn behind the shapes.
    scene.root.children.unshift(...axisNodes);
    appendSharedHoverNodes(this as unknown as VizInstance, scene);
    return scene;
  }

  /**
      Wires user-registered `on()` event handlers onto a freshly-configured
      shape instance. Splits the registered events into three buckets:
      global (`"click"`), shape-scoped (`"click.shape"`), and
      shape-class-scoped (`"click.Bar"` etc.). All three forward into
      `this.schema.on[event](d.data, d.i, x, event)`. Extracted from
      Plot._paint so the chart-level event wiring is in one place.

      On the scene path (SvgRenderer/CanvasRenderer) these d3-selection
      bindings don't fire — compute-mode shapes mount no per-shape DOM.
      Pointer events are instead routed by `Viz._drawSceneToTarget`'s
      renderer bridge: it hit-tests via `Renderer.pick`, reads the picked
      node's stamped `shapeType`, and dispatches the matching global,
      `.shape`, and shape-class-scoped (`.Bar`) handlers — the same three
      buckets this method wires, so SVG and Canvas behave identically.
  */
  _wirePlotShapeEvents(
    shape: {on(event: string, handler: unknown): unknown},
    shapeKey: string,
    events: string[],
  ) {
    const classEvents = events.filter(e => e.includes(`.${shapeKey}`));
    const globalEvents = events.filter(e => !e.includes("."));
    const shapeEvents = events.filter(e => e.includes(".shape"));
    const forward =
      (evt: string) =>
      (
        d: {data: DataPoint; i: number},
        i: number,
        x: unknown,
        event: unknown,
      ) =>
        this.schema.on[evt](d.data, d.i, x, event);
    for (const evt of globalEvents) shape.on(evt, forward(evt));
    for (const evt of shapeEvents) shape.on(evt, forward(evt));
    for (const evt of classEvents) shape.on(evt, forward(evt));
  }

  /**
      For a multi-point shape (Line/Area) reports the point nearest the cursor
      along the discrete axis, so every mouse event (tooltip, click, user
      handlers) reflects the hovered x rather than the whole-series aggregate.
      Non-nested shapes and legend swatches fall through to the base (aggregate)
      behavior.
      @private
*/
  _interactionDatum(
    pick: PickResult,
    event: SceneEvent,
  ): {d: unknown; i: number; x: unknown} {
    const node = pick.node as SceneNode & {
      interactionPoints?: InteractionPoint[];
      interactionGroup?: string;
    };
    const points = node && node.interactionPoints;
    if (
      node &&
      node.interactionGroup !== "legend" &&
      Array.isArray(points) &&
      points.length &&
      event &&
      Array.isArray(event.point)
    ) {
      const nearest = this._nearestInteractionPoint(points, event.point);
      if (nearest) {
        const wrapped = nearest.datum as {data?: unknown; i?: number};
        return {
          d: wrapped && wrapped.data ? wrapped.data : wrapped,
          i: typeof wrapped.i === "number" ? wrapped.i : nearest.index,
          x: wrapped,
        };
      }
    }
    return super._interactionDatum(pick, event);
  }

  /**
      A Plot's point marks are its Circle and Rect shapes (scatter and
      bubble points, Beeswarm circles), for `hoverDistance`.
      @private
*/
  _pointMark(node: SceneNode): boolean {
    return isPointShape(node);
  }

  /**
      Picks the interaction point closest to a surface-local cursor position
      along the discrete axis. `event.point` is post-zoom surface space while the
      points are in chart content space (under the `viz-zoom` group and then
      the chart's own `viz-chart-body` transform), so the cursor is un-zoomed
      by `_zoomTransform` and offset by `_chartTransform` before comparing.
      @private
*/
  _nearestInteractionPoint(
    points: InteractionPoint[],
    point: [number, number],
  ): InteractionPoint | null {
    const [cx, cy] = contentPoint(this as unknown as VizInstance, point);
    const axis = vizDiscrete(this) === "y" ? "y" : "x";
    const target = axis === "y" ? cy : cx;
    let best: InteractionPoint | null = null;
    let bestDist = Infinity;
    for (const p of points) {
      const dist = Math.abs(p[axis] - target);
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    return best;
  }

  /**
      Drives the shared multi-series tooltip + crosshair: while the pointer is
      inside the plot area, snaps to the nearest discrete position and, when
      two or more series share it, shows them all in one tooltip (suppressing
      the single-shape tooltip). Clears on leaving the plot area or the chart.
      Then tracks the hovered point's axis guides and badges (`axisHover`).
      @private
*/
  _sharedHover(event: SceneEvent): void {
    handleSharedHover(this as unknown as VizInstance, event);
    handleAxisHover(this as unknown as VizInstance, event);
  }

  /**
      Extends the draw behavior of the abstract Viz class.
      @private
*/
  _draw(callback?: () => void) {
    return drawPlot(this as unknown as VizInstance, callback);
  }

  /**
      Small multiples: shared domains, outer-edge axis labels, and the
      per-panel state the shared tooltip reads (see `Plot/plotFacet.ts`).
      @private
  */
  _facetHooks() {
    return plotFacetHooks;
  }

  /**
      The bubble radius scale, for the size legend (see `plotSizeLegendScale`).
      @private
  */
  _sizeLegendScale() {
    return plotSizeLegendScale(this as unknown as VizInstance);
  }

  /**
      The plot area, with the plotted marks as obstacles, for drawing a
      legend inside the plot's empty space (see `legendInset`).
      @private
  */
  _insetRegion() {
    return plotInsetRegion(this as unknown as VizInstance);
  }

  /**
      Paint phase: production axis rendering, shape buffer setup, and shape
      emission with event handlers. Receives all cross-phase locals from
      _draw via `pCtx` (so this method has zero coupling to _draw's local
      scope beyond the explicit context).
  */
  _paint(pCtx: PlotPaintContext) {
    // plotPaint builds the chart scene as a fresh array from the paint
    // context (data, scales, axis measurements) — emission is a pure
    // function of its inputs. `super._draw` resets `_chartScene` to []
    // before the paint phase, so the emit output IS the scene. Viz.toScene
    // wraps the collection in viz-chart-cells + zoom transform.
    const viz = this as unknown as VizInstance;
    const target = viz._zoomEventTarget || viz._container;
    this._chartScene = paintZoomablePlot(
      viz,
      pCtx,
      target && target.node() ? zoomTransform(target.node()) : undefined,
    );
    return this;
  }

  /**
      Zooms by rescaling the plot's linear and time axes instead of scaling the
      rendered picture (see `Plot/plotZoom.ts`). Returns false when no axis
      is linear or time, so the plot falls back to picture zoom.
      @private
*/
  _zoomRescale(t: ZoomState, duration = 0): boolean {
    // Small multiples zoom as one picture (see `zoomPlot`).
    const nodes = zoomPlot(this as unknown as VizInstance, t, duration);
    if (!nodes) return false;
    this._chartScene = nodes;
    return true;
  }

  /**
      Custom shapes drawn as annotations on the plot: a [Shape](http://d3plus.org/docs/#Shape) config object, or an array of them, each with a `shape` key naming the Shape class to use (`"Rect"`, `"Line"`, …) and an optional `layer`, `"back"` (the default) or `"front"`. More kinds draw chart notes: `"Callout"` (wrapped text joined to a data point by a connector, placed clear of the marks unless it sets `dx`/`dy`; see `CalloutAnnotation`), `"Enclose"` (an outline around the marks it names; see `EncloseAnnotation`), `"Bracket"` (a bracket outside the plot, past the axis labels, spanning two values; see `BracketAnnotation`), and `"ReferenceLine"` and `"ReferenceBand"` (what `referenceLines` and `referenceBands` expand into, `draggable` included).
*/
  annotations(_?: unknown): this | unknown[] {
    return arguments.length
      ? ((this._annotations = _ instanceof Array ? _ : [_]), this)
      : this._annotations;
  }

  /**
      Determines whether the x and y axes should have their scales persist while users filter the data, the timeline being the prime example (set this to `true` to make the axes stay consistent when the timeline changes).
*/
  axisPersist(_?: boolean): this | boolean {
    return arguments.length
      ? ((this._axisPersist = _), this)
      : this._axisPersist;
  }

  /**
      Starts the value axis at a value, like `yDomain([n])` (or `xDomain([n])` for horizontal charts); the far end comes from the data. Bars, areas, and stems still grow from `0` (or `growFrom`, which sets where they start), so with `baselineBreak` on the axis breaks back to that tick. A bound in `yDomain`/`xDomain` wins. Returns the chart's own baseline when none is set.
*/
  baseline(_?: number): this | number | undefined {
    return arguments.length
      ? (setBaseline(this as unknown as VizInstance, _), this)
      : baselineValue(this as unknown as VizInstance);
  }

  /**
       A d3plus-shape configuration Object used for styling the background rectangle of the inner x/y plot (behind all of the shapes and gridlines).
*/
  backgroundConfig(
    _?: Record<string, unknown>,
  ): this | Record<string, unknown> {
    return arguments.length
      ? ((this._backgroundConfig = mergeConfigBag(
          this,
          "backgroundConfig",
          _,
          this._backgroundConfig,
        )),
        this)
      : this._backgroundConfig;
  }

  /**
      Determines whether or not to add additional padding at the ends of x or y scales. The most commone use for this is in Scatter Plots, so that the shapes do not appear directly on the axis itself. The value provided can either be `true` or `false` to toggle the behavior for all shape types, or a keyed Object for each shape type (ie. `{Bar: false, Circle: true, Line: false}`).
*/
  buffer(
    _?: boolean | Record<string, boolean>,
  ): this | Record<string, unknown> {
    if (arguments.length) {
      if (!_) this._buffer = {};
      else if (_ === true) this._buffer = defaultBuffers;
      else {
        this._buffer = assign({}, this._buffer, _);
        for (const key in this._buffer) {
          const buf = this._buffer as Record<string, unknown>;
          if (buf[key] === true)
            buf[key] = (defaultBuffers as Record<string, unknown>)[key];
        }
      }
      return this;
    }
    return this._buffer;
  }

  /**
       The confidence interval as `[lower, upper]` bounds (keys or accessors): lines draw a shaded band, bars and points an error bar. Either bound may be `false` for a one-sided interval, and the value axis widens to fit. Pass an array of bands, outermost first (`[lower, upper, label]` or `{lower, upper, label}`), to draw nested bands (a fan). Pass `{x: [lower, upper], y: [lower, upper]}` to bound each axis: the value axis's bounds (y, or x when `discrete` is `"y"`) draw as above, and the other axis's draw on points, as a cross where a point has both. Labels beside points keep clear of error bars, and a bar with an error bar anchors its label at its base (or, outside the bar, past the whisker). `false` turns it off.

@example <caption>Can be called with accessor functions or static keys:</caption>
       var data = {id: "alpha", value: 10, lci: 9, hci: 11};
       ...
       // Accessor functions
       .confidence([function(d) { return d.lci }, function(d) { return d.hci }])

       // Or static keys
       .confidence(["lci", "hci"])

       // Or nested bands, outermost first
       .confidence([["p5", "p95", "90%"], ["p25", "p75", "50%"]])

       // Or bounds on each axis
       .confidence({x: ["xLow", "xHigh"], y: ["yLow", "yHigh"]})
*/
  confidence(
    _?: unknown,
  ): this | VizInstance["_confidence"] | ConfidenceBand[] | ConfidenceAxes {
    if (!arguments.length)
      return this._confidenceAxes
        ? this._confidenceAxes
        : this._confidenceBands && this._confidenceBands.length > 1
          ? this._confidenceBands
          : this._confidence;
    // A `{x, y}` setting resolves to the value axis's pair at each draw.
    this._confidenceAxes = resolveConfidenceAxes(_);
    const bands = (this._confidenceBands = this._confidenceAxes
      ? []
      : resolveConfidenceBands(_));
    this._confidence = bands.length ? [bands[0].lower, bands[0].upper] : false;
    syncConfidenceAxes(this as unknown as VizInstance);
    return this;
  }

  /**
       Styles the confidence intervals: a line's band takes Area keys (filled with the line's color), and a bar's error bar takes Path keys (`stroke`, `strokeWidth`, …) plus `capWidth`, in pixels or a percentage of the bar (default `"50%"`). Keys under `Area` or `Bar` apply to that shape only. `bandOpacity` ramps nested bands' opacity (default `[0.15, 0.6]`), and `tooltip: false` leaves the bounds out of tooltips.

@example
       .confidenceConfig({Bar: {stroke: "#333", capWidth: 8}, tooltip: false})
*/
  confidenceConfig(
    _?: Record<string, unknown>,
  ): this | Record<string, unknown> {
    if (!arguments.length) return this._confidenceConfig;
    validateConfidenceConfig(displayName(this), _);
    this._confidenceConfig = mergeConfigBag(
      this,
      "confidenceConfig",
      _,
      this._confidenceConfig,
    );
    return this;
  }

  /**
      When the width or height of the chart is less than or equal to this pixel value, the discrete axis will not be shown. This helps produce slick sparklines. Set this value to `0` to disable the behavior entirely.
*/
  discreteCutoff(_?: number): this | number {
    return arguments.length
      ? ((this._discreteCutoff = _), this)
      : this._discreteCutoff;
  }

  /**
      The pixel space between groups of bars.
*/
  groupPadding(_?: number): this | number {
    return arguments.length
      ? ((this._groupPadding = _), this)
      : this._groupPadding;
  }

  /**
       The d3plus-shape config used on the Line shapes created to connect lineLabels to the end of their associated Line path.
*/
  labelConnectorConfig(
    _?: Record<string, unknown>,
  ): this | Record<string, unknown> {
    return arguments.length
      ? ((this._labelConnectorConfig = mergeConfigBag(
          this,
          "labelConnectorConfig",
          _,
          this._labelConnectorConfig,
        )),
        this)
      : this._labelConnectorConfig;
  }

  /**
      Paint for the shared tooltip's crosshair guide line (`stroke`,
      `strokeWidth`, `strokeDasharray`, `strokeOpacity`, …). Merged into the
      current config.
*/
  crosshairConfig(_?: Record<string, unknown>): this | Record<string, unknown> {
    return arguments.length
      ? ((this._crosshairConfig = mergeConfigBag(
          this,
          "crosshairConfig",
          _,
          this._crosshairConfig,
        )),
        this)
      : this._crosshairConfig;
  }

  /**
      Draws an automatic trend line fit to the plotted data: `true` (or `"linear"`) for a least-squares line, one of `"exponential"`, `"logarithmic"`, `"power"`, or `"polynomial"`, or `"movingAverage"` for a rolling mean through the data with bands either side. By default each series gets its own line in its color; see `trendLineConfig` for grouping, a confidence band, and styling. On a chart with a discrete axis, the line runs along that axis, fitting categories by their order. Set to `false` (the default) to remove.
*/
  trendLine(_?: TrendLineType): this | TrendLineType {
    return arguments.length
      ? ((this._trendLine = _ as TrendLineType), this)
      : this._trendLine;
  }

  /**
      Options for the trend lines drawn by `trendLine`, merged into the current config:
      - `group`: `"series"` (default) fits one line per series, colored to match it; `"all"` fits a single line to every point.
      - `order`: the polynomial degree when `trendLine` is `"polynomial"` (default `2`).
      - `window`: how many points a moving average spans (default `7`; the first `window − 1` points have no average), or on a time axis a span of time such as `{days: 30}` (`seconds`, `minutes`, `hours`, `days`, `weeks`, `months`, `years`), which averages the points in the span ending at each point, so gaps and uneven spacing average over the same length of time. A span starts at the first point, averaging the points it holds so far; on any other axis it falls back to 7 points, with a console warning.
      - `center`: centers a moving average's window on each point instead of ending it there (default `false`).
      - `bands`: a moving average's bands (Bollinger bands), as how many standard deviations of each window they sit from the average (default `2`); `false` drops them. `confidenceConfig` styles them.
      - `confidence`: draws a confidence band around a linear fit (default `false`).
      - `confidenceLevel`: the band's confidence level (default `0.95`).
      - `confidenceConfig`: Area shape config for the band (default `{fillOpacity: 0.15}`; fill defaults to the line color).
      - `projection`: extends each regression line (not a moving average) past the end of its data, by a number of steps at the data's own spacing (e.g. `5` more years), or to an end value with `{to: 2030}` (default `0`, off). The axis widens to fit, and a linear fit's band becomes a prediction interval that fans out over the projection. Hovering a projected step lists each series' projected value. Ignored on a category axis.
      - `projectionConfig`: Line shape config for the projected stretch, over the line's own styles (default `{strokeDasharray: "2 4"}`).
      - `tooltip`: shows the fitted equation and R² when hovering a line (default `true`).
      - Any other key (`stroke`, `strokeWidth`, `strokeDasharray`, …) styles the Line shape.

Stacked charts always fit one line to the stack totals.
*/
  trendLineConfig(_?: Record<string, unknown>): this | Record<string, unknown> {
    return arguments.length
      ? ((this._trendLineConfig = mergeConfigBag(
          this,
          "trendLineConfig",
          _,
          this._trendLineConfig,
        )),
        this)
      : this._trendLineConfig;
  }

  /**
      Shape config for the Circle shapes drawn by the lineMarkers method.
*/
  lineMarkerConfig(
    _?: Record<string, unknown>,
  ): this | Record<string, unknown> {
    return arguments.length
      ? ((this._lineMarkerConfig = mergeConfigBag(
          this,
          "lineMarkerConfig",
          _,
          this._lineMarkerConfig,
        )),
        this)
      : this._lineMarkerConfig;
  }

  /**
      Draws circle markers on each vertex of a Line.
*/
  lineMarkers(_?: boolean): this | boolean {
    return arguments.length
      ? ((this._lineMarkers = _), this)
      : this._lineMarkers;
  }

  /**
      Sets the size of bubbles to the given Number, data key, or function.
*/
  size(_?: PlotAccessorArg | false): this | PlotAccessor {
    if (!arguments.length) return this._size;
    this._size = typeof _ === "function" || !_ ? _ : fieldAccessor(_ as string);
    this._sizeKey = typeof _ === "string" ? _ : undefined;
    return this;
  }

  /**
      Sets the vertical offset applied to stacked series. Accepts a named
      offset — `"diverging"` (default), `"none"`, `"expand"`, `"silhouette"`,
      or `"wiggle"` — or a custom offset function. Unknown names warn and fall
      back to `"diverging"`. If *value* is not specified, returns the current
      stack offset function.
*/
  stackOffset(_?: string | StackOffsetFn): this | StackOffsetFn {
    return arguments.length
      ? ((this._stackOffset = resolveStackOffset(_!)), this)
      : (this._stackOffset as StackOffsetFn);
  }

  /**
      Sets the order of stacked series, from the bottom of the stack upward.
      Accepts:
      - a named order: `"descending"` (default) / `"ascending"` by summed
        value, `"key"` / `"keyReverse"` alphabetically by series key,
        `"none"` / `"data"` for input order, or d3's `"insideOut"`,
        `"appearance"`, `"reverse"`;
      - an Array of series keys for an explicit order;
      - a value accessor, or a `{value, order}` config, to rank series by an
        aggregate of any data field.

      Unknown named strings warn and fall back to `"descending"`. The
      default legend lists the series in the order they stack, from the
      baseline outward. If *value* is not specified, returns the current
      stack order.
*/
  stackOrder(_?: StackOrderInput): this | StackOrderFn | string[] {
    return arguments.length
      ? ((this._stackOrder = resolveStackOrder(_!)), this)
      : (this._stackOrder as StackOrderFn | string[]);
  }

  /**
      Accessor function or string key for the x-axis value of each data point. An Array of keys or accessors, outermost first, plots a multi-level category axis: `["year", "quarter"]` places each row at its quarter within its year, labels each tick with its quarter, and labels each year once, centered under its quarters, with a divider between neighboring years. The axis is the chart's discrete axis (a chart without `discrete` infers it, as for any text values); tooltips name every level. See `xConfig`'s `levelConfig`, `levelDividerConfig`, and `levelFormat` for their style and text.
*/
  x(_?: PlotAxisArg): this | PlotAccessor {
    if (arguments.length) {
      const value = axisAccessorInput(_!);
      if (typeof value === "function") {
        this._x = value;
        // Each level of a multi-level axis is named on its own.
        if (Array.isArray(_) && _.length > 1) this._xKey = undefined;
      } else {
        this._x = fieldAccessor(value as string);
        this._xKey = value;
      }
      return this;
    } else return this._x;
  }

  /**
       Accessor function or string key for the secondary x-axis value of each data point.
*/
  x2(_?: PlotAccessorArg): this | PlotAccessor {
    if (arguments.length) {
      if (typeof _ === "function") this._x2 = _;
      else {
        this._x2 = fieldAccessor(_ as string);
        this._x2Key = _;
      }
      return this;
    } else return this._x2;
  }

  /**
      A pass-through to the underlying [Axis](http://d3plus.org/docs/#Axis) config used for the x-axis. Includes additional functionality where passing "auto" as the value for the [scale](http://d3plus.org/docs/#Axis.scale) method will determine if the scale should be "linear" or "log" based on the provided data.
*/
  xConfig(_?: Record<string, unknown>): this | Record<string, unknown> {
    return arguments.length
      ? ((this._xConfig = mergeConfigBag(this, "xConfig", _, this._xConfig)),
        this)
      : this._xConfig;
  }

  /**
      A pass-through to the underlying [Axis](http://d3plus.org/docs/#Axis) config used for the secondary x-axis. Includes additional functionality where passing "auto" as the value for the [scale](http://d3plus.org/docs/#Axis.scale) method will determine if the scale should be "linear" or "log" based on the provided data.
*/
  x2Config(_?: Record<string, unknown>): this | Record<string, unknown> {
    return arguments.length
      ? ((this._x2Config = mergeConfigBag(this, "x2Config", _, this._x2Config)),
        this)
      : this._x2Config;
  }

  /**
      Accessor function or string key for the y-axis value of each data point. An Array of keys or accessors, outermost first, plots a multi-level category axis: `["year", "quarter"]` places each row at its quarter within its year, labels each tick with its quarter, and labels each year once, centered under its quarters, with a divider between neighboring years. The axis is the chart's discrete axis (a chart without `discrete` infers it, as for any text values); tooltips name every level. See `yConfig`'s `levelConfig`, `levelDividerConfig`, and `levelFormat` for their style and text.
*/
  y(_?: PlotAxisArg): this | PlotAccessor {
    if (arguments.length) {
      const value = axisAccessorInput(_!);
      if (typeof value === "function") {
        this._y = value;
        // Each level of a multi-level axis is named on its own.
        if (Array.isArray(_) && _.length > 1) this._yKey = undefined;
      } else {
        this._y = fieldAccessor(value as string);
        this._yKey = value;
      }
      return this;
    } else return this._y;
  }

  /**
       Accessor function or string key for the secondary y-axis value of each data point.
*/
  y2(_?: PlotAccessorArg): this | PlotAccessor {
    if (arguments.length) {
      if (typeof _ === "function") this._y2 = _;
      else {
        this._y2 = fieldAccessor(_ as string);
        this._y2Key = _;
      }
      return this;
    } else return this._y2;
  }

  /**
      A pass-through to the underlying [Axis](http://d3plus.org/docs/#Axis) config used for the y-axis. Includes additional functionality where passing "auto" as the value for the [scale](http://d3plus.org/docs/#Axis.scale) method will determine if the scale should be "linear" or "log" based on the provided data.

*Note:* If a "domain" array is passed to the y-axis config, it will be reversed.
*/
  yConfig(_?: Record<string, unknown>): this | Record<string, unknown> {
    return arguments.length
      ? ((this._yConfig = mergeConfigBag(
          this,
          "yConfig",
          reverseDomain(_),
          this._yConfig,
        )),
        this)
      : this._yConfig;
  }

  /**
      A pass-through to the underlying [Axis](http://d3plus.org/docs/#Axis) config used for the secondary y-axis. Includes additional functionality where passing "auto" as the value for the [scale](http://d3plus.org/docs/#Axis.scale) method will determine if the scale should be "linear" or "log" based on the provided data.
*/
  y2Config(_?: Record<string, unknown>): this | Record<string, unknown> {
    return arguments.length
      ? ((this._y2Config = mergeConfigBag(
          this,
          "y2Config",
          reverseDomain(_),
          this._y2Config,
        )),
        this)
      : this._y2Config;
  }
}

resolvesReset(
  Plot.prototype,
  "backgroundConfig",
  "baseline",
  "confidenceConfig",
  "crosshairConfig",
  "labelConnectorConfig",
  "lineMarkerConfig",
  "trendLineConfig",
  "xConfig",
  "x2Config",
  "yConfig",
  "y2Config",
);
