/**
    `"Enclose"` annotations: a padded outline (a hull, an ellipse, or a
    rectangle) drawn around the data marks whose ids are in `ids`, or whose
    rows pass `filter`, read off the Plot's drawn scene, with a label at the
    open spot inside it nearest its marks' middle (as a Network's cluster
    names are placed), or just above it when it has none.
*/
import type {DataPoint} from "@d3plus/data";
import type {
  Paint,
  PathNode,
  RectNode,
  SceneNode,
  Transform,
} from "@d3plus/render";

import {parseDash} from "../../shapes/Shape.js";
import {
  clusterLabelObstacles,
  placeClusterLabel,
} from "../Network/clusterLabels.js";
import {chartBackground} from "../viz/backgroundInk.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {PlotRect} from "./annotationFrame.js";
import type {SceneObstacles} from "./annotationObstacles.js";
import {
  annotationAriaLabel,
  annotationTextNode,
  annotationTextStyle,
  wrapAnnotationText,
} from "./annotationText.js";
import type {Annotation} from "./annotationTypes.js";
import type {Box, Point} from "./calloutLayout.js";
import {
  enclosure,
  polygonPathD,
  type EncloseMark,
  type EncloseType,
  type Enclosure,
} from "./encloseGeometry.js";
import {segmentHitsBox} from "./labelSlots.js";
import {mapBox, mapper, ownBoxes} from "./sceneBounds.js";
import {textHalo} from "./textHalo.js";

/** The annotation shape that encloses marks. */
export const ENCLOSE = "Enclose";

/** Room between an enclosure's label and what it keeps clear of, in pixels. */
const LABEL_PAD = 3;

/** The gaps tried between an outline and a label outside it, nearest first. */
const OUTSIDE_GAPS = [LABEL_PAD, 14, 28];

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** The data row a drawn datum came from, and its index. */
function rowOf(datum: DataPoint): {row: DataPoint; i: number} {
  if (datum.__d3plus__ && datum.data)
    return {row: datum.data as DataPoint, i: num(datum.i, 0)};
  return {row: datum, i: num(datum.i, 0)};
}

/**
    Whether a drawn datum is one an Enclose annotation takes in: its row's
    id (the chart's `groupBy` value) is among `ids`, and its row passes
    `filter`, of whichever it sets. Null when it sets neither.
    @param viz The chart.
    @param annotation The Enclose annotation.
*/
export function encloseMatcher(
  viz: VizInstance,
  annotation: Annotation,
): ((datum: DataPoint) => boolean) | null {
  const {filter} = annotation;
  const given = annotation.ids;
  const ids =
    given === undefined || given === null
      ? null
      : new Set((Array.isArray(given) ? given : [given]).map(String));
  const test =
    typeof filter === "function"
      ? (filter as (d: DataPoint, i: number) => unknown)
      : null;
  if (!ids && !test) return null;
  return datum => {
    if (!datum || typeof datum !== "object") return false;
    const {row, i} = rowOf(datum);
    if (test && !test(row, i)) return false;
    return (
      !ids || ids.has(`${viz._id(row, i)}`) || ids.has(`${datum.id ?? ""}`)
    );
  };
}

/** A box as the mark it outlines: a circle node's circle, else the box. */
function boxMark(node: SceneNode, box: Box): EncloseMark {
  return node.type === "circle"
    ? {x: box.x + box.width / 2, y: box.y + box.height / 2, r: box.width / 2}
    : box;
}

