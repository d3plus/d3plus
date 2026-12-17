/**
    The scene of a callout annotation: per row, any droplines from the
    anchor to its axes, a connector from the box to the anchor, an arrowhead
    or dot at the anchor, and its card: the box and its wrapped text, in a
    group the chart lifts above every other annotation unless the callout
    is behind the data (see `calloutCards.ts`). All inert.
*/
import type {
  CircleNode,
  LineNode,
  Paint,
  PathNode,
  RectNode,
  SceneNode,
} from "@d3plus/render";

import {parseDash} from "../../shapes/Shape.js";
import {chartBackground} from "../viz/backgroundInk.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  anchorPoint,
  inPlot,
  type AnnotationFrame,
  type PlotRect,
} from "./annotationFrame.js";
import {
  annotationTextNode,
  annotationTextStyle,
  wrapAnnotationText,
  type AnnotationText,
  type TextAlign,
  type TextBlock,
} from "./annotationText.js";
import type {Annotation, AnnotationRef} from "./annotationTypes.js";
import {
  arrowheadPoints,
  connectorEndpoints,
  placeCalloutBox,
  pullBack,
  type Box,
  type Point,
} from "./calloutLayout.js";
import {cardGroup} from "./calloutCards.js";
import {connectorCurve, curvedConnector} from "./calloutCurve.js";

type Row = Record<string, unknown>;

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** Whether a color setting turns its paint off. */
const off = (v: unknown): boolean => v === false || v === "none";

/**
    Reads one style key for a callout row: an accessor on the annotation
    called with the row, else the row's own value, else the annotation's.
    @param annotation The callout annotation.
    @param d The row.
    @param i The row's index.
*/
export function calloutPicker(
  annotation: Annotation,
  d: Row,
  i: number,
): (key: string) => unknown {
  return key => {
    const own = annotation[key];
    if (typeof own === "function") return own(d, i);
    return d[key] !== undefined ? d[key] : own;
  };
}

/** The box's rect, or null when it has neither fill nor border. */
function boxNode(
  viz: VizInstance,
  pick: (key: string) => unknown,
  box: Box,
  key: string,
  ink: string,
): RectNode | null {
  const fill = pick("fill"),
    stroke = pick("stroke");
  if (off(fill) && off(stroke)) return null;
  const paint: Paint = off(fill)
    ? {fill: "none"}
    : {
        fill: (fill as string) || chartBackground(viz),
        fillOpacity: num(pick("fillOpacity"), 1),
      };
  if (!off(stroke)) {
    paint.stroke = (stroke as string) || ink;
    paint.strokeWidth = num(pick("strokeWidth"), 1);
    paint.strokeOpacity = num(pick("strokeOpacity"), 0.25);
  }
  return {
    type: "rect",
    key,
    interactive: false,
    ...box,
    rx: num(pick("rx"), 3),
    paint,
  };
}

/** A connector's stroke and marker styles. */
function connectorStyle(pick: (key: string) => unknown, ink: string) {
  const color = (pick("connectorStroke") as string) || ink;
  const opacity = num(pick("connectorStrokeOpacity"), 1);
  const width = num(pick("connectorStrokeWidth"), 1);
  const paint: Paint = {
    fill: "none",
    stroke: color,
    strokeWidth: width,
    strokeOpacity: opacity,
  };
  const dash = parseDash(pick("connectorStrokeDasharray"));
  if (dash) paint.strokeDasharray = dash;
  return {
    color,
    opacity,
    width,
    paint,
    marker: pick("marker") ?? "arrow",
    size: Math.max(0, num(pick("markerSize"), 6)),
  };
}

/** An arrowhead from `base` to `tip`, or a dot at `tip`, as a connector's marker. */
function markerNode(
  marker: unknown,
  ends: {base: Point; tip: Point},
  style: {size: number; color: string; opacity: number},
  key: string,
): SceneNode | null {
  const {size, color, opacity} = style;
  if (!size) return null;
  if (marker === "arrow") {
    const [tip, a, b] = arrowheadPoints(ends.base, ends.tip, size);
    return {
      type: "path",
      key: `${key}-marker`,
      interactive: false,
      d: `M${tip[0]},${tip[1]}L${a[0]},${a[1]}L${b[0]},${b[1]}Z`,
      paint: {fill: color, opacity},
    } as PathNode;
  }
  if (marker === "dot")
    return {
      type: "circle",
      key: `${key}-marker`,
      interactive: false,
      cx: ends.tip[0],
      cy: ends.tip[1],
      r: size / 2,
      paint: {fill: color, opacity},
    } as CircleNode;
  return null;
}

