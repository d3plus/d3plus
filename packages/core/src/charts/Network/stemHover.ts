/**
    The stretches routed links share (a node's stem, the jog its fan-out
    runs along), as things to point at: each is a hit path of its own,
    over the links' own, whose datum stands for every link on it. Hovering
    or clicking it lights all of them, and its tooltip lists them the way
    a node's tooltip lists its links. A stretch only one link runs along
    still belongs to that link alone.
*/

import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import {zoomToNodeBounds} from "./graph.js";
import type {GraphLink} from "./graph.js";
import {bindSvgBackgroundClick, clearLinkFocus} from "../features/linkFocus.js";
import type {FocusBox} from "../features/linkFocus.js";
import {
  LINK_HIT_WIDTH,
  linkArrows,
  linkCellText,
  linkEndLabel,
  linkMeta,
  linkNodeOf,
} from "../features/linkInteraction.js";
import type {LinkDatum} from "../features/linkInteraction.js";
import type {Point} from "../features/polyline.js";
import type {VizInstance} from "../viz/vizTypes.js";

/** Stretches several routes share, and the routes (by index) on each. */
export interface SharedStretch {
  edges: number[];
  /** The straight pieces (and corner chords) the routes share. */
  pieces: [Point, Point][];
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
    The stretches more than one of `routes` runs along: overlapping runs
    square to an axis, and the matching pieces of corners rounded alike,
    grouped by the routes on them.
    @param routes Each route's points.
*/
export function sharedStretches(routes: readonly Point[][]): SharedStretch[] {
  const lines = new Map<
    string,
    {axis: number; at: number; spans: {edge: number; lo: number; hi: number}[]}
  >();
  const chords = new Map<string, {piece: [Point, Point]; edges: Set<number>}>();
  routes.forEach((points, edge) => {
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1];
      const b = points[k];
      const dx = Math.abs(b[0] - a[0]);
      const dy = Math.abs(b[1] - a[1]);
      if (dx < 1e-6 && dy < 1e-6) continue;
      if (dx < 1e-6 || dy < 1e-6) {
        // `axis` is the coordinate the run keeps.
        const axis = dx < 1e-6 ? 0 : 1;
        const key = `${axis}\u0000${round(a[axis])}`;
        if (!lines.has(key)) lines.set(key, {axis, at: a[axis], spans: []});
        const [lo, hi] = [a[1 - axis], b[1 - axis]].sort((p, q) => p - q);
        lines.get(key)!.spans.push({edge, lo, hi});
        continue;
      }
      const ends = [a, b].map(p => `${round(p[0])},${round(p[1])}`).sort();
      const key = ends.join("\u0000");
      if (!chords.has(key)) chords.set(key, {piece: [a, b], edges: new Set()});
      chords.get(key)!.edges.add(edge);
    }
  });
  const groups = new Map<string, SharedStretch>();
  const add = (edges: number[], piece: [Point, Point]) => {
    const key = edges.join(",");
    if (!groups.has(key)) groups.set(key, {edges, pieces: []});
    groups.get(key)!.pieces.push(piece);
  };
  for (const {axis, at, spans} of lines.values()) {
    const stops = [...new Set(spans.flatMap(s => [s.lo, s.hi]))].sort(
      (p, q) => p - q,
    );
    const point = (v: number): Point => (axis ? [v, at] : [at, v]);
    let open: {edges: number[]; from: number; to: number} | null = null;
    const close = () => {
      if (open) add(open.edges, [point(open.from), point(open.to)]);
      open = null;
    };
    for (let k = 1; k < stops.length; k++) {
      const [from, to] = [stops[k - 1], stops[k]];
      const edges = [
        ...new Set(
          spans.filter(s => s.lo <= from && s.hi >= to).map(s => s.edge),
        ),
      ].sort((p, q) => p - q);
      const current = open as {edges: number[]; to: number} | null;
      if (
        current &&
        current.to === from &&
        current.edges.join(",") === edges.join(",")
      ) {
        current.to = to;
        continue;
      }
      close();
      if (edges.length > 1) open = {edges, from, to};
    }
    close();
  }
  for (const {piece, edges} of chords.values())
    if (edges.size > 1)
      add(
        [...edges].sort((p, q) => p - q),
        piece,
      );
  return [...groups.values()];
}

