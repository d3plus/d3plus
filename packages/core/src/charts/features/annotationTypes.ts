/**
    The config shapes of a Plot's callout annotations, reference lines, and
    reference bands.
*/
import type {DataPoint} from "@d3plus/data";

import type {ReferenceDragConfig} from "./referenceDragValue.js";

/**
    How an annotation position is read on one axis: `"data"` (the default)
    maps it through the axis scale, in data units (a number, a date, or a
    category); `"plot"` reads it as a fraction of the plot area, from `0` at
    the left (or bottom) edge to `1` at the right (or top) edge.
*/
export type AnnotationRef = "data" | "plot";

/** A value on a Plot axis: a number, a date (a Date, timestamp, or date string), or a category. */
export type AnnotationValue = number | string | Date;

/**
    A user annotation: a shape key (a Shape class name such as `"Line"` or
    `"Rect"`, or `"Callout"`, `"Enclose"`, `"Bracket"`, `"ReferenceLine"`, or
    `"ReferenceBand"`) plus its config, optionally z-layered.
*/
export interface Annotation {
  shape: string;
  layer?: string;
  [key: string]: unknown;
}

/**
    A statistic of the values the chart draws on an axis: their `"mean"`,
    `"median"`, `"min"`, or `"max"`.
*/
export type ReferenceStatistic = "mean" | "median" | "min" | "max";

/**
    A reference position: a value on the axis, a statistic of the drawn
    rows' values on it, or a function given the drawn rows (the chart's own
    data rows, or one series' rows) that returns a value.
*/
export type ReferenceValue =
  | AnnotationValue
  | ReferenceStatistic
  | ((rows: DataPoint[]) => AnnotationValue | null | undefined);

/** A constant, or a `(datum, index)` accessor over a callout's data rows. */
type CalloutValue<T> = T | ((d: DataPoint, i: number) => T);

/** The text and stroke styles shared by callouts and reference labels. */
export interface AnnotationTextStyle {
  /** Text color. Defaults to the chart's text color for its background. */
  fontColor?: string;
  /** Font family. Defaults to the chart's `fontFamily`. */
  fontFamily?: string | string[];
  /** Font size, in pixels. Defaults to `12`. */
  fontSize?: number;
  /** Font weight. Defaults to `400`. */
  fontWeight?: number | string;
  /** Line height, in pixels. Defaults to 1.3 times `fontSize`. */
  lineHeight?: number;
  /** The width, in pixels, the text wraps at. Defaults to `150`. */
  maxWidth?: number;
}

