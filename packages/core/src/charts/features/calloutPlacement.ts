/**
    Where callouts without a `dx`/`dy` go: each tries spots around its
    anchor (every direction, near to far, above first) and takes the one that
    covers the least of the chart. A spot must lie inside the plot, cover no
    anchor, keep clear of the boxes nothing may overlap (annotation text,
    other callouts), and cover little of the chart; among those, the data
    labels, marks, and lines it covers, its direction and distance, and the
    connectors it crosses weigh against it.
    The callouts that set no `priority` are placed first, in order (they
    are never dropped: with no spot clear, one takes the spot that breaks
    the fewest hard rules, overlapping or covering an anchor, then covers
    the least); then the rest, highest priority first, each dropped when no
    spot is clear. Each joins the obstacles of the ones after it. A callout
    keeps the spot it held on the last draw while that spot stays nearly as
    good as the best, so a redraw, a zoom, or a dragged line does not
    shuffle the notes.
*/
import type {PlotRect} from "./annotationFrame.js";
import {BoxGrid} from "./boxGrid.js";
import {
  clampBox,
  connectorEndpoints,
  type Box,
  type Point,
} from "./calloutLayout.js";
import {segmentBox, segmentHitsBox, type LabelSegment} from "./labelSlots.js";

/** The directions a callout tries, in radians (y down), preferred first: above, then around. */
export const CALLOUT_DIRECTIONS: number[] = [
  -90, -67.5, -112.5, -45, -135, -22.5, -157.5, 0, 180, 22.5, 157.5, 45, 135,
  67.5, 112.5, 90,
].map(deg => (deg * Math.PI) / 180);

/** The gaps tried between the anchor and the box, in pixels, nearest first. */
export const CALLOUT_DISTANCES = [16, 32, 56, 88, 128];

/** What each of `CALLOUT_DISTANCES` adds to a spot's cost: a far note reads worse than a near one. */
const DISTANCE_COST = [0, 0.4, 1.2, 2.5, 4];

/** The gap beyond which a callout's connector curves (see `connectorCurve`). */
export const CURVE_DISTANCE = 50;

/** The room kept between a callout and the boxes it stays clear of, in pixels. */
const GAP = 4;

/**
    The most a spot may cover of the chart (its data labels, marks, lines,
    and other connectors, weighed as in `spotCost`): about one data label
    and a line. A callout that can be dropped takes no spot over it; one
    that can't weighs the clutter like any other spot's.
*/
const CLUTTER_LIMIT = 5;

/** What each hard rule broken adds to the cost of a spot taken when none is clear. */
const BROKEN_COST = 1000;

/** How much nearly as good the spot held last draw must be to be kept. */
const STICKY = 1;

/** What callouts keep clear of. */
export interface CalloutObstacles {
  /** Boxes no callout may overlap: annotation text, other callouts' boxes. */
  hard: Box[];
  /** Boxes a callout covers few of: the data labels. */
  labels: Box[];
  /** Boxes a callout covers as little of as it can: the data marks. */
  soft: Box[];
  /**
      Lines a callout crosses as few of as it can: series, reference lines.
      Segments sharing a `line` count once.
  */
  segments: TracedSegment[];
  /** Points no callout may cover: every callout's anchor. */
  anchors: Point[];
}

/** A segment, and the line it is a piece of. */
export type TracedSegment = LabelSegment & {line?: number};

/** One callout to place. */
export interface CalloutRequest {
  anchor: Point;
  size: {width: number; height: number};
  /**
      Placed before the callouts of a lower priority, after those that set
      none. A callout that sets one is dropped when no spot is clear; one
      that does not is always drawn.
  */
  priority?: number;
  /** Whether the box stays inside the plot. Defaults to `true`. */
  clamp?: boolean;
  /** The spot (see `calloutSpots`) it held on the last draw. */
  previous?: number;
}

/** A spot a callout may take: its box, how far it is from the anchor, and whether it was moved into the plot. */
export interface CalloutSpot {
  box: Box;
  /** The spot's index among a callout's spots. */
  index: number;
  /** The gap between the anchor and the box, in pixels. */
  distance: number;
  direction: number;
  clamped: boolean;
}

/** Where a callout went, or null when it was dropped. */
export interface CalloutPlacement {
  box: Box;
  /** Its spot's index, to keep it there next draw. */
  index: number;
  /** Whether its connector curves: the box sits far from its anchor. */
  curve: boolean;
}

/** Whether two boxes overlap, `gap` apart. */
const overlap = (a: Box, b: Box, gap = 0): boolean =>
  a.x < b.x + b.width + gap &&
  b.x < a.x + a.width + gap &&
  a.y < b.y + b.height + gap &&
  b.y < a.y + a.height + gap;

