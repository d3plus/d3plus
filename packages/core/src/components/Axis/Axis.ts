import {extent, min} from "d3-array";
import {select} from "d3-selection";
import type {transition} from "d3-transition";

import {elem} from "@d3plus/dom";
import type {D3Selection} from "@d3plus/dom";

import type {GroupNode} from "@d3plus/render";
import type {SvgRenderer} from "@d3plus/render";

import {TextBox} from "../index.js";
import type Shape from "../../shapes/Shape.js";
import {measureAxis} from "./axisLimit.js";
import {
  axisBarConfig,
  axisBreakConfig,
  axisGridConfig,
  axisMinorGridConfig,
  axisShapeConfig,
  axisTitleConfig,
} from "./axisDefaults.js";
import {timeDataInDomain} from "./timeValues.js";
import {gridValues} from "./axisMinorTicks.js";
import type {AxisBaselineBreak, AxisBreak} from "./axisBreak.js";
import type {AxisLevelLayout} from "./axisLevels.js";
import {axisToScene} from "./axisScene.js";
import {
  buildTickData,
  calculateTicks,
  configureTickShape,
  renderAxisTitle,
} from "./axisRender.js";
import {isNegative} from "./axisRounding.js";
import {BaseClass, paintComponentScene} from "../../utils/index.js";
import type {D3Scale} from "../../utils/index.js";
import {installFluent, mergeConfigBag, resolvesReset} from "../../fluent.js";
import type {ConfigField} from "../../fluent.js";

/** Axis's fluent accessor schema. Config storage lives on `this.schema.<key>`. */
const axisSchema: ConfigField[] = [
  {key: "align", coerce: "identity", default: "middle"},
  {key: "baseline", coerce: "identity", default: 0},
  {key: "baselineBreak", coerce: "identity", default: false},
  {key: "break", coerce: "identity", default: false},
  {key: "crossAt", coerce: "identity"},
  {key: "domain", coerce: "identity", default: [0, 10]},
  {key: "domainTicks", coerce: "identity", default: true},
  {key: "duration", coerce: "identity", default: 600},
  {key: "exponent", coerce: "identity", default: 1},
  {key: "grid", coerce: "identity"},
  {key: "gridLog", coerce: "identity", default: false},
  {key: "gridSize", coerce: "identity"},
  {key: "height", coerce: "identity", default: 400},
  {key: "labels", coerce: "identity"},
  {key: "labelOffset", coerce: "identity", default: false},
  {key: "levelConfig", merge: true, factory: () => ({})},
  {key: "levelDividerConfig", merge: true, factory: () => ({})},
  {key: "levelFormat", coerce: "identity"},
  {key: "levels", coerce: "identity"},
  {key: "fixedSize", coerce: "identity"},
  {key: "maxSize", coerce: "identity"},
  {key: "minorGrid", coerce: "identity", default: false},
  {key: "minorTicks", coerce: "identity"},
  {key: "minSize", coerce: "identity"},
  {key: "outerSize", coerce: "identity", default: 0},
  {key: "padding", coerce: "identity", default: 5},
  {key: "paddingInner", coerce: "identity", default: 0.1},
  {key: "paddingOuter", coerce: "identity", default: 0.1},
  {key: "range", coerce: "identity"},
  {key: "rangeBreaks", coerce: "identity", default: false},
  {key: "renderMode", coerce: "identity", default: "full"},
  {key: "reverse", coerce: "identity", default: false},
  {key: "rotatedTickFormat", coerce: "identity"},
  {key: "rounding", coerce: "identity", default: "none"},
  {key: "roundingInsideMinPrefix", coerce: "identity", default: "< "},
  {key: "roundingInsideMinSuffix", coerce: "identity", default: ""},
  {key: "roundingInsideMaxPrefix", coerce: "identity", default: ""},
  {key: "roundingInsideMaxSuffix", coerce: "identity", default: "+"},
  {key: "scaleAlign", coerce: "identity", default: 0.5},
  {key: "scalePadding", coerce: "identity", default: 0.5},
  {key: "shape", coerce: "identity", default: "Line"},
  {key: "tickFormat", coerce: "identity"},
  {key: "tickLabelPosition", coerce: "identity", default: "tick"},
  {key: "ticks", coerce: "identity"},
  {key: "tickSize", coerce: "identity", default: 8},
  {key: "tickSuffix", coerce: "identity", default: "normal"},
  {key: "tickUnit", coerce: "identity"},
  {key: "tickTooltip", coerce: "identity"},
  {key: "timeLevels", coerce: "identity", default: true},
  {key: "timeLocale", coerce: "identity", default: undefined},
  {key: "title", coerce: "identity"},
  {key: "titleTooltip", coerce: "identity"},
  {key: "utc", coerce: "identity", default: false},
  {key: "width", coerce: "identity", default: 400},
];

