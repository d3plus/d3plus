/**
    The scene side of a Plot's `connectGaps`: each line's gaps, read from its
    rows, and the edits that break the line there (or, with `"zero"`, run it,
    or an unstacked area, down to zero across them). A line keeps its one path
    through every point, so it follows its curve across a gap; its dash array
    leaves the gaps out, its hit area stops at them, and a bridge (the same
    path, drawn only across the gaps) is decoration that takes no pointer or
    keyboard focus. Confidence bands are clipped to the runs between gaps.
*/
import {area as d3Area, line as d3Line} from "d3-shape";

import type {GroupNode, SceneNode} from "@d3plus/render";

import {parseDash} from "../../shapes/Shape.js";
import type {PlotDatum} from "../features/plotPaint.js";
import type {ShapeEmitContext} from "../features/shapeEmit.js";
import {
  complementIntervals,
  gapSpan,
  gapSteps,
  gapsAfter,
  intersectIntervals,
  intervalsDash,
  patternIntervals,
  pointLengths,
  resolveConnectGaps,
  runIndices,
  runPath,
  splitGaps,
  type GapBridge,
  type Interval,
} from "./connectGaps.js";
import {curvePolyline} from "./curveLength.js";
import {discreteRank} from "./forecast.js";
import {curveFactory, lineCurve} from "./lineCurve.js";
import {vizDiscrete} from "../viz/discrete.js";

type Point = [number, number];

/** One line's gaps, measured along its path. */
export interface SeriesGaps {
  /** The line's points, in plot space and drawn order. */
  points: Point[];
  /** The indices a gap follows. */
  gaps: number[];
  /** The stretches of the path that cross a gap. */
  gapIntervals: Interval[];
  /** The stretches a bridge crosses: every gap's, or with `maxSpan` the narrow ones'. */
  bridged: Interval[];
  /** The path's length. */
  total: number;
  /** With `"zero"`: the line's points with each missing step at zero, in drawn order. */
  filled?: Point[];
  /** With `"zero"`: the line's rows with a row at zero for each missing step, in drawn order. */
  filledRows?: PlotDatum[];
}

/** Every gapped line of a Line group, by series id, and how to draw the gaps. */
export interface LineGaps {
  series: Map<string, SeriesGaps>;
  bridge: GapBridge | null;
  curve: string;
  /** `0` when the discrete axis is x, `1` when it is y. */
  axis: 0 | 1;
  /** Whether each line runs through zero at its missing steps (`"zero"`). */
  zero?: boolean;
}

/**
    A line's rows with a row at zero for each missing step inside its gaps,
    each a copy of the row before the gap.
    @param list The line's rows, in drawn order.
    @param steps The missing positions inside each gap (see `gapSteps`).
    @param valueAt The discrete-axis value at each position.
    @param discrete The discrete axis.
*/
function zeroFilled(
  list: PlotDatum[],
  steps: Map<number, number[]>,
  valueAt: Map<number, unknown>,
  discrete: "x" | "y",
): PlotDatum[] {
  const value = discrete === "x" ? "y" : "x";
  return list.flatMap((d, k) => {
    const out = [d];
    (steps.get(k) ?? []).forEach(step => {
      const zero: Record<string, unknown> = {
        ...d,
        [discrete]: valueAt.get(step),
      };
      if (d[`${discrete}2`] !== undefined)
        zero[`${discrete}2`] = valueAt.get(step);
      zero[d[`${value}2`] !== undefined ? `${value}2` : value] = 0;
      out.push(zero as PlotDatum);
    });
    return out;
  });
}

/** Far enough past the plot that a clip band reaches every edge. */
const FAR = 1e5;