/** The area two boxes share. */
const shared = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** Whether a point lies in a box grown by `margin`. */
const covers = (box: Box, [x, y]: Point, margin: number): boolean =>
  x > box.x - margin &&
  x < box.x + box.width + margin &&
  y > box.y - margin &&
  y < box.y + box.height + margin;

/**
    How far a point lies from a box, in pixels (0 inside it).
    @param box The box.
    @param point The point.
*/
export function boxGap(box: Box, [x, y]: Point): number {
  const dx = Math.max(box.x - x, 0, x - (box.x + box.width));
  const dy = Math.max(box.y - y, 0, y - (box.y + box.height));
  return Math.hypot(dx, dy);
}

/** Whether a box lies inside the plot, to half a pixel. */
const insidePlot = (b: Box, plot: PlotRect): boolean =>
  b.x >= plot.x0 - 0.5 &&
  b.y >= plot.y0 - 0.5 &&
  b.x + b.width <= plot.x1 + 0.5 &&
  b.y + b.height <= plot.y1 + 0.5;

/**
    The box `distance` pixels from the anchor in `direction`: the box's
    nearest point to the anchor lies that far along the direction, a corner
    on a diagonal and a side's middle on a straight one.
    @param anchor The anchor.
    @param size The box's size.
    @param direction The direction, in radians (y down).
    @param distance The gap, in pixels.
*/
export function spotBox(
  anchor: Point,
  size: {width: number; height: number},
  direction: number,
  distance: number,
): Box {
  const ux = Math.cos(direction),
    uy = Math.sin(direction);
  const m = Math.max(Math.abs(ux), Math.abs(uy));
  const cx = anchor[0] + ux * distance + (ux / m) * (size.width / 2);
  const cy = anchor[1] + uy * distance + (uy / m) * (size.height / 2);
  return {
    x: cx - size.width / 2,
    y: cy - size.height / 2,
    width: size.width,
    height: size.height,
  };
}

/**
    Every spot a callout tries, direction by direction (see
    `CALLOUT_DIRECTIONS`), near to far (see `CALLOUT_DISTANCES`). With
    `clamp`, a spot that leaves the plot moves inside it, and is left out
    when that puts it over its anchor.
    @param anchor The anchor.
    @param size The box's size.
    @param plot The plot area.
    @param clamp Whether the box stays inside the plot.
*/
export function calloutSpots(
  anchor: Point,
  size: {width: number; height: number},
  plot: PlotRect,
  clamp = true,
): CalloutSpot[] {
  const out: CalloutSpot[] = [];
  CALLOUT_DIRECTIONS.forEach((direction, d) => {
    CALLOUT_DISTANCES.forEach((distance, k) => {
      const index = d * CALLOUT_DISTANCES.length + k;
      const box = spotBox(anchor, size, direction, distance);
      if (!clamp || insidePlot(box, plot)) {
        out.push({box, index, distance, direction: d, clamped: false});
        return;
      }
      const moved = clampBox(box, plot);
      if (!covers(moved, anchor, GAP) && insidePlot(moved, plot))
        out.push({box: moved, index, distance, direction: d, clamped: true});
    });
  });
  return out;
}

/** The obstacles in grids, so each test looks only at those near a box. */
interface ObstacleGrids {
  hard: BoxGrid<Box>;
  labels: BoxGrid<Box>;
  soft: BoxGrid<Box>;
  segments: BoxGrid<TracedSegment>;
  anchors: BoxGrid<Point>;
  /** The placed callouts' connectors. */
  connectors: LabelSegment[];
}

const pointBox = ([x, y]: Point): Box => ({x, y, width: 0, height: 0});

function grids(obstacles: CalloutObstacles): ObstacleGrids {
  const out: ObstacleGrids = {
    hard: new BoxGrid<Box>(64),
    labels: new BoxGrid<Box>(64),
    soft: new BoxGrid<Box>(64),
    segments: new BoxGrid<TracedSegment>(64),
    anchors: new BoxGrid<Point>(64),
    connectors: [],
  };
  const finite = (b: Box) =>
    [b.x, b.y, b.width, b.height].every(Number.isFinite);
  obstacles.hard.filter(finite).forEach(b => out.hard.add(b, b));
  obstacles.labels.filter(finite).forEach(b => out.labels.add(b, b));
  obstacles.soft.filter(finite).forEach(b => out.soft.add(b, b));
  obstacles.segments.forEach(s => {
    const b = segmentBox(s);
    if (finite(b)) out.segments.add(b, s);
  });
  obstacles.anchors.forEach(p => {
    if (p.every(Number.isFinite)) out.anchors.add(pointBox(p), p);
  });
  return out;
}

/** The connector a callout at `box` draws to its anchor, as a segment. */
function connectorSegment(box: Box, anchor: Point): LabelSegment | null {
  const ends = connectorEndpoints(box, anchor);
  return ends
    ? {x1: ends.from[0], y1: ends.from[1], x2: ends.to[0], y2: ends.to[1]}
    : null;
}

