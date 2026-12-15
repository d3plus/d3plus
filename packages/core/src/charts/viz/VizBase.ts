import {select} from "d3-selection";

import {unique} from "@d3plus/data";
import {fontFamilyStringify} from "@d3plus/text";
import type {DataPoint} from "@d3plus/data";
import {date} from "@d3plus/dom";

import {BaseClass, constant} from "../../utils/index.js";
import {fieldAccessor} from "../../utils/fieldAccessor.js";
import {coerceFacet} from "../facet/facetConfig.js";
import type {FacetConfig} from "../facet/facetConfig.js";
import {dropLegendHistory} from "./history.js";
import {broadcastLink} from "./linkGroup.js";
import {broadcastLinkFilter} from "./linkFilter.js";
import {shapeHoverEnabled} from "./shapeHover.js";
import {appendData} from "./appendRows.js";
import type {AppendOptions} from "./appendRows.js";
import {dataChanged} from "./dataChanged.js";
import {
  groupLevelAccessor,
  groupLevelAgg,
  groupLevelKey,
} from "./groupByLevels.js";
import {setLoaderValue} from "./loaderFormat.js";
import {stopDataPolling} from "./vizDataPolling.js";
import {setZoomBrush, zoomBy} from "../drawSteps/zoomActions.js";
import {isBrushing} from "../drawSteps/zoomControlsMarkup.js";
import {currentSelection, setSelection} from "../drawSteps/selectActions.js";
import type {SelectionValue} from "../drawSteps/selectActions.js";
import type Viz from "./Viz.js";
import type {VizFieldKey} from "./vizFields.js";
import {timeIntervalSource} from "./timeIntervalState.js";
import type {VizInstance} from "./vizTypes.js";
import {isPlainObject, mergeConfigBag, resolvesReset} from "../../fluent.js";
import type {D3plusConfig} from "../../utils/index.js";
import validateShapeConfig from "../../shapes/validateShapeConfig.js";
import {displayName} from "../../utils/displayName.js";

/** The accessors `vizFields` generates, typed from their `D3plusConfig` properties. */
type VizFieldAccessors = {
  [K in VizFieldKey]-?: {
    (): D3plusConfig[K];
    (value: D3plusConfig[K]): VizBase;
  };
};

// The generated accessors are installed at runtime; this declares them on the
// class (the merge is the point, so the class below needs no implementation).
/* eslint-disable @typescript-eslint/no-unsafe-declaration-merging */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface VizBase extends VizFieldAccessors {}

/**
    The fluent config accessors shared by every Viz chart that need more than
    storing their value (most are generated from `vizFields.ts`), and the
    zoom actions; `Viz` adds the render lifecycle.
*/
class VizBase extends BaseClass {
  static readonly _displayName: string = "VizBase";
  // installFluent generates the config accessors (data, sum, x, …) and the
  // pipeline stamps derived `_`-prefixed state at runtime; the index signature
  // lets the chart code reach both through the type (same rationale as the
  // shape/component classes).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;

  /**
      The active callback function for highlighting shapes.
*/
  active(
    _?: ((d: DataPoint, i: number) => boolean) | false,
  ): this | ((d: DataPoint, i: number) => boolean) | false {
    if (!arguments.length) return this._active;
    this._active = _;

    // See hover(): scene-rendered charts dim via the scene's
    // interaction-opacity pass, so repaint to apply/clear active state.
    if (this.schema.shapeConfig.activeOpacity !== 1 && this._sceneRenderer)
      this._scheduleSceneRepaint();

    broadcastLink(this as unknown as VizInstance, "active", _);
    broadcastLinkFilter(this as unknown as VizInstance);
    return this;
  }

  /**
      The primary data array used to draw the visualization. The value passed should be an *Array* of objects or a *String* representing a filepath or URL to be loaded. The following filetypes are supported: `csv`, `tsv`, `txt`, and `json`.

If your data URL needs specific headers to be set, an Object with a "url" and "headers" (or any other `fetch` request option) may also be passed. An Object with any other key is a data row, not a request.

To transform the data before it is drawn (for example, a JSON API that returns its headers split from its values), set `dataFormat`. Passing a formatter as a second argument to this method sets `dataFormat`; calling it with only data keeps the current `dataFormat`.

To re-fetch a URL on an interval and redraw when its data changes, set `dataPollingInterval`; each poll runs `dataFormat`.

Defaults to an empty array (`[]`).
    @param _ The data array or a URL string to load data from.
    @param f Sets `dataFormat`.
  */
  data(
    _?: DataPoint[] | string | {url: string; headers: Record<string, string>},
    f?: (data: DataPoint[]) => DataPoint[] | Record<string, unknown>,
  ): this | DataPoint[] {
    if (arguments.length) {
      setLoaderValue(this, "data", arguments.length > 1 ? [_, f] : [_]);
      this._hidden = [];
      this._solo = [];
      dropLegendHistory(this as unknown as VizInstance);
      if (this._userData && dataChanged(_, this._userData)) {
        this.schema.timeFilter = false;
        this._timelineSelection = false;
      }
      this._userData = _;
      this._dataSignature = undefined;
      stopDataPolling(this as unknown as Viz);
      return this;
    }
    return timeIntervalSource(this as unknown as VizInstance);
  }