/**
    A callout annotation (`{shape: "Callout", data: [...]}` in `annotations`):
    a note anchored at each row's `x`/`y` (or `x2`/`y2`, on those axes), drawn
    as wrapped text in a box near the anchor, with a connector line from the
    box to the anchor ending in an arrowhead or a dot. A callout that sets
    no `dx` or `dy` (on the annotation or the row) is placed for you: its
    box takes the spot around its anchor that keeps clearest of the chart's
    marks and labels, the other annotations, and the other callouts (above
    the anchor when that is clear), its connector curving when the box ends
    up far from the anchor, and it keeps that spot through redraws and zooms
    while it stays clear. Callouts that set no `priority` are placed first
    and always drawn (at the clearest spot there is, when none is clear);
    then those that set one, highest first, each not drawn when no clear
    spot is left, so those give way on a small chart. A callout with a `dx` or `dy` sits that far
    from its anchor. Each style key takes a constant or a `(d, i)` accessor,
    and a row's own key of the same name wins over a constant. The box stays
    inside the plot area. Callouts draw in front of the data unless
    `layer: "back"`, which puts the whole callout behind it. The box and
    text of every callout in front draw over everything else (the data,
    the other annotations). Callouts never respond to the pointer or
    keyboard.
*/
export interface CalloutAnnotation extends AnnotationTextStyle {
  shape: "Callout";
  /**
      The anchors: each row's `x`/`y` (or `x2`/`y2`) and `label`. A row
      can instead give an `id` (the chart's `groupBy` value) to point at
      that mark; of several marks with the id (a line's points), the last:
      the largest x value on a Plot with a discrete x axis, else the last
      drawn.
  */
  data: DataPoint[];
  /** `"front"` (the default) or `"back"` of the data shapes. */
  layer?: "back" | "front";
  /** How the anchors' `x` values are read. Defaults to `"data"`. */
  xRef?: AnnotationRef;
  /** How the anchors' `y` values are read. Defaults to `"data"`. */
  yRef?: AnnotationRef;
  /** The text. Defaults to each row's `label`. */
  label?: CalloutValue<string>;
  /**
      Horizontal offset of the box's center from the anchor, in pixels.
      Setting it (or `dy`) places the box there instead of placing it for
      you; it defaults to `0` when only `dy` is set.
  */
  dx?: CalloutValue<number>;
  /**
      Vertical offset of the box's center from the anchor, in pixels
      (negative is up). Setting it (or `dx`) places the box there instead of
      placing it for you; it defaults to `-40` when only `dx` is set.
  */
  dy?: CalloutValue<number>;
  /**
      Which callouts placed for you keep their place when there is not room
      for every one. Callouts that set none are placed first and always
      drawn, at the clearest spot there is; then those that set one, higher
      priorities first (ties go in order), each not drawn when no clear spot
      is left.
  */
  priority?: CalloutValue<number>;
  /** Text alignment in the box: `"start"`, `"middle"` (the default), or `"end"`. */
  textAlign?: CalloutValue<"start" | "middle" | "end">;
  /** Space between the text and the box's edge, in pixels. Defaults to `6`. */
  padding?: CalloutValue<number>;
  /** Box fill. Defaults to the chart's background; `false` or `"none"` draws no box. */
  fill?: CalloutValue<string | false>;
  /** Box fill opacity. Defaults to `1`. */
  fillOpacity?: CalloutValue<number>;
  /** Box border color. Defaults to the text color. `false` or `"none"` draws no border. */
  stroke?: CalloutValue<string | false>;
  /** Box border opacity. Defaults to `0.25`. */
  strokeOpacity?: CalloutValue<number>;
  /** Box border width. Defaults to `1`. */
  strokeWidth?: CalloutValue<number>;
  /** Box corner radius. Defaults to `3`. */
  rx?: CalloutValue<number>;
  /** Whether a line joins the box to its anchor. Defaults to `true`. */
  connector?: CalloutValue<boolean>;
  /**
      Whether the connector curves: `true` always, `false` never, or
      `"auto"` (the default) when the callout was placed for you far from
      its anchor.
  */
  connectorCurve?: CalloutValue<boolean | "auto">;
  /** Connector color. Defaults to the text color. */
  connectorStroke?: CalloutValue<string>;
  /** Connector width. Defaults to `1`. */
  connectorStrokeWidth?: CalloutValue<number>;
  /** Connector opacity. Defaults to `1`. */
  connectorStrokeOpacity?: CalloutValue<number>;
  /** Connector dash pattern, as a string ("4 2") or numbers. */
  connectorStrokeDasharray?: CalloutValue<string | number[]>;
  /** What marks the anchor: `"arrow"` (the default), `"dot"`, or `"none"`. */
  marker?: CalloutValue<"arrow" | "dot" | "none">;
  /** Arrowhead length or dot diameter, in pixels. Defaults to `6`. */
  markerSize?: CalloutValue<number>;
  /** Gap between the connector's end and the anchor, in pixels. Defaults to `0`. */
  standoff?: CalloutValue<number>;
  /** Whether the box is kept inside the plot area. Defaults to `true`. */
  clamp?: CalloutValue<boolean>;
  /**
      Picks the anchors from the rows the chart draws, in place of `data`:
      the row with the largest (`"max"`) or smallest (`"min"`) value on the
      value axis, the `"first"` or `"last"` along the other axis, or a
      function given the drawn rows (the chart's own data rows) that returns
      the ones to annotate. Each anchor row has the drawn `x`/`y`, and the
      data row it came from as `data`; the label defaults to the row's
      series label.
  */
  select?:
    "max" | "min" | "first" | "last" | ((rows: DataPoint[]) => DataPoint[]);
  /** With `select`: picks a row from each series instead of one over every row. Defaults to `false`. */
  perSeries?: boolean;
  /**
      A line from the anchor straight to an axis: `"x"` (or `true`) down to
      the x axis, `"y"` across to the y axis, or `"both"`. Defaults to
      `false`.
  */
  dropline?: CalloutValue<boolean | "x" | "y" | "both">;
  /** Dropline color. Defaults to the text color. */
  droplineStroke?: CalloutValue<string>;
  /** Dropline width. Defaults to `1`. */
  droplineStrokeWidth?: CalloutValue<number>;
  /** Dropline opacity. Defaults to `0.5`. */
  droplineStrokeOpacity?: CalloutValue<number>;
  /** Dropline dash pattern, as a string ("4 2", the default) or numbers. */
  droplineStrokeDasharray?: CalloutValue<string | number[]>;
}

