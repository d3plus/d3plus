/**
    What placed annotations keep clear of, read off a Plot's drawn scene:
    annotation text (reference labels), callout boxes and drag grips as
    boxes nothing may overlap, the data labels as boxes to cover few of, the
    data marks as boxes to cover as little of as possible, and the series
    and reference lines as segments to cross as few of as possible.
*/
import {path2polygon, pathBounds} from "@d3plus/math";
import type {SceneNode, Transform} from "@d3plus/render";

import type {Box} from "./calloutLayout.js";
import type {TracedSegment} from "./calloutPlacement.js";
import {polylineSegments} from "./labelSlots.js";
import {GRIP_KEY} from "./referenceDragGrip.js";
import {mapBox, mapper, ownBoxes} from "./sceneBounds.js";

type Point = [number, number];

/** What placed annotations keep clear of. */
export interface SceneObstacles {
  /** Boxes nothing may overlap. */
  hard: Box[];
  /** The data labels' boxes, to cover few of. */
  labels: Box[];
  /** Boxes to cover as little of as possible. */
  soft: Box[];
  /** Lines to cross as few of as possible, each segment numbered with its line. */
  segments: TracedSegment[];
}

/** How finely paths are traced into segments, in pixels. */
const PATH_STEP = 10;

/** A filled path no larger than this (in square pixels) counts as a box. */
const SMALL_PATH = 2500;

const finite = (b: Box): boolean =>
  [b.x, b.y, b.width, b.height].every(Number.isFinite);

/** The box around a node's own boxes, mapped through `map`, or null. */
function nodeBox(node: SceneNode, map: (p: Point) => Point): Box | null {
  const boxes = ownBoxes(node)
    .map(b => mapBox(b, map))
    .filter(finite);
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map(b => b.x)),
    y = Math.min(...boxes.map(b => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map(b => b.x + b.width)) - x,
    height: Math.max(...boxes.map(b => b.y + b.height)) - y,
  };
}

/** A line, an area's top, or a large or unfilled path, as segments. */
function nodeSegments(
  node: SceneNode,
  map: (p: Point) => Point,
  line: number,
): TracedSegment[] {
  const points: Point[] =
    node.type === "line"
      ? node.points
      : node.type === "area"
        ? node.topline
        : node.type === "path"
          ? (path2polygon(node.d, PATH_STEP) as Point[])
          : [];
  return polylineSegments(points.map(map)).map(s => ({...s, line}));
}

/** Whether a node is a small filled path (a box plot's box, a custom mark) better read as a box. */
function smallFilledPath(node: SceneNode): boolean {
  if (node.type !== "path" || !node.paint?.fill || node.paint.fill === "none")
    return false;
  const b = pathBounds(node.d);
  return finite(b) && b.width * b.height <= SMALL_PATH;
}

/** Sorts one data-mark node into the obstacles. */
function addMark(
  out: SceneObstacles,
  node: SceneNode,
  map: (p: Point) => Point,
): void {
  if (node.type === "text") {
    const box = nodeBox(node, map);
    if (box) out.labels.push(box);
  } else if (
    node.type === "rect" ||
    node.type === "circle" ||
    node.type === "image" ||
    smallFilledPath(node)
  ) {
    const box = nodeBox(node, map);
    if (box) out.soft.push(box);
  } else out.segments.push(...nodeSegments(node, map, out.segments.length));
}

/** Sorts one annotation node into the obstacles. */
function addChrome(
  out: SceneObstacles,
  node: SceneNode,
  map: (p: Point) => Point,
): void {
  const key = String(node.key);
  if (
    node.type === "text" ||
    key.endsWith("-box") ||
    key.endsWith(GRIP_KEY) ||
    key.endsWith("-marker")
  ) {
    const box = nodeBox(node, map);
    if (box) out.hard.push(box);
  } else if (node.type === "line" || node.type === "path")
    out.segments.push(...nodeSegments(node, map, out.segments.length));
}

/**
    The obstacles in a Plot's drawn data marks and its annotations, in the
    space of `marks` (hit areas skipped, group transforms composed).
    @param marks The data marks and their labels.
    @param chrome The annotations drawn so far.
*/
export function sceneObstacles(
  marks: SceneNode[],
  chrome: SceneNode[] = [],
): SceneObstacles {
  const out: SceneObstacles = {hard: [], labels: [], soft: [], segments: []};
  const walk = (
    list: SceneNode[],
    chain: Transform[],
    add: typeof addMark,
  ): void => {
    for (const node of list) {
      if (String(node.key).endsWith("::hit")) continue;
      const next = node.transform ? [...chain, node.transform] : chain;
      if (node.type === "group") walk(node.children, next, add);
      else add(out, node, mapper(next));
    }
  };
  walk(marks, [], addMark);
  walk(chrome, [], addChrome);
  return out;
}