/**
    Creates an SVG scale based on an array of data.
*/
export default class Axis extends BaseClass {
  static readonly _displayName: string = "Axis";
  // installFluent generates the config accessors (scale, domain, ticks, …) at
  // runtime; the index signature lets callers reach them through the type.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
  _select!: D3Selection;
  _data: unknown[];
  /**
      Where the last layout pass centers each label, by value, when the axis
      centers its labels in the periods they name (see `tickLabelPosition`).
  */
  _periodPositions?: Map<number, number>;
  /**
      The minor tick values the last layout pass picked (see
      `minorTickValues`): a log axis lists its multiples of each power of
      ten even when it draws no minor ticks, for `gridLog`.
  */
  _minorTickValues: number[] = [];
  _minorGridLineData?: {id: unknown}[];
  /** Whether `scale("auto")` was set, so each layout pass picks the scale. */
  _autoScale = false;
  /** The `data` values the scale reads, set by the layout pass (see `axisScaleData`). */
  _scaleData: unknown[] = [];
  /** Whether the last layout pass rotated the labels (see `labelRotation`). */
  _labelRotation: boolean | undefined;
  /** The angle the last layout pass rotated the labels by (0 when flat). */
  _labelAngle = 0;
  /** Whether the last layout pass slanted the labels (see `settingTurn`). */
  _labelSlant = false;
  /** The configured `labelRotation`: `undefined` lets the layout decide. */
  _labelRotationSetting: boolean | number | undefined;
  _margin: Record<string, number>;
  _outerBounds: Record<string, number>;
  /** The measured size of the tick-label/title space, before margins (see `fixedSize`). */
  _labelSpace?: number;
  /** The outer level rows the last layout pass laid out (see `levels`). */
  _levelLayout?: AxisLevelLayout;
  /** How far past the axis line the room `outerSize` keeps starts, as the last layout pass left it. */
  _outerStart?: number;
  /**
      The label that writes the axis's unit at `tickUnit.position: "top"`: the
      top of the labels drawn, once the paint pass knows them (see
      `withTickUnit`).
  */
  _unitLabel?: unknown;
  /**
      How far slanted labels reach past the start and end of the range, set
      by the layout pass (see `labelRotation`). A Plot makes room for them
      when its range is fixed.
  */
  _labelOverflow: [number, number] = [0, 0];
  /**
      Whether the `maxSize` is the chart's own default limit (see
      `defaultMaxSize`), which lets one line of labels and the title take
      more than it.
  */
  _softMaxSize = false;
  /**
      Whether a vertical axis hides labels to give the ones it shows more
      lines (see `thinForLines`): a bucketed ColorScale's.
  */
  _thinForLines = false;
  /** Whether the last layout pass left the title out to fit `maxSize` (see `measureAxis`). */
  _dropTitle = false;
  /**
      How the last layout pass fit `maxSize`: how many shown labels it left
      out, and the room the labels had (see `limitLabels`).
  */
  _limited?: {dropped: number; room: number};
  _position!: {
    horizontal: boolean;
    width: string;
    height: string;
    x: string;
    y: string;
    opposite: string;
  };
  _tickUnit: number;
  _titleClass: TextBox;
  // Stored render() intermediate (the compute-mode tick Shape) so toScene()
  // can compose it natively. Type-only import avoids the components↔shapes
  // runtime cycle.
  _tickShape?: Shape;
  _gridLineData?: {id: unknown}[];
  _d3Scale: D3Scale | null = null;
  _d3ScaleNegative: D3Scale | null = null;
  /**
      Whether the domain is handed over last value first, as a Plot hands its
      y axes theirs (they run bottom to top). Tick tooltips count a
      categorical axis's labels from the domain's start (see `tickRank`).
  */
  _domainEndFirst = false;
  /** The active baseline break, set by the layout pass (see `baselineBreak`). */
  _baselineBreak: AxisBaselineBreak | null = null;
  /** Every active break (baseline and explicit), set by the layout pass. */
  _breaks: AxisBreak[] = [];
  _group!: D3Selection;
  _lastScale: ((d: unknown) => number) | undefined;
  _availableTicks: unknown[];
  _visibleTicks: unknown[];
  _transition!: ReturnType<typeof transition>;
  _userFormat: ((d: unknown) => string) | false | undefined;
  /** The tick label formatter the last layout pass resolved (`tickFormat`, else the scale's default). */
  _labelFormat?: (d: unknown) => string;
  /**
      The labels the last layout pass drew (all of them until it thins any).
      Date labels read which of them carry the year (see `formatDate`).
  */
  _shownLabels?: unknown[];
  /**
      Which of the label lists the layout pass is trying, when `labels` holds
      a list of them (see `labelSets`).
  */
  _labelSet?: number;
  // Standalone scene renderer (used when rendered on its own, not inside a
  // Viz). Reused across re-renders by paintComponentScene().
  _sceneRenderer?: SvgRenderer;
  // Subclasses (Timeline) that paint after their own post-super render work
  // set this so Axis.render() doesn't paint a half-built scene.
  _managesOwnScenePaint?: boolean;