/**
    The gaps in each line of a Line group (or area of an Area group), or null
    when `connectGaps` draws lines straight through them or no line has one.
    A gap is a step of the discrete axis that some line in the group has and
    this one skips, or one of this line's own rows whose value can't be
    plotted (`null`, `NaN`).
    @param ctx The group's emit context.
    @param shape The group's shape.
*/
export function lineGaps(
  ctx: ShapeEmitContext,
  shape: "Line" | "Area" = "Line",
): LineGaps | null {
  const {viz, values} = ctx;
  const setting = resolveConnectGaps(viz.schema.connectGaps);
  if (!setting || !values.length) return null;
  const rows = values as PlotDatum[];
  const missing = (ctx.missingRows ?? []).filter(d => d.shape === shape);
  const discrete = vizDiscrete(viz) === "y" ? "y" : "x";
  const axis = discrete === "y" ? 1 : 0;
  const rank = discreteRank([
    ...rows.map(d => d[discrete]),
    ...missing.map(d => d[discrete]),
  ]);
  const steps = rows.map(d => rank(d[discrete]));
  const valueAt = new Map<number, unknown>();
  [...rows, ...missing].forEach(d =>
    valueAt.set(rank(d[discrete]), d[discrete]),
  );
  const first: unknown = rows[0][discrete];
  const span = gapSpan(
    [...valueAt.keys()],
    !(first instanceof Date) && typeof first !== "number",
  );
  const ownMissing = new Map<string, number[]>();
  missing.forEach(d => {
    const id = `${d.id}`;
    if (!ownMissing.has(id)) ownMissing.set(id, []);
    ownMissing.get(id)!.push(rank(d[discrete]));
  });
  const bySeries = new Map<string, PlotDatum[]>();
  rows.forEach(d => {
    const id = `${d.id}`;
    if (!bySeries.has(id)) bySeries.set(id, []);
    bySeries.get(id)!.push(d);
  });

  const px = ctx.shapeConfig.x as (d: PlotDatum) => number;
  const py = ctx.shapeConfig.y as (d: PlotDatum) => number;
  const curve = lineCurve(viz, rows[0], shape);
  const series = new Map<string, SeriesGaps>();
  const place = (d: PlotDatum) => [px(d), py(d)] as Point;
  const zeroed = (list: PlotDatum[], inside: Map<number, number[]>) => {
    const filledRows = zeroFilled(list, inside, valueAt, discrete);
    return {filledRows, filled: filledRows.map(place)};
  };
  bySeries.forEach((list, id) => {
    const ranks = list.map(d => rank(d[discrete]));
    const absent = steps.concat(ownMissing.get(id) ?? []);
    let gaps = gapsAfter(ranks, absent);
    let bridgedGaps = gaps;
    if (setting.maxSpan !== undefined) {
      const {short, long} = splitGaps(gaps, ranks, span, setting.maxSpan);
      // Without a bridge style, a narrow gap draws straight through.
      if (!setting.bridge) gaps = long;
      bridgedGaps = short;
    }
    if (!gaps.length) return;
    const points = list.map(place);
    const {at, total} = pointLengths(
      curvePolyline(points, curve),
      axis,
      points.map(p => p[axis]),
    );
    const interval = (k: number) => [at[k], at[k + 1]] as Interval;
    series.set(id, {
      points,
      gaps,
      gapIntervals: gaps.map(interval),
      bridged: bridgedGaps.map(interval),
      total,
      ...(setting.zero ? zeroed(list, gapSteps(ranks, gaps, absent)) : {}),
    });
  });
  if (!series.size) return null;
  return {series, bridge: setting.bridge, curve, axis, zero: setting.zero};
}

/** The series id a Line or Area node draws, read from its first point's row. */
function seriesOf(node: SceneNode): string | undefined {
  const first = node.interactionPoints?.[0]?.datum as PlotDatum | undefined;
  return first ? `${first.id}` : undefined;
}

/** The dash array that draws `own`'s pattern along a line's runs and leaves its gaps empty. */
function brokenDash(own: number[] | undefined, line: SeriesGaps): number[] {
  const runs = complementIntervals(line.gapIntervals, line.total);
  return intervalsDash(
    intersectIntervals(patternIntervals(own, 0, line.total), runs),
    line.total,
  );
}

/** A non-interactive copy of a line drawn only across its gaps, in the bridge's style. */
function bridgeNode(
  node: SceneNode,
  line: SeriesGaps,
  bridge: GapBridge,
): SceneNode {
  const paint = node.paint ?? {};
  const dash = intervalsDash(
    line.bridged.flatMap(([start, end]) =>
      patternIntervals(bridge.strokeDasharray, start, end),
    ),
    line.total,
  );
  return {
    ...node,
    key: `${node.key}::gap`,
    interactive: false,
    interactionPoints: undefined,
    aria: {hidden: true},
    paint: {
      ...paint,
      stroke: bridge.stroke ?? paint.stroke,
      strokeWidth: bridge.strokeWidth ?? paint.strokeWidth,
      strokeDasharray: dash,
      opacity: (paint.opacity ?? 1) * bridge.opacity,
    },
  } as SceneNode;
}

/**
    Breaks each gapped line among a Line group's nodes: the line's dash array
    leaves its gaps empty, its hit area stops at them, and a bridge follows
    it when `connectGaps` asks for one.
    @param nodes The Line shape's computed nodes.
    @param gaps The group's gaps (see `lineGaps`).
*/
export function breakLines(nodes: SceneNode[], gaps: LineGaps): SceneNode[] {
  return nodes.flatMap(node => {
    if (node.type !== "path" || node.shapeType !== "Line") return [node];
    const id = seriesOf(node);
    const line = id === undefined ? undefined : gaps.series.get(id);
    if (!line) return [node];
    const tx = node.transform?.x ?? 0,
      ty = node.transform?.y ?? 0;
    if (line.filled) {
      const local = line.filled.map(([x, y]) => [x - tx, y - ty] as Point);
      const d = d3Line().curve(curveFactory(gaps.curve))(local) || "";
      return [{...node, d, series: undefined} as SceneNode];
    }
    if (String(node.key).endsWith("::hit")) {
      const local = line.points.map(([x, y]) => [x - tx, y - ty] as Point);
      return [{...node, d: runPath(local, line.gaps, gaps.curve, gaps.axis)}];
    }
    const own = parseDash(node.paint?.strokeDasharray);
    const broken = {
      ...node,
      paint: {...node.paint, strokeDasharray: brokenDash(own, line)},
    } as SceneNode;
    return gaps.bridge
      ? [broken, bridgeNode(node, line, gaps.bridge)]
      : [broken];
  });
}