/** The outline and line styles shared by enclosures and brackets. */
export interface AnnotationStrokeStyle {
  /** Line color. Defaults to the chart's text color. `false` or `"none"` draws no line. */
  stroke?: string | false;
  /** Line opacity. */
  strokeOpacity?: number;
  /** Line width. Defaults to `1`. */
  strokeWidth?: number;
  /** Dash pattern, as a string ("4 2") or numbers. */
  strokeDasharray?: string | number[];
}

/**
    An enclosure annotation (`{shape: "Enclose", ids: [...]}` in
    `annotations`): an outline drawn around the data marks it names,
    `padding` pixels clear of each, shaded, with an optional label written
    at the open spot inside it nearest its marks' middle (just above it when
    there is none). It names its marks by `ids` (the chart's `groupBy`
    values), by `filter`, or by both. It follows the marks through redraws
    and zooms, outlines the marks of each small-multiples panel separately,
    and never responds to the pointer or keyboard; a screen reader reads
    each as an image named by its label.
*/
export interface EncloseAnnotation
  extends AnnotationTextStyle, AnnotationStrokeStyle {
  shape: "Enclose";
  /** The ids (the chart's `groupBy` values) of the marks to enclose. */
  ids?: (string | number)[] | string | number;
  /** Encloses the marks of the data rows it returns true for. */
  filter?: (d: DataPoint, i: number) => boolean;
  /**
      The outline: `"hull"` (the default) follows the marks' convex hull,
      `"ellipse"` is the ellipse around it (turned along the marks' spread),
      `"rect"` the rectangle around it.
  */
  type?: "hull" | "ellipse" | "rect";
  /** Room between the outline and every mark, in pixels. Defaults to `8`. */
  padding?: number;
  /** The text written in the enclosure. */
  label?: string;
  /**
      `"back"` or `"front"` of the data shapes: on a Plot `"back"` by
      default, on other charts `"front"`. The label draws above the data
      either way.
  */
  layer?: "back" | "front";
  /**
      Fill. On a Plot defaults to the chart's text color, on other charts to
      none; `false` or `"none"` draws none.
  */
  fill?: string | false;
  /** Fill opacity. Defaults to `0.08`. */
  fillOpacity?: number;
  /** Outline opacity. Defaults to `0.6`. */
  strokeOpacity?: number;
  /** A `"rect"` outline's corner radius. Defaults to `4`. */
  rx?: number;
}

/**
    A bracket annotation (`{shape: "Bracket", axis: "x", from, to}` in
    `annotations`): a bracket outside the plot spanning the values `from` to
    `to` on an axis: its label nearest the plot, then its line, its ends
    pointing back toward the plot. An x bracket sits below the x axis's labels (above its title), a y
    bracket left of the y axis's labels; `side` moves it above or right of
    the plot, past any x2/y2 axis. The plot shrinks to make room. Brackets
    on the same side share a row, and stack outward in rows when their spans
    overlap or touch or their labels would meet; each bracket's line sits
    just past its own label. On a time axis the values are dates (a Date, a year, or a date
    string); on a category axis they are categories, and on a bar chart's
    the bracket spans their whole bars. An end beyond the plot (on a zoom)
    is cut off and left open. Small multiples draw brackets only on the
    grid's outer edges where their axis is labeled only there (below the
    bottom row, left of the left column, above the top row, right of the
    last column), and on every panel where each panel labels its own axis.
    Brackets never respond to the pointer or keyboard; a screen reader
    reads each as an image named by its label.
*/
export interface BracketAnnotation
  extends AnnotationTextStyle, AnnotationStrokeStyle {
  shape: "Bracket";
  /** The axis the bracket spans values of: `"x"` (the default) or `"y"`, or `"x2"`/`"y2"`. */
  axis?: "x" | "y" | "x2" | "y2";
  /** Where the bracket starts, on its axis. */
  from: AnnotationValue;
  /** Where the bracket ends, on its axis. */
  to: AnnotationValue;
  /** How `from` and `to` are read. Defaults to `"data"`. */
  ref?: AnnotationRef;
  /**
      The side of the plot the bracket runs along: `"bottom"` (the default)
      or `"top"` for an x bracket, `"left"` (the default) or `"right"` for a
      y bracket. An x2 bracket defaults to `"top"`, a y2 one to `"right"`.
  */
  side?: "top" | "bottom" | "left" | "right";
  /** The text drawn beside the bracket. */
  label?: string;
  /** Space between the bracket's label (or its ends, unlabeled) and what lies inside it (the axis labels, or the row of brackets before it), in pixels. Defaults to `4`. */
  offset?: number;
  /** The length of the bracket's ends, which point back toward the plot, in pixels. Defaults to `6`. */
  tickSize?: number;
  /** Line opacity. Defaults to `1`. */
  strokeOpacity?: number;
}