  /**
      Invoked when creating a new class instance, and sets any default parameters.
      @private
*/
  constructor() {
    super();
    installFluent(this, axisSchema);

    this.schema.scale = "linear";
    this._data = [];
    this._labelRotation = false;
    this._labelRotationSetting = undefined;
    this.schema.barConfig = axisBarConfig(this);
    this.schema.baselineBreakConfig = axisBreakConfig(this);
    this.schema.breakConfig = axisBreakConfig(this);
    this.schema.gridConfig = axisGridConfig(this);
    this.schema.minorGridConfig = axisMinorGridConfig(this);
    this.orient("bottom");
    this._outerBounds = {width: 0, height: 0, x: 0, y: 0};
    this.schema.shapeConfig = axisShapeConfig(this);
    this._tickUnit = 0;
    this._titleClass = new TextBox();
    this.schema.titleConfig = axisTitleConfig(this);
    this._margin = {top: 0, right: 0, bottom: 0, left: 0};
    this._availableTicks = [];
    this._visibleTicks = [];
    this._constructed(new.target, Axis);
  }

  /**
      Returns the scale's domain, taking into account negative and positive log
      scales and reaching to a baseline break's baseline.
      @private
*/
  _getDomain(): unknown[] {
    let ticks: unknown[] = [];
    if (this._d3ScaleNegative) ticks = this._d3ScaleNegative.domain();
    if (this._d3Scale) ticks = ticks.concat(this._d3Scale.domain());
    // A baseline break extends the axis to its baseline.
    if (this._baselineBreak) ticks = ticks.concat([this._baselineBreak.value]);

    const domain = ["band", "ordinal", "point"].includes(this.schema.scale)
      ? ticks
      : extent(ticks as number[]);
    return (ticks[0] as number) > (ticks[1] as number)
      ? (domain as unknown[]).reverse()
      : (domain as unknown[]);
  }