/** Whether two segments cross. */
function segmentsCross(a: LabelSegment, b: LabelSegment): boolean {
  const side = (s: LabelSegment, x: number, y: number) =>
    Math.sign((s.x2 - s.x1) * (y - s.y1) - (s.y2 - s.y1) * (x - s.x1));
  return (
    side(a, b.x1, b.y1) * side(a, b.x2, b.y2) < 0 &&
    side(b, a.x1, a.y1) * side(b, a.x2, a.y2) < 0
  );
}

/**
    What a spot costs, how many hard rules it breaks (overlapping a hard
    obstacle, covering an anchor, a connector through a hard obstacle, each
    one), and whether it covers more of the chart than `CLUTTER_LIMIT`
    allows. Covering data labels and marks, crossing lines and other connectors, a
    connector through data labels, a direction other than straight up,
    distance, and being moved into the plot all add to the cost.
*/
function spotCost(
  spot: CalloutSpot,
  anchor: Point,
  g: ObstacleGrids,
): {cost: number; broken: number; cluttered: boolean} {
  const {box} = spot;
  const grown = {
    x: box.x - GAP,
    y: box.y - GAP,
    width: box.width + GAP * 2,
    height: box.height + GAP * 2,
  };
  let broken = 0;
  for (const b of g.hard.near(grown)) if (overlap(box, b, GAP)) broken++;
  for (const p of g.anchors.near(grown)) if (covers(box, p, GAP)) broken++;
  const link = connectorSegment(box, anchor);
  if (link)
    for (const b of g.hard.near(segmentBox(link)))
      if (segmentHitsBox(link, b) && !covers(b, anchor, 1)) broken++;
  const area = box.width * box.height || 1;
  let cost = 0;
  for (const b of g.labels.near(grown)) if (overlap(box, b, GAP)) cost += 3;
  if (link)
    for (const b of g.labels.near(segmentBox(link)))
      if (segmentHitsBox(link, b)) cost += 1;
  for (const b of g.soft.near(box)) cost += (6 * shared(box, b)) / area;
  const crossed = new Set<unknown>();
  for (const s of g.segments.near(box))
    if (segmentHitsBox(s, box)) crossed.add(s.line ?? s);
  cost += crossed.size * 1.5;
  if (link) for (const c of g.connectors) if (segmentsCross(link, c)) cost += 2;
  for (const c of g.connectors) if (segmentHitsBox(c, box)) cost += 3;
  const cluttered = cost > CLUTTER_LIMIT;
  const turn = spot.direction / CALLOUT_DIRECTIONS.length;
  return {
    cost:
      cost +
      turn * 0.8 +
      DISTANCE_COST[CALLOUT_DISTANCES.indexOf(spot.distance)] +
      (spot.clamped ? 0.6 : 0),
    broken,
    cluttered,
  };
}

/**
    Places callouts (see the module notes): each request's box and spot, in
    request order, or null for a callout with a `priority` dropped for want
    of room.
    @param requests The callouts.
    @param obstacles What they keep clear of; the requests' anchors join `anchors`.
    @param plot The plot area.
*/
export function placeCallouts(
  requests: CalloutRequest[],
  obstacles: CalloutObstacles,
  plot: PlotRect,
): (CalloutPlacement | null)[] {
  const g = grids({
    ...obstacles,
    anchors: [...obstacles.anchors, ...requests.map(r => r.anchor)],
  });
  // Unset first, then highest priority first; ties in order.
  const rank = (i: number) => requests[i].priority ?? Infinity;
  const order = requests
    .map((_, i) => i)
    .sort((a, b) => rank(b) - rank(a) || a - b);
  const out: (CalloutPlacement | null)[] = requests.map(() => null);
  for (const i of order) {
    const r = requests[i];
    const spots = calloutSpots(r.anchor, r.size, plot, r.clamp !== false);
    let best: CalloutSpot | null = null,
      bestCost = Infinity,
      held: CalloutSpot | null = null,
      heldCost = Infinity;
    const strict = r.priority !== undefined;
    for (const spot of spots) {
      const {cost: own, broken, cluttered} = spotCost(spot, r.anchor, g);
      const cost =
        strict && (broken || cluttered) ? Infinity : own + broken * BROKEN_COST;
      if (cost < bestCost) [best, bestCost] = [spot, cost];
      if (spot.index === r.previous) [held, heldCost] = [spot, cost];
    }
    const pick = held && heldCost <= bestCost + STICKY ? held : best;
    if (!pick || !Number.isFinite(bestCost)) continue;
    out[i] = {
      box: pick.box,
      index: pick.index,
      curve: boxGap(pick.box, r.anchor) > CURVE_DISTANCE,
    };
    g.hard.add(pick.box, pick.box);
    const link = connectorSegment(pick.box, r.anchor);
    if (link) g.connectors.push(link);
  }
  return out;
}