/** A clip path covering a line's runs along the discrete axis, open past its ends. */
function runsClip(line: SeriesGaps, axis: 0 | 1): string {
  const {points} = line;
  const runs = runIndices(points.length, line.gaps);
  // Which way the line runs in pixels: `false` on a reversed axis.
  const forward = points[points.length - 1][axis] >= points[0][axis];
  return runs
    .map(([first, last], k) => {
      const a = points[first][axis],
        b = points[last][axis];
      let lo = Math.min(a, b),
        hi = Math.max(a, b);
      // The first run reaches back past the line's start, the last on past its end.
      if (!k && forward) lo = -FAR;
      if (!k && !forward) hi = FAR;
      if (k === runs.length - 1 && forward) hi = FAR;
      if (k === runs.length - 1 && !forward) lo = -FAR;
      return axis
        ? `M${-FAR},${lo}H${FAR}V${hi}H${-FAR}Z`
        : `M${lo},${-FAR}H${hi}V${FAR}H${lo}Z`;
    })
    .join("");
}

/**
    Clips each gapped line's confidence bands to the runs between its gaps,
    so no band spans a stretch with no value.
    @param nodes The band Areas' computed nodes.
    @param gaps The group's gaps (see `lineGaps`).
*/
export function clipBands(nodes: SceneNode[], gaps: LineGaps): SceneNode[] {
  return nodes.map(node => {
    const id = seriesOf(node);
    const line = id === undefined ? undefined : gaps.series.get(id);
    if (!line || node.shapeType !== "Area") return node;
    const group: GroupNode = {
      type: "group",
      key: `${node.key}::gaps`,
      clip: {type: "path", d: runsClip(line, gaps.axis)},
      children: [node],
    };
    return group;
  });
}

/** The position accessors an Area draws with (see `Area._sceneGeometry`). */
export interface AreaAccessors {
  x: (d: PlotDatum, i: number) => number;
  x0: (d: PlotDatum, i: number) => number;
  x1: ((d: PlotDatum, i: number) => number) | null;
  y: (d: PlotDatum, i: number) => number;
  y0: (d: PlotDatum, i: number) => number;
  y1: ((d: PlotDatum, i: number) => number) | null;
}

/**
    Runs each gapped area among an Area group's nodes down to zero across its
    gaps (`connectGaps: "zero"`): its outline passes through a point at zero
    at each missing step. Its hover points stay on its own rows.
    @param nodes The Area shape's computed nodes.
    @param gaps The group's gaps (see `lineGaps`).
    @param at The Area's own position accessors.
*/
export function zeroAreas(
  nodes: SceneNode[],
  gaps: LineGaps,
  at: AreaAccessors,
): SceneNode[] {
  return nodes.map(node => {
    if (node.type !== "path" || node.shapeType !== "Area") return node;
    const id = seriesOf(node);
    const rows = id === undefined ? undefined : gaps.series.get(id)?.filledRows;
    if (!rows) return node;
    const tx = node.transform?.x ?? 0,
      ty = node.transform?.y ?? 0;
    const offX = (fn: AreaAccessors["x"]) => (d: PlotDatum, i: number) =>
      fn(d, i) - tx;
    const offY = (fn: AreaAccessors["y"]) => (d: PlotDatum, i: number) =>
      fn(d, i) - ty;
    const gen = d3Area<PlotDatum>()
      .curve(curveFactory(gaps.curve))
      .x(offX(at.x))
      .x0(offX(at.x0))
      .y(offY(at.y))
      .y0(offY(at.y0));
    if (at.x1) gen.x1(offX(at.x1));
    else gen.x1(null);
    if (at.y1) gen.y1(offY(at.y1));
    else gen.y1(null);
    return {...node, d: gen(rows) || "", series: undefined} as SceneNode;
  });
}

/**
    An Area group's nodes, their gaps drawn as `connectGaps` sets: each
    unstacked area run down to zero across its gaps when it is `"zero"`
    (see `zeroAreas`). A stack's filler rows (see `stackGaps`) take no
    hover: it finds the stack's own rows.
    @param ctx The Area group's emit context.
    @param nodes The Area shape's computed nodes.
    @param at The Area's own position accessors.
*/
export function areaGaps(
  ctx: ShapeEmitContext,
  nodes: SceneNode[],
  at: AreaAccessors,
): SceneNode[] {
  if (ctx.viz.schema.stacked)
    return nodes.map(node =>
      node.interactionPoints?.some(p => (p.datum as PlotDatum).gapFill)
        ? ({
            ...node,
            interactionPoints: node.interactionPoints.filter(
              p => !(p.datum as PlotDatum).gapFill,
            ),
          } as SceneNode)
        : node,
    );
  if (ctx.viz.schema.connectGaps !== "zero") return nodes;
  const gaps = lineGaps(ctx, "Area");
  return gaps ? zeroAreas(nodes, gaps, at) : nodes;
}