  /**
      The scale's domain (or its negative log half's, with `negative`) in the
      order it was given, undoing `reverse`.
      @private
*/
  _givenDomain(negative = false): unknown[] {
    const domain = (negative ? this._d3ScaleNegative : this._d3Scale)!.domain();
    return this.schema.reverse ? domain.slice().reverse() : domain;
  }

  /**
      Returns a value's scale position, taking into account negative and positive log scales.
      @param d @private
*/
  _getPosition(d: unknown): number {
    if (this.schema.scale === "log") {
      if (d === 0) {
        // 0 draws where the split meets, or at the end nearest zero.
        const scale = (this._d3Scale || this._d3ScaleNegative)!;
        const domain = scale.domain() as number[];
        const [first, last] = [domain[0], domain[domain.length - 1]];
        return scale(Math.abs(first) < Math.abs(last) ? first : last) as number;
      }
      const scale = isNegative(d as number)
        ? this._d3ScaleNegative
        : this._d3Scale;
      return scale ? scale(d as number) : 0;
    }
    return this._d3Scale ? this._d3Scale(d as number | string | Date) : 0;
  }

  /**
      Returns the scale's range, taking into account negative and positive log scales.
      @private
*/
  _getRange(): unknown[] {
    let ticks: unknown[] = [];
    if (this._d3ScaleNegative) ticks = this._d3ScaleNegative.range();
    if (this._d3Scale) ticks = ticks.concat(this._d3Scale.range());
    if (this._baselineBreak) ticks.push(this._baselineBreak.position);
    return (ticks[0] as number) > (ticks[1] as number)
      ? (extent(ticks as number[]) as unknown[]).reverse()
      : (extent(ticks as number[]) as unknown[]);
  }

  /**
      Returns the scale's labels, taking into account negative and positive log scales.
      @private
*/
  _getLabels(): unknown[] {
    let labels: unknown[] = [];
    if (this._d3ScaleNegative)
      labels = labels.concat(
        calculateTicks.bind(this)(this._d3ScaleNegative, false),
      );
    if (this._d3Scale)
      labels = labels.concat(calculateTicks.bind(this)(this._d3Scale, false));
    if (this.schema.scale === "log") {
      const diverging =
        labels.some((d: unknown) => isNegative(d as number)) &&
        labels.some((d: unknown) => (d as number) > 0);
      if (diverging) {
        const minValue = min([
          ...(this._d3ScaleNegative!.domain() as number[]).map(Math.abs),
          ...(this._d3Scale!.domain() as number[]),
        ]);
        // add minValue if it does not exist, and should
        if (!labels.includes(minValue)) {
          labels.splice(
            labels.findIndex((d: unknown) => (d as number) > minValue!),
            0,
            minValue,
          );
        }
        // remove -minValue if minValue also exists
        if (labels.includes(-minValue!) && labels.includes(minValue)) {
          labels.splice(labels.indexOf(-minValue!), 1);
        }
      }
    }
    return labels;
  }

  /**
      Returns the scale's ticks, taking into account negative and positive log scales.
      @private
*/
  _getTicks(): unknown[] {
    const tickData =
      this.schema.scale === "time" && this._d3Scale
        ? timeDataInDomain(this._scaleData as Date[], this._d3Scale)
        : this._scaleData;
    if (
      ["band", "ordinal", "point", "time"].includes(this.schema.scale) &&
      tickData.length &&
      tickData.length < this.schema.width / 4
    ) {
      return tickData;
    }
    let ticks: unknown[] = [];
    if (this._d3ScaleNegative)
      ticks = ticks.concat(
        calculateTicks.bind(this)(this._d3ScaleNegative, true),
      );
    if (this._d3Scale)
      ticks = ticks.concat(calculateTicks.bind(this)(this._d3Scale, true));
    if (this.schema.scale === "log" && ticks.includes(-1) && ticks.includes(1))
      ticks.splice(ticks.indexOf(-1), 1);
    return ticks;
  }