  /**
      Notes drawn on the chart. On every chart: `"Callout"` (wrapped text joined to a mark by a connector, placed clear of the marks unless it sets `dx`/`dy`; see `CalloutAnnotation`) and `"Enclose"` (an outline around the marks it names; see `EncloseAnnotation`). A callout row names its mark by `id` (the chart's `groupBy` value; of several marks with that id, such as a line's points, the last: the largest x value on a Plot with a discrete x axis, else the last drawn), or a callout's `filter` picks the marks (once per id, at the last of its rows the filter keeps, by the same rule); on a Plot a row can instead give `x`/`y` values. Plots also draw `"Bracket"` (a bracket outside the plot, past the axis labels, spanning two values; see `BracketAnnotation`), `"ReferenceLine"` and `"ReferenceBand"` (what `referenceLines` and `referenceBands` expand into, `draggable` included), and custom shapes: a [Shape](http://d3plus.org/docs/#Shape) config object with a `shape` key naming the Shape class to use (`"Rect"`, `"Line"`, …). Each takes an optional `layer`, `"back"` or `"front"` of the data marks. On a chart without axes, annotations follow its zoom and pan, and the kinds that need axes are skipped with a console warning; enclosures draw in front of the marks with no fill unless they set `layer` or `fill`. On every chart an annotation fades with its marks on hover, active and highlight: a callout naming its mark by `id` (or picked by `filter`) with the mark its arrow points at, an enclosure once every mark it takes in fades; a callout placed by x/y values or `"plot"` fractions stays lit. Takes one annotation or an array of them.
*/
  annotations(_?: unknown): this | unknown[] {
    return arguments.length
      ? ((this._annotations = _ instanceof Array ? _ : [_]), this)
      : (this._annotations ?? []);
  }

  /**
      Adds rows to the chart's data and redraws it: lines extend, the axes
      slide to take in the new rows, and every mark already drawn tweens to
      its new place rather than redrawing. Appends that land before the next
      animation frame share one redraw.

`options.window` drops the oldest rows: a number keeps the latest that many rows, and a time span (`"5 minutes"`, `"90s"`, `"300000ms"`, `"1.5 hours"`; units from `ms` to `weeks`) keeps the rows within that span of the latest time, read from `time`, or else from the discrete axis (a LinePlot's `x`).

Unlike setting `data`, appending keeps the series a viewer hid or soloed in the legend and the period they picked on the timeline. Rows are added to the data the chart holds, after any `dataFormat`; a later poll (see `dataPollingInterval`) replaces them.
      @param rows A row, or an array of rows, oldest first.
      @param options `{window}`: the rows to keep.
  */
  append(rows: DataPoint | DataPoint[], options?: AppendOptions): this {
    appendData(this as unknown as VizInstance, rows, options);
    return this;
  }

  /**
      Splits the chart into small multiples: a grid of equally sized panels, one per distinct value of this data key or accessor, each drawing the chart for that value's rows. The panels share one legend, color scale, title, and timeline, color each series the same way, and hover, tooltips, and legend clicks apply across all of them. Pass `false` to draw a single chart. See `facetConfig` for the grid's layout and shared scales.
*/
  facet(
    _?: string | ((d: DataPoint, i: number) => unknown) | false,
  ): this | ((d: DataPoint, i: number) => unknown) | undefined {
    if (!arguments.length) return this.schema.facet;
    this.schema.facet = coerceFacet(_);
    return this;
  }