/** The line and label styles shared by reference lines and bands. */
export interface ReferenceStyle extends AnnotationTextStyle {
  /** The text drawn with it. */
  label?: string;
  /** `"back"` (the default) or `"front"` of the data shapes. The label draws above the data either way. */
  layer?: "back" | "front";
}

/**
    A full-width or full-height line across the plot at one value: give `x`
    (a vertical line) or `y` (a horizontal one), or `x2`/`y2` for the
    secondary axes. The value can be a statistic of the rows the chart
    draws (`"mean"`, `"median"`, `"min"`, `"max"`) or a function given
    those rows, and the line is labeled with the statistic's name unless it
    has a `label`. On a continuous or time axis the value widens the axis
    domain to show the line, unless the user set that end of the domain.
*/
export interface ReferenceLineConfig extends Omit<ReferenceStyle, "label"> {
  x?: ReferenceValue;
  y?: ReferenceValue;
  x2?: ReferenceValue;
  y2?: ReferenceValue;
  /** A name for the line, which a `valueColors` threshold can give in `values` to follow it. */
  id?: string;
  /**
      Lets the reader drag the line along its axis with the pointer, or move
      it with the arrow keys once it has focus: `true`, or the range it can
      move in (`min`, `max`; the axis's by default) and the `step` its
      value snaps to (without one, about a pixel's worth; on a category
      axis it snaps to the categories, and `min`/`max` are categories). The
      value it is moved to replaces its own (a statistic or function
      becomes that fixed value), so it lasts through redraws and
      `referenceLines()` reads it back; the chart fires
      `drag.referenceLine` as it moves and `end.referenceLine` when it is
      let go, then redraws to refit its axes. Unlabeled, it is labeled with
      its value. A grip at the end away from its label marks it. Each
      line of a `perSeries` entry drags on its own, its value kept in
      `seriesValues`. Defaults to `false`.
  */
  draggable?: boolean | ReferenceDragConfig;
  /**
      With `perSeries`: the values series' lines have been dragged to, by
      series id (the series' `groupBy` value), each in place of the
      statistic for that series. A series not listed takes the statistic;
      a listed series the chart no longer draws is kept and ignored.
  */
  seriesValues?: Record<string, AnnotationValue>;
  /** How the value is read. Defaults to `"data"`. */
  ref?: AnnotationRef;
  /**
      The text drawn with it, or a function given the line's value and the
      rows it was computed from. `false` draws none.
  */
  label?:
    string | false | ((value: AnnotationValue, rows: DataPoint[]) => string);
  /**
      With a statistic or function value: draws one line per series, each
      computed over that series' rows and drawn in its color (labeled with
      the series' name). Defaults to `false`, one line over every row.
  */
  perSeries?: boolean;
  /**
      Where the line starts on the other axis (an x value for a horizontal
      line, a y value for a vertical one), read like the line's own value.
      Defaults to the plot's edge.
  */
  from?: AnnotationValue;
  /** Where the line ends on the other axis. Defaults to the plot's edge. */
  to?: AnnotationValue;
  /**
      Emphasizes the drawn rows whose value is `"above"` the line (or, for
      a vertical line, to its right) or `"below"` it, graying the rest the
      way `highlight` does, while no `highlight` is set. A row of a series
      with its own line (`perSeries`) compares against that line.
  */
  highlight?: "above" | "below";
  /** Which end of the line the label sits at: `"end"` (the default: the right, or the top) or `"start"`. */
  labelPosition?: "start" | "end";
  /** Line color. Defaults to the chart's text color. */
  stroke?: string;
  /** Line opacity. Defaults to `0.6`. */
  strokeOpacity?: number;
  /** Line width. Defaults to `1`. */
  strokeWidth?: number;
  /** `true` dashes the line ("4 4"); a dash pattern string or numbers sets its own. */
  dash?: boolean | string | number[];
}