  /**
      Produces a backend-agnostic scene graph for this axis with no DOM dependency:
      gridlines + domain bar emitted natively, tick marks/labels composed from the
      tick Shape's toScene(), and the title from the title TextBox's toScene().
*/
  toScene(): GroupNode {
    return axisToScene(this);
  }

  /**
      Renders the current Axis to the page.
    @param callback Optional callback invoked after rendering completes.
*/
  render(callback?: (...args: unknown[]) => unknown): this {
    /**
     * In `renderMode("compute")` the axis is scene-only — the caller will
     * read `toScene()`, not the DOM. We skip creating any SVG element at
     * all: the elem() calls later in render() are no-ops when `_select`
     * is undefined (d3-selection.select(undefined) yields a null-wrapped
     * selection whose .append/.select on it short-circuit). This also
     * fixes the "every Axis instance holds a detached svg forever" leak
     * — Plot has four long-lived axes and was accumulating 4 detached
     * SVGs per chart instance.
     *
     * In `renderMode("full")` with `_select` unset, we create a
     * body-attached svg so standalone `new Axis().render()` works.
     */
    if (this._select === void 0 && this.schema.renderMode !== "compute") {
      // Timeline (`_managesOwnScenePaint`) paints its own brush + play-button
      // DOM into this root, so it needs a real <svg>. A plain Axis paints
      // through `paintComponentScene`, whose renderer creates the single <svg> —
      // so mount it into a <div>, since an <svg> container would nest a second.
      if (this._managesOwnScenePaint) {
        const svgNode = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "svg",
        );
        svgNode.setAttribute("width", `${this.schema.width}px`);
        svgNode.setAttribute("height", `${this.schema.height}px`);
        document.body.appendChild(svgNode);
        this.select(svgNode as unknown as HTMLElement);
      } else {
        const div = document.createElement("div");
        document.body.appendChild(div);
        this.select(div as unknown as HTMLElement);
      }
    }

    // Pure layout pass. `measureAxis(this)` constructs the d3 scale, picks
    // ticks, runs label textWrap, and computes outerBounds — no DOM, no
    // rendering. It mutates `this._d3Scale`/`_outerBounds`/`_margin` etc. for
    // consumers reading off the instance, and returns the local layout
    // artifacts the paint phase below consumes. The standalone `measureAxis`
    // lives in axisLayout.ts so Plot test-axes can drive it without a class
    // instance at all (any AxisLike object works).
    const measure = measureAxis(this);
    const {ticks, labels} = measure;

    const parent = this._select;

    // Skip the wrapper group only when in compute mode WITHOUT a real
    // `_select` (the standalone compute path used by Plot's axes — toScene
    // is the consumer, no DOM mount needed). When `_select` is set, the
    // group still mounts because consumers (Timeline extends Axis and
    // calls `elem("g.brushGroup", {parent: this._group})` after super
    // render) expect it.
    const standaloneCompute =
      this.schema.renderMode === "compute" &&
      (this._select === void 0 ||
        this._select === null ||
        (typeof this._select.node === "function" &&
          this._select.node() === null));
    const group = standaloneCompute
      ? null
      : elem(`g#d3plus-Axis-${this._uuid}`, {parent});
    this._group = group as D3Selection;

    // Scene-only: grid lines are emitted natively by toScene() via
    // gridLinePoints() from these. No <line> DOM.
    const grid = gridValues(this, ticks, labels);
    this._gridLineData = grid.major.map((d: unknown) => ({id: d}));
    this._minorGridLineData = grid.minor.map((d: unknown) => ({id: d}));

    // Tick marks/labels and the title are composed in compute mode by
    // axisRender helpers; toScene() reads the resulting _tickShape/_titleClass.
    // The domain bar is emitted natively by toScene() via _barLinePoints().
    const tickData = buildTickData(this, measure);
    configureTickShape(this, tickData);
    renderAxisTitle(this, measure, group);

