/**
    Node and link resolution shared by the node-link charts (Network,
    ArcDiagram): merges `data` onto `nodes` by id, and resolves each link's
    `source`/`target` (an index into `nodes`, a node object, or an id string)
    to its node record.
*/

import {min} from "d3-array";
import type {SimulationNodeDatum} from "d3-force";
import {zoomTransform} from "d3-zoom";

import type {DataPoint} from "@d3plus/data";

import type {VizInstance} from "../viz/vizTypes.js";
import {computeTimeFilter, timelessPass} from "../pipeline/preDrawData.js";
import {makeLinkDatum, setLinkValue} from "../features/linkInteraction.js";
import type {LinkDatum, LinkEnd} from "../features/linkInteraction.js";
import type {LinkAnchor} from "../features/linkLabelGeometry.js";
import type {SelfLoopGeometry} from "../features/selfLoops.js";

/** One resolved node: its merged row, its `nodes` entry, and its sizing inputs. */
export interface GraphNode extends SimulationNodeDatum {
  __d3plus__: true;
  /** The `data` row for this node, or its `nodes` entry when no row matches. */
  data: DataPoint;
  i: number;
  id: string;
  fx: number;
  fy: number;
  /** The node's entry in `nodes`. */
  node: DataPoint;
  /** The node's raw `size` value (or `sizeMin` when unsized), before scaling. */
  r: number;
  shape: string;
  width?: number;
  height?: number;
}

/** One resolved link: its endpoints' node records and its raw `linkSize` value. */
export interface GraphLink {
  source: GraphNode;
  target: GraphNode;
  size: number;
  /** The datum the link is drawn with, when both its ends resolve (see `makeLinkDatum`). */
  datum?: LinkDatum;
  /** The loop a link from a node to itself draws as, once laid out. */
  loop?: SelfLoopGeometry;
  /**
      The link's path, from its source to its target: bundled (see
      `linkBundle`), or routed through the layers of `layout:
      "hierarchical"` (see `routeHierarchicalLinks`).
  */
  points?: [number, number][];
  /** Where a routed link's label goes. */
  labelAt?: LinkAnchor;
  /** The stems a routed link shares with others (see `RoutedEdge`). */
  stems?: {source: string; target: string};
}

/** A node record as a link end. */
export const graphLinkEnd = (n: GraphNode): LinkEnd => ({
  data: n.data,
  i: n.i,
  id: n.id,
});

type RawLink = {
  source: string | number | DataPoint;
  target: string | number | DataPoint;
};

/** A node row's id: its `groupBy` id, else its `nodeGroupBy` id at the drawn depth. */
export function graphNodeId(
  viz: VizInstance,
  d: Record<string, unknown>,
  i: number,
): string {
  return `${viz._id(d as DataPoint, i) || viz.schema.nodeGroupBy[min([viz._drawDepth, viz.schema.nodeGroupBy.length - 1]) as number](d, i)}`;
}

/**
    Whether a `nodes` or `links` row is in the period the timeline selects
    (the chart's `timeFilter`, or the one it starts on): a row with no
    `time` value is in every period. Undefined without `time`.
*/
export function graphPeriod(
  v: VizInstance,
): ((d: DataPoint, i: number) => boolean) | undefined {
  if (!v.schema.time) return undefined;
  const filter = v.schema.timeFilter || computeTimeFilter(v);
  return filter ? timelessPass(v, filter) : undefined;
}

/** The `links` in the selected period (see `graphPeriod`), each with its index in `links`. */
function periodLinks(v: VizInstance): {link: RawLink; i: number}[] {
  const links = (v.schema.links as RawLink[]).map((link, i) => ({link, i}));
  const period = graphPeriod(v);
  return period
    ? links.filter(({link, i}) => period(link as unknown as DataPoint, i))
    : links;
}

/**
    The ids of a small-multiple panel's own rows (see `facet`), or
    undefined outside a panel: a panel draws only the nodes its rows stand
    for, so `nodes` and `links` shared by every panel don't pull in the
    other panels' nodes.
*/
export function panelNodeIds(v: VizInstance): Set<string> | undefined {
  if (v._facetStep !== "panel") return undefined;
  const data = (v._filteredData ?? []) as DataPoint[];
  return new Set(data.map((d, i) => graphNodeId(v, d, i)));
}

/**
    The chart's node rows: `nodes` when set, else one row per data row and
    one per link end no data row stands for (the link's own object, or
    `{id}` for an id), so a chart given only `data` and `links` still draws
    its nodes, linked or not. A small-multiple panel keeps only the rows
    its own data rows stand for (see `panelNodeIds`).
*/
export function graphNodeRows(v: VizInstance): DataPoint[] {
  const nodes = v.schema.nodes as DataPoint[];
  const period = graphPeriod(v);
  const panel = panelNodeIds(v);
  if (nodes.length) {
    const rows = period ? nodes.filter(period) : nodes;
    return panel
      ? rows.filter((d, i) => panel.has(graphNodeId(v, d, i)))
      : rows;
  }
  const data = v._filteredData as DataPoint[];
  const rows: DataPoint[] = [...data];
  if (panel) return rows;
  const ids = new Set(data.map((d, i) => graphNodeId(v, d, i)));
  for (const {link: l} of periodLinks(v))
    for (const end of [l.source, l.target]) {
      if (typeof end === "number" || end === undefined || end === null)
        continue;
      const row = (typeof end === "object" ? end : {id: end}) as DataPoint;
      const id = graphNodeId(v, row, rows.length);
      if (ids.has(id)) continue;
      ids.add(id);
      rows.push(row);
    }
  return rows;
}