  /**
      Configuration for small multiples (see `facet`), merged into the current config:
      - `columns` / `rows`: the grid's shape. Chosen by default to make the panels as large as the chart's shape allows.
      - `padding`: the space between panels, in pixels (default `20`).
      - `sort`: panel order — `"ascending"` (default), `"descending"`, `"data"` (first appearance), a comparator over facet values, or an Array of values.
      - `scales`: `"shared"` (default) gives every panel of a chart with axes the same x/y domains; `"independent"` fits each panel to its own rows. Funnel defaults to `"independent"` (each panel sized to its own widest stage); `"shared"` sizes every panel against the widest stage across all panels. PolarArea, RadialBar, RadialLine and RadialArea default to `"independent"` (each panel's rings and ticks fit its own values); `"shared"` gives every panel the same value domain.
      - `axes`: with shared scales, `"outer"` (default) labels the axes only along the grid's left and bottom edges; `"all"` labels every panel. An object sets each axis on its own, as in `{x: "all", y: "outer"}`: every panel labels its x axis, only the left column labels its y axis, and the panels' plot areas line up. BumpChart defaults to `"all"`, and Marimekko labels its categories on every panel and its 0–100% share axis only along the outer edge, even with independent scales.
      - `title`: a `(value, data) => string` function for each panel's title, or `false` to hide panel titles.
      - `titleConfig`: TextBox config for the panel titles (`fontSize`, `fontWeight`, `fontColor`, `textAnchor`, `padding`, …).
      - `layout`: places each panel on a map-shaped grid: `"us-states"`, `"eu-countries"`, `"world-regions"`, or `{[value]: [row, column]}`. Empty cells stay empty, values the grid lacks are left out with a warning, and a named grid titles panels with short codes, showing the full name on hover and heading its marks' tooltips with it.
*/
  facetConfig(): FacetConfig;
  facetConfig(_: FacetConfig): this;
  facetConfig(_?: FacetConfig): this | FacetConfig {
    if (!arguments.length) return this.schema.facetConfig;
    this.schema.facetConfig = mergeConfigBag(this, "facetConfig", _);
    return this;
  }

  /**
      The font family used throughout the visualization.
*/
  fontFamily(_?: string | string[]): this | string | string[] {
    if (arguments.length) {
      const labelConfig = {fontFamily: _};

      const axisConfig = {titleConfig: labelConfig, shapeConfig: {labelConfig}};

      this.shapeConfig({labelConfig});
      this.colorScaleConfig({axisConfig});

      ["axis", "column", "row", "timeline", "x", "y", "x2", "y2"].forEach(
        (axis: string) => {
          const method = `${axis}Config`;
          if (this[method]) this[method](axisConfig);
        },
      );
      ["back", "title", "total", "subtitle", "note", "footer"].forEach(
        (label: string) => {
          const method = `${label}Config`;
          if (this[method]) this[method](labelConfig);
        },
      );

      this.tooltipConfig({
        tooltipStyle: {"font-family": fontFamilyStringify(_!)},
      });

      this.schema.fontFamily = _;
      return this;
    }
    return this.schema.fontFamily;
  }