    this._lastScale = this._getPosition.bind(this);

    // Standalone render: paint the scene into the user's `_select`. Inside a
    // Viz the axis runs in compute mode and the Viz composes its toScene(), so
    // skip both compute mode and subclasses that paint themselves (Timeline).
    if (this.schema.renderMode !== "compute" && !this._managesOwnScenePaint)
      paintComponentScene(this);

    if (callback) setTimeout(callback, this.schema.duration + 100);

    return this;
  }

  /**
      Axis line style.
*/
  barConfig(): Record<string, unknown>;
  barConfig(_: Record<string, unknown>): this;
  barConfig(_?: Record<string, unknown>): unknown {
    return arguments.length
      ? ((this.schema.barConfig = mergeConfigBag(this, "barConfig", _)), this)
      : this.schema.barConfig;
  }

  /**
      Style of the breaks set with `break`: `space` (pixels of axis each break
      occupies), `spaceMin` (the least `space` a break shrinks to when the
      axis is too short to hold `space` and leave twice that for the data;
      by default such a break is dropped), `gap` (pixels between its two
      marks, where the axis line is not drawn; it shrinks with the break),
      `size` (length of each mark, drawn outward from the axis
      line on the tick side so it never reaches into the plot), `angle`
      (degrees each mark tilts from perpendicular), `lines` (whether a Plot
      runs a line across the plot from each mark, default `true`),
      `lineConfig` (those lines' style — `stroke`, `stroke-width`, … — over
      the axis line's `barConfig` style), `mask` (whether a Plot cuts the gap between the
      lines across the shapes, default `true`), plus `stroke`/`stroke-width`
      and other line styles for the marks.
*/
  breakConfig(): Record<string, unknown>;
  breakConfig(_: Record<string, unknown>): this;
  breakConfig(_?: Record<string, unknown>): unknown {
    return arguments.length
      ? ((this.schema.breakConfig = mergeConfigBag(this, "breakConfig", _)),
        this)
      : this.schema.breakConfig;
  }

  /**
      Style of the break drawn when `baselineBreak` is on and the domain stops
      short of `baseline`: `space` (pixels of axis between the baseline tick
      and the first tick after the break), `gap` (pixels between the two
      break marks, where the axis line is not drawn), `size` (length of each
      mark, drawn outward from the axis line on the tick side so it never
      reaches into the plot), `angle` (degrees each mark tilts from
      perpendicular), `lines` and `lineConfig` (the lines a Plot runs across
      the plot from each mark, as in `breakConfig`), `mask` (whether a Plot
      cuts the gap between those lines across the shapes, default `true`),
      plus `stroke`/`stroke-width` and other line styles for the marks.
*/
  baselineBreakConfig(): Record<string, unknown>;
  baselineBreakConfig(_: Record<string, unknown>): this;
  baselineBreakConfig(_?: Record<string, unknown>): unknown {
    return arguments.length
      ? ((this.schema.baselineBreakConfig = mergeConfigBag(
          this,
          "baselineBreakConfig",
          _,
        )),
        this)
      : this.schema.baselineBreakConfig;
  }

  /**
      An array of data points, which helps determine which ticks should be shown and which time resolution should be displayed.
*/
  data(): unknown[];
  data(_: unknown[]): this;
  data(_?: unknown[]): unknown {
    return arguments.length ? ((this._data = _!), this) : this._data;
  }

  /**
      Grid config of the axis.
*/
  gridConfig(): Record<string, unknown>;
  gridConfig(_: Record<string, unknown>): this;
  gridConfig(_?: Record<string, unknown>): unknown {
    return arguments.length
      ? ((this.schema.gridConfig = mergeConfigBag(this, "gridConfig", _)), this)
      : this.schema.gridConfig;
  }

  /**
      Style of the `minorGrid` lines: `stroke`, `stroke-width`,
      `stroke-opacity`, `stroke-dasharray`, … (default: the grid color at
      half opacity).
*/
  minorGridConfig(): Record<string, unknown>;
  minorGridConfig(_: Record<string, unknown>): this;
  minorGridConfig(_?: Record<string, unknown>): unknown {
    return arguments.length
      ? ((this.schema.minorGridConfig = mergeConfigBag(
          this,
          "minorGridConfig",
          _,
        )),
        this)
      : this.schema.minorGridConfig;
  }

  /**
      Whether to rotate the axis labels, and by how much. `true` rotates
      them -90 degrees and `false` keeps them flat. Left `undefined` (the
      default), a horizontal axis of categories rotates its labels when any
      label would not fit its share of the axis whole (a word dropped, cut
      off, or broken across lines) or would overlap its neighbor: they
      slant 30 degrees (-30 on a bottom axis, 30 on a top one), or stand at
      -90 when even slanted they would leave more labels cut short or
      hidden. A vertical axis never rotates its labels on its own. A number
      rotates them by that many degrees (clockwise, so `-45` rises to the
      right): each label hangs off the axis from the end of its text
      nearest the axis, which sits across from its tick, so on a bottom
      axis a negative angle ends each label at its tick and a positive one
      starts it there. Angles outside -90 to 90 turn a half turn to read
      left to right (`135` draws as `-45`), and `0` keeps the labels flat.
      Slanted labels wrap between words onto up to three lines, as many as
      fit between neighboring labels, so they reach less far from the
      axis. Labels that still overlap once rotated are thinned evenly.
*/
  labelRotation(): boolean | number | undefined;
  labelRotation(_: boolean | number | undefined): this;
  labelRotation(_?: boolean | number): boolean | number | undefined | this {
    return arguments.length
      ? ((this._labelRotationSetting = _), this)
      : this._labelRotationSetting;
  }

  /**
      The axis's scale (see `AxisConfig.scale`). `"utc"` sets a time scale
      read in UTC, as `scale("time")` with `utc(true)` does, and `"auto"`
      picks one for the axis's data (else its domain) on each render: time
      for Dates, band for strings, and log or linear for numbers. After a
      render, the getter returns the scale `"auto"` picked.
*/
  scale(): string;
  scale(_: string): this;
  scale(_?: string): string | this {
    if (!arguments.length) return this.schema.scale;
    // `"auto"` picks a scale on each layout pass (see `resolveAutoScale`).
    this._autoScale = _ === "auto";
    if (_ === "utc") {
      this.schema.scale = "time";
      this.schema.utc = true;
    } else this.schema.scale = _;
    return this;
  }

  /**
      The orientation of the shape.
*/
  orient(): string;
  orient(_: string): this;
  orient(_?: string): string | this {
    if (arguments.length) {
      const horizontal = ["top", "bottom"].includes(_!),
        opps: Record<string, string> = {
          top: "bottom",
          right: "left",
          bottom: "top",
          left: "right",
        };

      this._position = {
        horizontal,
        width: horizontal ? "width" : "height",
        height: horizontal ? "height" : "width",
        x: horizontal ? "x" : "y",
        y: horizontal ? "y" : "x",
        opposite: opps[_!],
      };

      return ((this.schema.orient = _!), this);
    }
    return this.schema.orient;
  }

  /**
      Returns the outer bounds of the axis content. Must be called after rendering.
      @example
{"width": 180, "height": 24, "x": 10, "y": 20}
*/
  outerBounds(): Record<string, number> {
    return this._outerBounds;
  }

  /**
      Runs the layout pass only — scale construction, tick selection, label
      textWrap, and outerBounds — with **no DOM access**. After it returns,
      `outerBounds()` / `_d3Scale` / `_getPosition()` are populated exactly as
      they would be after a full `render()`, but no `<svg>`, `<g>`, tick shapes,
      or label TextBoxes are created. Answers "how much room will this axis
      need?" without rendering; Plot uses it to size its test-axes. Delegates to
      the standalone `measureAxis(axis)` in axisLayout.ts, so callers can run
      layout without owning an Axis instance.
  */
  measure(): this {
    measureAxis(this);
    return this;
  }

  /**
      The SVG container element as a d3 selector or DOM element.

      Passing `null` or `undefined` deliberately leaves the axis unmounted
      — `renderMode("compute")` plus `select(null)` produces a
      scene-only axis (no detached SVG fallback). This is the formal
      contract callers in `plotPaint` use to compute axis layout without
      mounting DOM.
*/
  select(): D3Selection;
  select(_: string | HTMLElement | null | undefined): this;
  select(_?: string | HTMLElement | null): unknown {
    if (!arguments.length) return this._select;
    if (_ == null) {
      this._select = undefined as unknown as D3Selection;
    } else {
      this._select = select(_ as never) as unknown as D3Selection;
    }
    return this;
  }

  /**
      Tick style of the axis.
*/
  shapeConfig(): Record<string, unknown>;
  shapeConfig(_: Record<string, unknown>): this;
  shapeConfig(_?: Record<string, unknown>): unknown {
    return arguments.length
      ? ((this.schema.shapeConfig = mergeConfigBag(this, "shapeConfig", _)),
        this)
      : this.schema.shapeConfig;
  }

  /**
      Title configuration of the axis.
*/
  titleConfig(): Record<string, unknown>;
  titleConfig(_: Record<string, unknown>): this;
  titleConfig(_?: Record<string, unknown>): unknown {
    return arguments.length
      ? ((this.schema.titleConfig = mergeConfigBag(this, "titleConfig", _)),
        this)
      : this.schema.titleConfig;
  }
}