/**
    The marks among a drawn scene that `match` takes in, in the scene's
    space: a matched rect, image, or circle whole; the matched points of a
    line or area (its whole outline when every point matches a filled
    area); a matched path's outline points.
    @param nodes The data marks.
    @param match Whether a drawn datum is taken in.
*/
export function encloseMarks(
  nodes: SceneNode[],
  match: (datum: DataPoint) => boolean,
): EncloseMark[] {
  const out: EncloseMark[] = [];
  const walk = (list: SceneNode[], chain: Transform[]): void => {
    for (const node of list) {
      if (String(node.key).endsWith("::hit") || node.type === "text") continue;
      const next = node.transform ? [...chain, node.transform] : chain;
      if (node.type === "group") {
        walk(node.children, next);
        continue;
      }
      const map = mapper(next);
      const points = node.interactionPoints;
      if (points?.length) {
        const kept = points.filter(p => match(p.datum));
        const filled =
          node.type === "path" &&
          !!node.paint?.fill &&
          node.paint.fill !== "none";
        if (kept.length === points.length && filled)
          for (const b of ownBoxes(node)) out.push(mapBox(b, map));
        else {
          const toParent = mapper(chain);
          const r = num(node.paint?.strokeWidth, 1) / 2;
          for (const p of kept) {
            const [x, y] = toParent([p.x, p.y]);
            out.push({x, y, r});
          }
        }
        continue;
      }
      if (node.datum === undefined || !match(node.datum)) continue;
      const boxes = ownBoxes(node).map(b => mapBox(b, map));
      if (
        node.type === "rect" ||
        node.type === "image" ||
        node.type === "circle"
      )
        out.push(...boxes.map(b => boxMark(node, b)));
      else out.push(...boxes);
    }
  };
  walk(nodes, []);
  return out.filter(m =>
    Object.values(m).every(v => typeof v === "number" && Number.isFinite(v)),
  );
}

/** The middle of the marks' centers. */
function marksMiddle(marks: readonly EncloseMark[]): Point {
  const centers = marks.map((m): Point =>
    "r" in m ? [m.x, m.y] : [m.x + m.width / 2, m.y + m.height / 2],
  );
  return [
    centers.reduce((s, c) => s + c[0], 0) / centers.length,
    centers.reduce((s, c) => s + c[1], 0) / centers.length,
  ];
}

/**
    Where an enclosure's `size` label goes: the open spot inside its
    outline nearest `target`, clear of the obstacles, else centered just
    above the outline (below it when there is no room above), inside the
    plot. When marks fill every spot (a treemap's tiles, a map's regions),
    it goes inside the outline clear of the other text only.
    @param shape The outline.
    @param size The label's size.
    @param target Where the label would best sit.
    @param ctx What it keeps clear of, and the plot area.
*/
export function encloseLabelBox(
  shape: Enclosure,
  size: {width: number; height: number},
  target: Point,
  ctx: {obstacles: SceneObstacles; plot: PlotRect},
): Box {
  const {obstacles, plot} = ctx;
  const grid = clusterLabelObstacles(
    [],
    [...obstacles.hard, ...obstacles.labels, ...obstacles.soft],
  );
  const blocked = (b: Box) =>
    grid.hits(b) || obstacles.segments.some(s => segmentHitsBox(s, b));
  const inside = placeClusterLabel(
    shape.points,
    size,
    target,
    blocked,
    LABEL_PAD,
  );
  if (inside) return inside;
  const {box} = shape;
  const {width, height} = size;
  const clampX = (x: number) => Math.max(plot.x0, Math.min(x, plot.x1 - width));
  const clampY = (y: number) =>
    Math.max(plot.y0, Math.min(y, plot.y1 - height));
  const midY = box.y + box.height / 2 - height / 2;
  // Above, below, right, and left of the outline, each nearer first.
  const around: Box[] = OUTSIDE_GAPS.flatMap(gap => [
    {x: target[0] - width / 2, y: box.y - height - gap},
    {x: target[0] - width / 2, y: box.y + box.height + gap},
    {x: box.x + box.width + gap, y: midY},
    {x: box.x - width - gap, y: midY},
  ]).map(p => ({x: clampX(p.x), y: clampY(p.y), width, height}));
  const outside = around.filter(b => !overlaps(b, box));
  const open = outside.find(b => !blocked(b));
  if (open) return open;
  const text = clusterLabelObstacles([], obstacles.labels);
  const overMarks = placeClusterLabel(
    shape.points,
    size,
    target,
    b => text.hits(b),
    LABEL_PAD,
  );
  return overMarks ?? outside[0] ?? around[0];
}