/** The connector line and its anchor marker, or nothing when it is off or too short. */
function connectorNodes(
  pick: (key: string) => unknown,
  box: Box,
  anchor: Point,
  key: string,
  ink: string,
): SceneNode[] {
  if (pick("connector") === false) return [];
  const ends = connectorEndpoints(box, anchor, num(pick("standoff"), 0));
  if (!ends) return [];
  const style = connectorStyle(pick, ink);
  const {marker, size} = style;
  const end =
    marker === "arrow" && size ? pullBack(ends.from, ends.to, size) : ends.to;
  const out: SceneNode[] = [
    {
      type: "line",
      key: `${key}-connector`,
      interactive: false,
      points: [ends.from, end],
      curve: "linear",
      paint: style.paint,
    } as LineNode,
  ];
  const head = markerNode(marker, {base: ends.from, tip: ends.to}, style, key);
  if (head) out.push(head);
  return out;
}

/**
    A curved connector (see `connectorCurve`) from the box's edge to the
    anchor and its marker, or a straight one when the two are too close to
    bow, or nothing when it is off.
*/
function curvedConnectorNodes(
  pick: (key: string) => unknown,
  box: Box,
  anchor: Point,
  key: string,
  ink: string,
): SceneNode[] {
  if (pick("connector") === false) return [];
  const ends = connectorEndpoints(box, anchor);
  const curve = ends && connectorCurve(ends.from, ends.to);
  if (!curve) return connectorNodes(pick, box, anchor, key, ink);
  const style = connectorStyle(pick, ink);
  const {marker, size} = style;
  const stroke = curvedConnector(
    curve,
    {arrow: marker === "arrow", size, strokeWidth: style.width},
    num(pick("standoff"), 0),
  );
  const out: SceneNode[] = [
    {
      type: "path",
      key: `${key}-connector-curve`,
      interactive: false,
      d: stroke.d,
      paint: style.paint,
    } as PathNode,
  ];
  const head = markerNode(
    marker,
    stroke.arrow ?? {base: stroke.end, tip: stroke.end},
    style,
    key,
  );
  if (head) out.push(head);
  return out;
}

/**
    The droplines of a callout row: a line from its anchor down (or up) to
    the x axis it plots on, across to its y axis, or both, per `dropline`
    (`true` is `"x"`). Nothing when `dropline` is off.
    @param pick The row's style picker.
    @param plot The plot area.
    @param row The row and its key.
    @param anchor The anchor's pixel position.
    @param ink The default color.
*/
export function droplineNodes(
  pick: (key: string) => unknown,
  plot: PlotRect,
  row: {d: Row; key: string},
  anchor: Point,
  ink: string,
): LineNode[] {
  const setting = pick("dropline");
  if (!setting) return [];
  const axes =
    setting === "both" ? ["x", "y"] : setting === "y" ? ["y"] : ["x"];
  const {d} = row;
  const paint: Paint = {
    fill: "none",
    stroke: (pick("droplineStroke") as string) || ink,
    strokeWidth: num(pick("droplineStrokeWidth"), 1),
    strokeOpacity: num(pick("droplineStrokeOpacity"), 0.5),
  };
  const dash = parseDash(pick("droplineStrokeDasharray") ?? "4 2");
  if (dash) paint.strokeDasharray = dash;
  const [x, y] = anchor;
  return axes.map(axis => {
    const to: Point =
      axis === "x"
        ? [x, d.x === undefined && d.x2 !== undefined ? plot.y0 : plot.y1]
        : [d.y === undefined && d.y2 !== undefined ? plot.x1 : plot.x0, y];
    return {
      type: "line",
      key: `${row.key}-dropline-${axis}`,
      interactive: false,
      points: [anchor, to],
      curve: "linear",
      paint,
    } as LineNode;
  });
}

/** A callout row measured for placement: its anchor, text, and box size. */
export interface CalloutRowLayout {
  /** Reads the row's style keys. */
  pick: (key: string) => unknown;
  /** The row, its index, and its key. */
  row: {d: Row; i: number; key: string};
  anchor: Point;
  block: TextBlock;
  style: AnnotationText;
  padding: number;
  /** The box's size: the text and its padding. */
  size: {width: number; height: number};
}