  /**
      Defines the mapping between data and shape. The value can be a String matching a key in each data point (default is "id"), or an accessor Function that returns a unique value for each data point. Additionally, an Array of these values may be provided if the visualization supports nested hierarchies.
*/
  groupBy(
    _?:
      | string
      | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint])
      | (string | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint]))[],
  ): this | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint])[] {
    if (!arguments.length) return this.schema.groupBy;
    this._groupByRaw = _;
    const arr: (
      string | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint])
    )[] = _ instanceof Array ? _ : [_!];
    return (
      (this.schema.groupBy = arr.map(
        (
          k: string | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint]),
          level: number,
        ) => {
          // A merged row keeps the value a function gave its rows.
          if (typeof k === "function") {
            this.schema.aggs[groupLevelKey(level)] = groupLevelAgg;
            return groupLevelAccessor(k, level);
          } else {
            if (!this.schema.aggs[k]) {
              this.schema.aggs[k] = (
                a: DataPoint[],
                c: (d: DataPoint) => DataPoint[keyof DataPoint],
              ) => {
                const v = unique(a.map(c));
                return v.length === 1 ? v[0] : v;
              };
            }
            return fieldAccessor(k);
          }
        },
      )),
      this
    );
  }

  /**
      The hover callback function for highlighting shapes on mouseover.
*/
  hover(): ((d: DataPoint, i: number) => boolean) | false | undefined;
  hover(_?: ((d: DataPoint, i: number) => boolean) | false): this;
  hover(
    _?: ((d: DataPoint, i: number) => boolean) | false,
  ): this | ((d: DataPoint, i: number) => boolean) | false | undefined {
    if (!arguments.length) return this._hover;
    const hadHover = typeof this._hover === "function";
    this._hover = _;

    // Repaint so the scene's interaction-opacity pass re-reads `_hover` and
    // dims the non-matching nodes (or restores them when `_` is `false`). Also
    // repaint for a colorScale-bucket hover even when per-shape hover is off
    // (`hoverOpacity: 1`, e.g. Geomap): the bucket highlight is applied by that
    // same pass, so without a repaint the map would never re-compose. Coalesced
    // to one paint per frame so a fast pointer sweep doesn't saturate the main
    // thread. Clearing a highlight always repaints: leaving a colorScale
    // swatch clears its highlight a moment after the next shape's hover has
    // already reset `_hoverBucket`.
    if (
      this._sceneRenderer &&
      _ !== undefined &&
      (shapeHoverEnabled(this) || this._hoverBucket || hadHover)
    )
      this._scheduleSceneRepaint();

    broadcastLink(this as unknown as VizInstance, "hover", _);
    return this;
  }

  /**
      Persistently emphasizes the data points matching the given predicate: the
      matching marks keep their color while every other mark is de-emphasized to
      a neutral gray (the "emphasis" form — highlight one series, gray the rest).
      Unlike `hover`/`active` (transient, opacity-based), `highlight` is a
      standing state that survives pointer movement. Pass `false` to clear it.
*/
  highlight(
    _?: ((d: DataPoint, i: number) => boolean) | false,
  ): this | ((d: DataPoint, i: number) => boolean) | false | undefined {
    if (!arguments.length) return this._highlight;
    this._highlight = _;
    // Scene-rendered charts express de-emphasis via the scene's
    // interaction-opacity pass, so repaint to apply/clear the gray treatment.
    if (this._sceneRenderer) this._scheduleSceneRepaint();
    broadcastLink(this as unknown as VizInstance, "highlight", _);
    return this;
  }

  /**
      The rows a box or lasso selection holds (see `selectMode`), read off
      the chart as last drawn. Set it from code with an Array of rows (the
      same objects, or rows with the same values), a predicate over rows, or
      `false` to clear it: the selected marks stay lit while the rest dim,
      with or without a select tool on. A selection set here fires no
      `select` event, and it holds across redraws and data changes for as
      long as its rows (or the predicate's) are still drawn.
      @param _ The rows, a predicate, or `false`.
  */
  selection(): DataPoint[];
  selection(_: SelectionValue): this;
  selection(_?: SelectionValue): DataPoint[] | this {
    const viz = this as unknown as VizInstance;
    if (!arguments.length) return currentSelection(viz);
    setSelection(viz, _ ?? false);
    return this;
  }

  /**
      The SVG container element as a d3 selector or DOM element. Defaults to `undefined`.
*/
  select(_?: string | HTMLElement): this | ReturnType<typeof select> {
    return arguments.length
      ? ((this._select = select(_! as string)), this)
      : this._select;
  }

  /**
      Configuration object with key/value pairs applied as method calls on each shape.
      On a Plot, a shape's `width`, `height`, `r`, `x`, `y`, or `id` reads a
      string as the data field to read from each row, and any other value as
      a constant, as the shape's own setters do.
*/
  shapeConfig(): D3plusConfig;
  shapeConfig(_: D3plusConfig): this;
  shapeConfig(_?: D3plusConfig): this | D3plusConfig {
    if (!arguments.length) return this.schema.shapeConfig;
    if (isPlainObject(_)) validateShapeConfig(displayName(this), _);
    const merged = mergeConfigBag(this, "shapeConfig", _);
    // A chart can read some keys its own way (a Plot's per-datum keys).
    this.schema.shapeConfig = this._readShapeConfig
      ? this._readShapeConfig(merged)
      : merged;
    return this;
  }

  /**
      The threshold value for bucketing small data points together, as a
      share of the total. On a stacked Plot, the series whose summed value
      across every position is under that share of the whole chart's total
      merge into one series, stacked on top. A bucket needs at least two
      items, and its tooltips list them. Off (`0`) by default on Plot
      charts.
*/
  threshold(
    _?: number | ((data: DataPoint[]) => number),
  ): this | number | ((data: DataPoint[]) => number) {
    if (arguments.length) {
      if (typeof _ === "function") {
        this.schema.threshold = _;
      } else if (isFinite(_!) && !isNaN(_!)) {
        this.schema.threshold = constant(_! * 1);
      }
      return this;
    } else return this.schema.threshold;
  }

  /**
      Accessor for the value used in the threshold algorithm. A stacked Plot
      defaults to its stacked value.
    @param key The data key used to group values for thresholding.
*/
  thresholdKey(
    key?: string | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint]),
  ): this | string | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint]) {
    if (arguments.length) {
      if (typeof key === "function") {
        this.schema.thresholdKey = key;
      } else {
        this.schema.thresholdKey = fieldAccessor(key!);
      }
      return this;
    } else return this.schema.thresholdKey;
  }

  /**
      Accessor function or string key for the time dimension of each data point.
*/
  time(
    _?:
      | string
      | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint])
      | false,
  ):
    | this
    | string
    | ((d: DataPoint, i: number) => DataPoint[keyof DataPoint])
    | false {
    if (arguments.length) {
      if (typeof _ === "function") {
        this.schema.time = _;
      } else if (_) {
        this.schema.time = fieldAccessor(_);
        if (!this.schema.aggs[_]) {
          this.schema.aggs[_] = (
            a: DataPoint[],
            c: (d: DataPoint) => DataPoint[keyof DataPoint],
          ) => {
            const v = unique(a.map(c));
            return v.length === 1 ? v[0] : v;
          };
        }
        if (
          this._userTime &&
          JSON.stringify(_) !== JSON.stringify(this._userTime)
        ) {
          this.schema.timeFilter = false;
          this._timelineSelection = false;
        }
        this._userTime = _;
      } else {
        this.schema.time = undefined;
        this._userTime = undefined;
        this.schema.timeFilter = false;
        this._timelineSelection = false;
      }
      return this;
    } else return this.schema.time;
  }

  /**
      The starting time or range for the timeline, which the chart starts on too. Can be a single Date/String, or an Array of 2 values representing the min and max. A viewer's pick on the timeline replaces it.
*/
  timelineDefault(_?: Date | string | (Date | string)[]): this | Date[] {
    if (arguments.length) {
      if (!(_ instanceof Array)) _ = [_!, _!];
      this.schema.timelineDefault = (_ as (Date | string)[])
        .map(d => date(d as string | number | false))
        .filter((d): d is Date => d !== false);
      return this;
    } else return this.schema.timelineDefault;
  }

  /**
      Accessor function or string key for the total value displayed in the visualization.
*/
  total(
    _?: boolean | string | ((d: DataPoint, i: number) => number),
  ): this | boolean | string | ((d: DataPoint, i: number) => number) {
    if (arguments.length) {
      if (typeof _ === "function") this.schema.total = _;
      else if (_) this.schema.total = fieldAccessor(_ as string);
      else this.schema.total = false;
      return this;
    } else return this.schema.total;
  }

  /**
      Zooms the chart in by `zoomFactor` about the center of the chart area,
      as the zoom-in button does. Works whether or not the zoom-control
      buttons show (see `zoomControls`), so a page's own button can call it;
      does nothing while `zoom` is off or before the chart first renders.
  */
  zoomIn(): this {
    zoomBy(this as unknown as Viz, this.schema.zoomFactor);
    return this;
  }

  /**
      Zooms the chart out by `zoomFactor` about the center of the chart
      area, as the zoom-out button does. Does nothing while `zoom` is off or
      before the chart first renders.
  */
  zoomOut(): this {
    zoomBy(this as unknown as Viz, 1 / this.schema.zoomFactor);
    return this;
  }

  /**
      Returns the chart to its initial, unzoomed view, as the reset button
      does. Does nothing while `zoom` is off or before the chart first
      renders.
  */
  zoomReset(): this {
    zoomBy(this as unknown as Viz, 0);
    return this;
  }

  /**
      Turns brush mode on or off, as the brush button does: while it is on,
      a drag anywhere on the chart draws a box, and releasing zooms into
      the box and turns brush mode off again. With no argument, returns
      whether brush mode is on. Does nothing while `zoom` is off or before
      the chart first renders.
      @param _ Whether brush mode is on.
  */
  zoomBrush(): boolean;
  zoomBrush(_: boolean): this;
  zoomBrush(_?: boolean): boolean | this {
    if (!arguments.length) return isBrushing(this as unknown as Viz);
    setZoomBrush(this as unknown as Viz, Boolean(_));
    return this;
  }
}

resolvesReset(VizBase.prototype, "facetConfig", "shapeConfig");

export default VizBase;
/* eslint-enable @typescript-eslint/no-unsafe-declaration-merging */