/* ============================== free function ============================== */

/**
    Pure-function entry point for axis layout. Given a fully configured
    `Axis` instance, runs the layout pass (no DOM) and returns a fresh result
    bag — bounds, the d3 scale(s), a `getPosition` projector, plus the
    laid-out tick state.

    Callers who don't want to manage an Axis instance long-term can build
    one on the fly, call this, and discard:

    ```ts
    const axis = new AxisBottom()
      .domain([0, 100])
      .width(800).height(400)
      .data(data)
      .config(userAxisConfig);
    const layout = computeAxisLayout(axis);
    // layout.bounds, layout.getPosition, layout.d3Scale all populated.
    ```

    This is the "no temp DOM, no test svg" path Plot's `_xTest`/`_yTest`
    consume — see Plot._draw. Internally this is a thin wrapper over
    `axis.measure()` returning a frozen snapshot of the laid-out state.
*/
export interface AxisLayout {
  bounds: Record<string, number>;
  d3Scale: D3Scale | null;
  d3ScaleNegative: D3Scale | null;
  getPosition: (d: unknown) => number;
  availableTicks: unknown[];
  visibleTicks: unknown[];
  margin: Record<string, number>;
}

export function computeAxisLayout(axis: Axis): AxisLayout {
  // Free function from axisLayout.ts. Mutates `axis` (so instance-slot
  // readers stay in sync) and returns the layout artifacts; we re-shape
  // its result + the mutated instance fields into the stable `AxisLayout` API.
  measureAxis(axis);
  return {
    bounds: axis._outerBounds,
    d3Scale: axis._d3Scale,
    d3ScaleNegative: axis._d3ScaleNegative,
    getPosition: (d: unknown) => axis._getPosition(d),
    availableTicks: axis._availableTicks,
    visibleTicks: axis._visibleTicks,
    margin: axis._margin,
  };
}

resolvesReset(
  Axis.prototype,
  "barConfig",
  "breakConfig",
  "baselineBreakConfig",
  "gridConfig",
  "minorGridConfig",
  "shapeConfig",
  "titleConfig",
);

// Re-export the standalone `measureAxis` and its result type so consumers
// can import them from the same module as the Axis class.
export {measureAxis} from "./axisLimit.js";
export type {AxisLayoutResult} from "./axisLayout.js";