/**
    Resolves the filtered data and the node rows (see `graphNodeRows`) into
    node records, in the order the ids first appear (data rows, then nodes).
    Only ids present in the node rows become nodes; a matching data row
    supplies a node's values. `fx`/`fy` read the chart's `x`/`y` accessors
    when it has them.
*/
export function resolveGraphNodes(v: VizInstance): GraphNode[] {
  const data = (v._filteredData as DataPoint[]).reduce(
    (obj: Record<string, DataPoint>, d, i) => {
      obj[v._id(d, i) as string] = d;
      return obj;
    },
    {},
  );

  const rawNodes: Record<string, DataPoint> = graphNodeRows(v).reduce(
    (obj: Record<string, DataPoint>, d, i) => {
      obj[graphNodeId(v, d as Record<string, unknown>, i)] = d;
      return obj;
    },
    {},
  );

  const position = (
    acc: VizInstance["_x"],
  ): ((x: DataPoint) => number) | undefined =>
    typeof acc === "function"
      ? (acc as unknown as (x: DataPoint) => number)
      : undefined;
  const xAcc = position(v._x);
  const yAcc = position(v._y);

  return Array.from(new Set(Object.keys(data).concat(Object.keys(rawNodes))))
    .map((id, i) => {
      const d = data[id];
      const n = rawNodes[id];
      if (n === undefined) return false;
      // Accessors read the node with its index, as its paint and handlers do.
      const pickFrom = <T>(
        accessor: (x: DataPoint, i: number) => T,
        validate: (x: T) => boolean = vv => vv !== undefined,
      ): T =>
        d !== undefined && validate(accessor(d, i))
          ? accessor(d, i)
          : accessor(n, i);
      const valid = (val: number) => !isNaN(val);
      return {
        __d3plus__: true,
        data: (d || n) as DataPoint,
        i,
        id,
        fx: xAcc ? pickFrom(xAcc, valid) : undefined,
        fy: yAcc ? pickFrom(yAcc, valid) : undefined,
        node: n,
        r: v._size
          ? pickFrom(v._size as (x: DataPoint) => number)
          : (v.schema.sizeMin as number),
        shape: pickFrom(v.schema.shape) as string,
      } as GraphNode;
    })
    .filter((n): n is GraphNode => !!n);
}

/**
    Resolves `links` against `nodes`, index-aligned with `links`: an endpoint
    that matches no node is undefined. A link whose ends both resolve gets its
    datum, which `linkSize` receives (with the link's index). Stashes the id → node lookup on
    `v.ctx.nodeLookup` and the id → neighbor nodes lookup on
    `v.ctx.linkLookup` (a link from a node to itself adds no neighbor). A
    link outside the timeline's selected period (see `graphPeriod`) resolves
    neither end.
*/
export function resolveGraphLinks(
  v: VizInstance,
  nodes: GraphNode[],
): GraphLink[] {
  const nodeLookup: Record<string, GraphNode> = nodes.reduce(
    (obj: Record<string, GraphNode>, d) => {
      obj[d.id] = d;
      return obj;
    },
    {},
  );
  v.ctx.nodeLookup = nodeLookup;

  const nodeByOriginal = new Map<DataPoint, GraphNode>();
  for (const n of nodes) nodeByOriginal.set(n.node, n);
  const endpoint = (ref: RawLink["source"], referenceType: string): GraphNode =>
    (referenceType === "number"
      ? nodeByOriginal.get((v.schema.nodes as DataPoint[])[ref as number])
      : referenceType === "string"
        ? nodeLookup[ref as string]
        : nodeLookup[(ref as DataPoint).id as string]) as GraphNode;
  const shown = new Set(periodLinks(v).map(({i}) => i));
  const links: GraphLink[] = (v.schema.links as RawLink[]).map((l, i) => {
    const referenceType = typeof l.source;
    // A link outside the selected period resolves no ends.
    const source = shown.has(i)
      ? endpoint(l.source, referenceType)
      : (undefined as unknown as GraphNode);
    const target = shown.has(i)
      ? endpoint(l.target, referenceType)
      : (undefined as unknown as GraphNode);
    if (!source || !target)
      return {size: v.schema.linkSize(l, i) as number, source, target};
    const datum = makeLinkDatum(
      l as unknown as DataPoint,
      graphLinkEnd(source),
      graphLinkEnd(target),
      i,
    );
    const size = setLinkValue(datum, v.schema.linkSize(datum, i)) as number;
    return {size, source, target, datum};
  });

  v.ctx.linkLookup = links.reduce((obj: Record<string, GraphNode[]>, d) => {
    // A link from a node to itself adds no neighbor.
    if (!d.source || !d.target || d.source === d.target) return obj;
    if (!obj[d.source.id]) obj[d.source.id] = [];
    obj[d.source.id].push(d.target);
    if (!obj[d.target.id]) obj[d.target.id] = [];
    obj[d.target.id].push(d.source);
    return obj;
  }, {});

  return links;
}

/**
    Zooms to a node-space extent. Node coordinates sit under the chart's
    margin-origin transform and the current zoom, so they're mapped to their
    on-screen position first — the space `_zoomToBounds` expects.
*/
export function zoomToNodeBounds(
  viz: VizInstance,
  xDomain: number[],
  yDomain: number[],
) {
  const t = zoomTransform((viz._zoomEventTarget || viz._container)!.node());
  const {x: cx = 0, y: cy = 0} = viz._chartTransform || {};
  viz._zoomToBounds!([
    [(xDomain[0] + cx) * t.k + t.x, (yDomain[0] + cy) * t.k + t.y],
    [(xDomain[1] + cx) * t.k + t.x, (yDomain[1] + cy) * t.k + t.y],
  ]);
}