/** Whether two boxes overlap. */
const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/** The outline's node: a rect for `"rect"`, else a path. */
function outlineNode(
  annotation: Annotation,
  shape: Enclosure,
  key: string,
  paint: Paint,
): SceneNode {
  if (shape.type === "rect")
    return {
      type: "rect",
      key: `${key}-enclosure`,
      interactive: false,
      ...shape.box,
      rx: num(annotation.rx, 4),
      paint,
    } as RectNode;
  return {
    type: "path",
    key: `${key}-enclosure`,
    interactive: false,
    d: polygonPathD(shape.points),
    paint,
  } as PathNode;
}

/**
    The scene of an Enclose annotation: its outline around the marks it
    takes in (see `encloseMarks`), and its label (see `encloseLabelBox`),
    haloed in the chart's background. Nothing when it takes in no marks.
    @param viz The chart.
    @param annotation The Enclose annotation.
    @param key The annotation's key, which prefixes its nodes'.
    @param ctx The drawn data marks, what the label keeps clear of, and the plot area.
*/
export function encloseNodes(
  viz: VizInstance,
  annotation: Annotation,
  key: string,
  ctx: {marks: SceneNode[]; obstacles: SceneObstacles; plot: PlotRect},
): {body: SceneNode[]; labels: SceneNode[]; labelBox?: Box} {
  const match = encloseMatcher(viz, annotation);
  const marks = match ? encloseMarks(ctx.marks, match) : [];
  const type = (["hull", "ellipse", "rect"] as EncloseType[]).includes(
    annotation.type as EncloseType,
  )
    ? (annotation.type as EncloseType)
    : "hull";
  const shape = marks.length
    ? enclosure(marks, type, Math.max(0, num(annotation.padding, 8)), {
        x: ctx.plot.x0,
        y: ctx.plot.y0,
        width: ctx.plot.x1 - ctx.plot.x0,
        height: ctx.plot.y1 - ctx.plot.y0,
      })
    : null;
  if (!shape) return {body: [], labels: []};
  const style = annotationTextStyle(viz, k => annotation[k]);
  const ink = style.fontColor;
  const fill = annotation.fill;
  const stroke = annotation.stroke;
  const paint: Paint =
    fill === false || fill === "none"
      ? {fill: "none"}
      : {
          fill: (fill as string) || ink,
          fillOpacity: num(annotation.fillOpacity, 0.08),
        };
  if (stroke !== false && stroke !== "none") {
    paint.stroke = (stroke as string) || ink;
    paint.strokeWidth = num(annotation.strokeWidth, 1);
    paint.strokeOpacity = num(annotation.strokeOpacity, 0.6);
    const dash = parseDash(annotation.strokeDasharray);
    if (dash) paint.strokeDasharray = dash;
  }
  const body: SceneNode[] = [
    {
      ...outlineNode(annotation, shape, key, paint),
      aria: {
        role: "img",
        label: annotationAriaLabel(viz, "Enclosure", annotation.label),
      },
    },
  ];
  const text = annotation.label;
  if (text === undefined || text === null || text === false || text === "")
    return {body, labels: []};
  const block = wrapAnnotationText(`${text}`, style);
  if (!block.lines.length) return {body, labels: []};
  const box = encloseLabelBox(
    shape,
    {width: block.width, height: block.height},
    marksMiddle(marks),
    ctx,
  );
  const label: SceneNode = {
    ...annotationTextNode(block, style, {
      key: `${key}-label`,
      x: box.x + box.width / 2,
      y: box.y,
      align: "middle",
    }),
    aria: {hidden: true},
  };
  return {
    body,
    labels: textHalo([label], chartBackground(viz), 3),
    labelBox: box,
  };
}