/**
    A shaded span across the plot between two values: give `x` (a vertical
    band) or `y` (a horizontal one) as `[start, end]`, or `x2`/`y2`. Give
    both an x and a y range to shade the rectangle between them. Either end
    can be a statistic of the drawn rows (`"mean"`, `"median"`, `"min"`,
    `"max"`) or a function given them. On a category axis the band covers
    each end category's whole slot; on a continuous or time axis its ends
    widen the axis domain, unless the user set that end of the domain.
*/
export interface ReferenceBandConfig extends ReferenceStyle {
  x?: [ReferenceValue, ReferenceValue];
  y?: [ReferenceValue, ReferenceValue];
  x2?: [ReferenceValue, ReferenceValue];
  y2?: [ReferenceValue, ReferenceValue];
  /**
      Lets the reader drag each edge of the band along its axis, or move it
      with the arrow keys, as a `draggable` reference line moves: `true`, or
      `{min, max, step}`. An edge dragged past the span's other end
      crosses it, the two ends swapping places. Dragging inside the band
      (or the arrow keys on it once it has focus) moves the whole band,
      both ends of each span together, a rectangle on both axes; the marks
      under it keep their hover until a press there moves. The moved ends
      replace their own in the span, and the chart fires
      `drag.referenceBand` and `end.referenceBand` with the whole span (a
      moved rectangle reports `{x, y}` spans). Defaults to `false`.
  */
  draggable?: boolean | ReferenceDragConfig;
  /** How the values are read. Defaults to `"data"`. */
  ref?: AnnotationRef;
  /** Which corner the label sits in: `"start"` (the default: the top left) or `"end"` (the top right). */
  labelPosition?: "start" | "end";
  /** Band fill. Defaults to the chart's text color. */
  fill?: string;
  /** Band fill opacity. Defaults to `0.08`. */
  fillOpacity?: number;
  /** Edge color; unset, the band has no edges. */
  stroke?: string;
  /** Edge opacity. Defaults to `0.4`. */
  strokeOpacity?: number;
  /** Edge width. Defaults to `1`. */
  strokeWidth?: number;
}

/** One quadrant's label and fill. */
export interface QuadrantStyle extends AnnotationTextStyle {
  /** The text drawn in the quadrant's outer corner. */
  label?: string;
  /** The quadrant's fill. Defaults to the quadrants' `fill`. */
  fill?: string;
  /** The quadrant's fill opacity. Defaults to the quadrants' `fillOpacity`. */
  fillOpacity?: number;
}

/**
    Splits the plot into four quadrants around a center: a line across the
    plot at the center's `x` and one at its `y`, with each quadrant's label
    in its outer corner and an optional fill.
*/
export interface QuadrantsConfig extends AnnotationTextStyle {
  /** The center's x value, a statistic of the drawn rows, or a function of them. Defaults to `"mean"`. */
  x?: ReferenceValue;
  /** The center's y value, a statistic of the drawn rows, or a function of them. Defaults to `"mean"`. */
  y?: ReferenceValue;
  /** How the center is read. Defaults to `"data"`. */
  ref?: AnnotationRef;
  /**
      Lets the reader drag each divider along its axis, or move it with the
      arrow keys, as a `draggable` reference line moves: `true`, or
      `{min, max, step}`. A moved divider sets the center's `x` or `y`, and
      the chart fires `drag.quadrants` and `end.quadrants` with the center
      as `{x, y}` and the axis moved in place of an index. Defaults to
      `false`.
  */
  draggable?: boolean | ReferenceDragConfig;
  /** The top-left quadrant. */
  topLeft?: QuadrantStyle;
  /** The top-right quadrant. */
  topRight?: QuadrantStyle;
  /** The bottom-left quadrant. */
  bottomLeft?: QuadrantStyle;
  /** The bottom-right quadrant. */
  bottomRight?: QuadrantStyle;
  /** Every quadrant's fill; unset, a quadrant has none unless it sets its own. */
  fill?: string;
  /** Every quadrant's fill opacity. Defaults to `0.08`. */
  fillOpacity?: number;
  /** Divider color. Defaults to the chart's text color. */
  stroke?: string;
  /** Divider opacity. Defaults to `0.6`. */
  strokeOpacity?: number;
  /** Divider width. Defaults to `1`. */
  strokeWidth?: number;
  /** `true` dashes the dividers ("4 4"); a dash pattern string or numbers sets its own. */
  dash?: boolean | string | number[];
  /** `"back"` (the default) or `"front"` of the data shapes. The labels draw above the data either way. */
  layer?: "back" | "front";
}