/** A box as its center and half its width and height. */
export interface HalfBox {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/**
    `pieces` less what lies inside `boxes` (the nodes a stretch leaves or
    reaches), so pointing at a node over the stretch's start still points
    at the node. A rounded corner's chord is kept or dropped whole.
*/
export function trimPieces(
  pieces: readonly [Point, Point][],
  boxes: readonly HalfBox[],
): [Point, Point][] {
  const inside = (p: Point) =>
    boxes.some(b => Math.abs(p[0] - b.x) < b.dx && Math.abs(p[1] - b.y) < b.dy);
  return pieces.flatMap(([a, b]): [Point, Point][] => {
    if (a[0] !== b[0] && a[1] !== b[1])
      return inside(a) || inside(b) ? [] : [[a, b]];
    const along = a[0] === b[0] ? 1 : 0;
    const across = 1 - along;
    const at = a[across];
    const point = (v: number): Point => (along ? [at, v] : [v, at]);
    let spans: [number, number][] = [
      [Math.min(a[along], b[along]), Math.max(a[along], b[along])],
    ];
    for (const box of boxes) {
      const c = along ? box.y : box.x;
      const half = along ? box.dy : box.dx;
      if (Math.abs(at - (along ? box.x : box.y)) >= (along ? box.dx : box.dy))
        continue;
      spans = spans.flatMap(([lo, hi]): [number, number][] =>
        [
          [lo, Math.min(hi, c - half)] as [number, number],
          [Math.max(lo, c + half), hi] as [number, number],
        ].filter(([l, h]) => h - l > 1e-6),
      );
    }
    return spans.map(([lo, hi]): [Point, Point] => [point(lo), point(hi)]);
  });
}

const stems = new WeakMap<object, LinkDatum[]>();

/** The datum a shared stretch is drawn with, standing for `links`. */
export function makeStemDatum(links: readonly LinkDatum[]): DataPoint {
  const datum: DataPoint = {};
  stems.set(datum, [...links]);
  return datum;
}

/** The links a shared stretch's datum stands for, if `d` is one. */
export function stemLinks(d: unknown): LinkDatum[] | undefined {
  return d && typeof d === "object" ? stems.get(d) : undefined;
}

type Predicate = (d: DataPoint, i: number) => boolean;
type NodeKey = (d: DataPoint, i: number) => string;

/**
    What hovering a shared stretch highlights: each link on it and the
    nodes at their ends. Rows that aren't recorded nodes (legend entries)
    match by `nodeKey`.
*/
export function stemHighlight(
  viz: VizInstance,
  d: DataPoint,
  nodeKey?: NodeKey,
): Predicate {
  const metas = (stemLinks(d) ?? []).flatMap(l => linkMeta(l) ?? []);
  const indices = new Set(metas.map(m => m.index));
  const ids = new Set(metas.flatMap(m => [m.source.id, m.target.id]));
  return (h, hi) => {
    const m = linkMeta(h);
    if (m) return indices.has(m.index);
    const id = linkNodeOf(viz, h)?.id ?? nodeKey?.(h, hi);
    return id !== undefined && ids.has(`${id}`);
  };
}

/**
    A shared stretch's tooltip: titled by the node its links all leave
    ("→ Target" for each) or all reach ("← Source"), else "Connections"
    with "Source → Target" for each, strongest first, each with its value
    when the links differ in value.
*/
export function stemTooltip(
  viz: VizInstance,
  d: DataPoint,
): {title: string; rows: [string, string][]} {
  const metas = (stemLinks(d) ?? [])
    .flatMap(l => linkMeta(l) ?? [])
    .sort(
      (a, b) =>
        (b.value ?? -Infinity) - (a.value ?? -Infinity) || a.index - b.index,
    );
  const [forward, back] = linkArrows(viz);
  const same = (end: "source" | "target") =>
    metas.length > 0 && metas.every(m => m[end].id === metas[0][end].id);
  const from = same("source");
  const to = !from && same("target");
  const value = (m: (typeof metas)[number]) =>
    m.graph?.sized && m.value !== undefined ? linkCellText(viz, m.value)! : "";
  const label = (m: (typeof metas)[number], end: "source" | "target") =>
    linkEndLabel(viz, m[end]);
  return {
    title: from
      ? label(metas[0], "source")
      : to
        ? label(metas[0], "target")
        : (viz.schema.translate("Connections") as string),
    rows: metas.map(m => [
      from
        ? `${forward} ${label(m, "target")}`
        : to
          ? `${back} ${label(m, "source")}`
          : `${label(m, "source")} ${forward} ${label(m, "target")}`,
      value(m),
    ]),
  };
}

/** A tooltip config that titles and lists a shared stretch (see `stemTooltip`), else `base`'s. */
export function stemTooltipConfig<
  T extends {
    title: (d: DataPoint, i: number) => string;
    tbody: (d: DataPoint, i: number) => [string, string][];
  },
>(base: T, viz: VizInstance): T {
  return {
    ...base,
    title: (d: DataPoint, i: number) =>
      stemLinks(d) ? stemTooltip(viz, d).title : base.title(d, i),
    tbody: (d: DataPoint, i: number) =>
      stemLinks(d) ? stemTooltip(viz, d).rows : base.tbody(d, i),
  };
}

/** The id a focused shared stretch sets on `viz._focus`. */
export function stemFocusId(d: DataPoint): string {
  const indices = (stemLinks(d) ?? []).map(l => linkMeta(l)?.index);
  return `stem:${indices.join(",")}`;
}

/**
    Focuses a clicked shared stretch as a click on a link does (see
    `focusLink`), for all its links: they and their ends stay bright, the
    rest dims, and the chart zooms to `box`. Clicking it again clears it.
*/
export function focusStem(
  viz: VizInstance,
  d: DataPoint,
  {nodeKey, box}: {nodeKey?: NodeKey; box?: FocusBox | null} = {},
): void {
  viz._tooltipClass?.data([]).render();
  const id = stemFocusId(d);
  if (viz._focus === id) {
    clearLinkFocus(viz);
    return;
  }
  viz.hover?.(false);
  viz.active?.(stemHighlight(viz, d, nodeKey));
  viz._focus = id;
  bindSvgBackgroundClick(viz);
  if (box && viz._zoomToBounds)
    zoomToNodeBounds(viz, [box[0][0], box[1][0]], [box[0][1], box[1][1]]);
}

/** A stretch routed links share, and those links (see `sharedStretches`). */
export interface NetworkStem {
  datum: DataPoint;
  pieces: [Point, Point][];
  links: GraphLink[];
}

/** The hit paths over a Network's shared stretches (`viz.ctx.networkStems`), as wide as its widest link on each. */
export function networkStemHits(viz: VizInstance): SceneNode[] {
  const stems = viz.ctx.networkStems as NetworkStem[] | undefined;
  return stemHitPaths(
    (stems ?? []).map(stem => ({
      ...stem,
      strokeWidth: Math.max(...stem.links.map(l => l.size || 1)),
    })),
  );
}

/** A shared stretch to draw: its datum, its pieces, and its links' widest stroke. */
export interface StemHit {
  datum: DataPoint;
  pieces: [Point, Point][];
  strokeWidth: number;
}

/**
    The transparent hit paths over the shared stretches, as wide as their
    links' (see `linkHitPath`). They stay over the links' hit paths while
    some of those are raised (see `trimPieces` for keeping clear of the
    nodes), the pointer over one acts on it even within `hoverDistance` of
    a node, and keyboard navigation skips them.
*/
export function stemHitPaths(hits: readonly StemHit[]): SceneNode[] {
  return hits.map(
    hit =>
      ({
        type: "path",
        key: `network-stem-${stemFocusId(hit.datum).slice(5)}::hit`,
        d: hit.pieces
          .map(
            ([a, b]) =>
              `M${round(a[0])},${round(a[1])}L${round(b[0])},${round(b[1])}`,
          )
          .join(""),
        datum: hit.datum,
        index: 0,
        // Kept as picked, where nearest-point hover would hand the pointer
        // to the node the stretch leaves (see `nearestPick`).
        interactionGroup: "stem",
        aboveRaised: true,
        paint: {
          fill: "none",
          stroke: "transparent",
          strokeWidth: Math.max(LINK_HIT_WIDTH, hit.strokeWidth + 4),
        },
      }) as SceneNode,
  );
}