/**
    A callout row's anchor, wrapped text, and box size, or null when it has
    no label or its anchor lies outside the plot area (a zoom that pans it
    out of view).
    @param viz The chart.
    @param annotation The callout annotation.
    @param frame The plot area and its axes.
    @param row The row, its index, and its key.
*/
export function calloutRowLayout(
  viz: VizInstance,
  annotation: Annotation,
  frame: AnnotationFrame,
  row: {d: Row; i: number; key: string},
): CalloutRowLayout | null {
  const pick = calloutPicker(annotation, row.d, row.i);
  const anchor = anchorPoint(
    frame,
    row.d,
    annotation.xRef as AnnotationRef | undefined,
    annotation.yRef as AnnotationRef | undefined,
  );
  if (!anchor.every(Number.isFinite) || !inPlot(anchor, frame.plot))
    return null;
  const text = pick("label");
  if (text === undefined || text === null || text === false || text === "")
    return null;
  const style = annotationTextStyle(viz, pick);
  const block = wrapAnnotationText(`${text}`, style);
  if (!block.lines.length) return null;
  const padding = Math.max(0, num(pick("padding"), 6));
  const size = {
    width: block.width + padding * 2,
    height: block.height + padding * 2,
  };
  return {pick, row, anchor, block, style, padding, size};
}

/**
    Whether a callout row's connector curves, per its `connectorCurve`:
    `true` always, `false` never, and `"auto"` (the default) when it was
    placed for you far from its anchor.
    @param pick The row's style picker.
    @param far Whether it was placed for you far from its anchor.
*/
export function connectorCurves(
  pick: (key: string) => unknown,
  far: boolean,
): boolean {
  const setting = pick("connectorCurve");
  return setting === true || (setting !== false && far);
}

/**
    Whether a callout row is placed for you: neither the annotation nor the
    row sets `dx` or `dy`.
    @param annotation The callout annotation.
    @param d The row.
*/
export function calloutAutoPlaced(annotation: Annotation, d: Row): boolean {
  return (
    annotation.dx === undefined &&
    annotation.dy === undefined &&
    d.dx === undefined &&
    d.dy === undefined
  );
}

/**
    The scene nodes of a measured callout row with its box at `box`: any
    droplines, the connector (curved, with `curve`) and its marker, and
    the card group of the box and its text.
    @param viz The chart.
    @param layout The measured row.
    @param plot The plot area.
    @param box Where the box goes.
    @param curve Whether the connector curves.
*/
export function calloutRowScene(
  viz: VizInstance,
  layout: CalloutRowLayout,
  plot: PlotRect,
  box: Box,
  curve = false,
): SceneNode[] {
  const {pick, row, anchor, block, style, padding} = layout;
  const align = (pick("textAlign") as TextAlign) || "middle";
  const textX =
    align === "start"
      ? box.x + padding
      : align === "end"
        ? box.x + box.width - padding
        : box.x + box.width / 2;
  const ink = style.fontColor;
  const out: SceneNode[] = droplineNodes(pick, plot, row, anchor, ink);
  out.push(
    ...(curve
      ? curvedConnectorNodes(pick, box, anchor, row.key, ink)
      : connectorNodes(pick, box, anchor, row.key, ink)),
  );
  const rect = boxNode(viz, pick, box, `${row.key}-box`, ink);
  const text = annotationTextNode(block, style, {
    key: `${row.key}-label`,
    x: textX,
    y: box.y + padding,
    align,
  });
  out.push(cardGroup(row.key, rect ? [rect, text] : [text]));
  return out;
}

/**
    The scene nodes of one callout row at its `dx`/`dy` offset (see
    `placeCalloutBox`), or nothing when it has no label or its anchor lies
    outside the plot area.
    @param viz The chart.
    @param annotation The callout annotation.
    @param frame The plot area and its axes.
    @param row The row, its index, and its key.
*/
export function calloutRowNodes(
  viz: VizInstance,
  annotation: Annotation,
  frame: AnnotationFrame,
  row: {d: Row; i: number; key: string},
): SceneNode[] {
  const layout = calloutRowLayout(viz, annotation, frame, row);
  if (!layout) return [];
  const {pick, anchor, size} = layout;
  const box = placeCalloutBox(
    anchor,
    size,
    [num(pick("dx"), 0), num(pick("dy"), -40)],
    frame.plot,
    pick("clamp") !== false,
  );
  return calloutRowScene(
    viz,
    layout,
    frame.plot,
    box,
    connectorCurves(pick, false),
  );
}

/**
    The scene nodes of a callout annotation's rows.
    @param viz The chart.
    @param annotation The callout annotation.
    @param frame The plot area and its axes.
    @param key The annotation's key, which prefixes its nodes'.
*/
export function calloutNodes(
  viz: VizInstance,
  annotation: Annotation,
  frame: AnnotationFrame,
  key: string,
): SceneNode[] {
  const data = Array.isArray(annotation.data) ? (annotation.data as Row[]) : [];
  return data.flatMap((d, i) =>
    calloutRowNodes(viz, annotation, frame, {d, i, key: `${key}-${i}`}),
  );
}
