/**
    Scene nodes for Plot's shared tooltip (#779): the transparent hover surface,
    the crosshair (drawn as a Line annotation), and markers on the hovered Line
    points; and the axis hover's guides and badges (#782).
*/
import type {DataPoint} from "@d3plus/data";
import type {Scene, SceneNode} from "@d3plus/render";

import {collectComputed, makeShape} from "../features/emitHelpers.js";
import {
  collectAnnotationGroup,
  renderPlotAnnotation,
} from "../features/plotAnnotations.js";
import {PLOT_ZOOM_CONTENT_KEY, type PlotAxisFn} from "../features/plotPaint.js";
import {belowCards, CARDS_KEY} from "../features/calloutCards.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {hasSharedMarks, type ShapeNode} from "./sharedHover.js";
import type {AxisHoverState} from "./axisHover.js";
import {
  axisHoverNodes,
  badgeRect,
  hideOverlappedTicks,
} from "./axisHoverScene.js";
import {isDomainClip} from "./domainClip.js";
import {isBreakMask} from "./plotBreaks.js";
import type {FacetPanelState} from "../facet/facetConfig.js";
import {withFacetPanel} from "../facet/facetPanel.js";
import {prefixKeys} from "../facet/facetScene.js";
import {vizDiscrete} from "../viz/discrete.js";
import {lineMarkerAccessors} from "./lineMarkerAccessors.js";

type Parent = {key?: string | number; children?: SceneNode[]};
type HoverState = NonNullable<VizInstance["_sharedHoverState"]>;

/** Stamps a subtree inert chrome: no hit-testing, never dimmed by hover. */
function inert(node: SceneNode): SceneNode {
  const n = node as ShapeNode;
  n.interactive = false;
  n.interactionGroup = "axis";
  if (n.children) n.children.forEach(inert);
  return node;
}

/**
    The crosshair: a Line annotation through the snapped discrete position,
    spanning the continuous axis's current domain, styled by `crosshairConfig`
    and rendered through the same path as user `annotations`.
*/
function crosshairAnnotation(
  viz: VizInstance,
  state: HoverState,
): SceneNode | null {
  // The discrete-axis position is the snapped pixel itself — a column's
  // position, or a side-by-side bar's own center within its band.
  const snapped: PlotAxisFn = () => state.px;
  // A chart that spans the whole plot area gives the crosshair's ends in pixels.
  const area = viz._crosshairFullSpan ? viz._plotArea : undefined;
  const pixel: PlotAxisFn = v => v as number;
  const cross = (k: "x" | "y") =>
    area ? pixel : (viz[`_${k}Func`] as PlotAxisFn | undefined);
  const x = state.axis === "x" ? snapped : cross("x");
  const y = state.axis === "y" ? snapped : cross("y");
  const xDomain = viz._plotAxisDomains?.x;
  const yDomain = viz._plotAxisDomains?.y;
  if (!x || !y || !xDomain?.length || !yDomain?.length) return null;
  const span = (state.axis === "x" ? yDomain : xDomain) as unknown[];
  const ends = area
    ? state.axis === "x"
      ? [area.y, area.y + area.height]
      : [area.x, area.x + area.width]
    : [span[0], span[span.length - 1]];
  const data = ends.map(v =>
    state.axis === "x" ? {x: state.value, y: v} : {x: v, y: state.value},
  );
  const inst = renderPlotAnnotation(
    viz,
    {shape: "Line", data, id: () => "crosshair", ...viz._crosshairConfig},
    x,
    y,
    {x: xDomain, y: yDomain},
    0,
  );
  const group = collectAnnotationGroup(inst, "plot-crosshair");
  return group ? inert(group) : null;
}

/** Circles on the hovered Line points, styled by `lineMarkerConfig`. */
function hoverMarkers(viz: VizInstance, state: HoverState): SceneNode[] {
  if (viz._lineMarkers || !state.markers.length) return [];
  const at = new Map<DataPoint, {x: number; y: number}>(
    state.markers.map(m => [m.datum, m]),
  );
  const markers = makeShape("Circle")
    .renderMode("compute")
    .data(state.markers.map(m => m.datum))
    .config(lineMarkerAccessors(viz))
    .x((d: DataPoint) => at.get(d)!.x)
    .y((d: DataPoint) => at.get(d)!.y)
    .id((d: DataPoint) => `${d.id}_shared`);
  // A line colored along its values marks each point in its color.
  const color = viz._datumColor;
  if (color) {
    const fill = markers.fill() as (d: DataPoint, i: number) => string;
    markers.fill((d: DataPoint, i: number) => color(d) ?? fill(d, i));
  }
  markers.render();
  return [
    {
      type: "group",
      key: "plot-shared-markers",
      children: collectComputed(markers),
    } as SceneNode,
  ].map(inert);
}

/** Whether a node is a data mark (vs. background, grid, connectors, chrome). */
const isMark = (node: SceneNode): boolean => {
  const n = node as ShapeNode;
  const datum = n.datum as {id?: unknown} | undefined;
  return (
    !!n.shapeType &&
    !n.interactionGroup &&
    n.interactive !== false &&
    !!datum &&
    datum.id !== undefined
  );
};

/** Whether a node is a data mark, or a Plot clip group holding one. */
const holdsMark = (node: SceneNode): boolean =>
  isMark(node) ||
  ((isDomainClip(node) || isBreakMask(node)) &&
    (node as Parent).children!.some(holdsMark));

/**
    `nodes` with `guides` placed right behind the first data mark, inside
    the break masks around it (so they stay above the background and
    gridlines in there), or null when there's no mark.
*/
function behindMarks(
  nodes: SceneNode[],
  guides: SceneNode[],
): SceneNode[] | null {
  const first = nodes.findIndex(holdsMark);
  if (first < 0) return null;
  const node = nodes[first];
  const out = [...nodes];
  if (isBreakMask(node)) {
    const inner = behindMarks((node as Parent).children!, guides);
    if (inner) {
      out[first] = {...node, children: inner} as SceneNode;
      return out;
    }
  }
  out.splice(first, 0, ...guides);
  return out;
}

/**
    Places the guides (the crosshair and any axis-hover guides) behind the
    first data mark ("back") or after every mark ("front"), then the markers
    on top, below the callout cards (the layer keyed `cardsKey`). Returns a
    fresh array — `nodes` may be `_chartScene` itself, which must not
    accumulate per-paint nodes.
*/
function layer(
  nodes: SceneNode[],
  hover: {guides: SceneNode[]; markers: SceneNode[]; side: "back" | "front"},
  cardsKey: string,
): SceneNode[] {
  const {guides, markers, side} = hover;
  const back =
    guides.length && side === "back" ? behindMarks(nodes, guides) : null;
  const front = guides.length && !back ? guides : [];
  return belowCards(back ?? nodes, [...front, ...markers], cardsKey);
}

/**
    The hover nodes for one chart body's children: with `tooltipShared` on a
    chart with a discrete axis, a transparent hover surface behind the marks,
    so the SVG backend receives pointer events over empty plot space; and —
    while a hover is active — the crosshair, the hovered Line markers, and the
    axis hover's guides, inside the zoom-clipped plot content when the chart
    is zoomable, with its badges over the axes. `key` maps a node key to its
    key in this body (small-multiples panels prefix theirs).
*/
function decorateBody(
  viz: VizInstance,
  nodes: SceneNode[],
  hover: {
    state: HoverState | null | undefined;
    axis: AxisHoverState | null | undefined;
  },
  key: (k: string) => string,
): SceneNode[] {
  const area = viz._plotArea;
  if (!area) return nodes;
  const {state, axis} = hover;
  const discrete = vizDiscrete(viz) === "x" || vizDiscrete(viz) === "y";
  // The surface is only needed for shared hovers over empty space; a single
  // hover (tooltipShared off) needs the pointer on a mark anyway.
  const surface =
    discrete && viz.schema.tooltipShared && hasSharedMarks(viz)
      ? [
          {
            type: "rect",
            key: key("plot-hover-surface"),
            ...area,
            interactionGroup: "axis",
            paint: {fill: "transparent"},
          } as SceneNode,
        ]
      : [];
  let children = nodes;
  const crosshair = state && discrete ? crosshairAnnotation(viz, state) : null;
  const axisNodes = axis ? axisHoverNodes(viz, axis, nodes) : null;
  const guides = prefixKeys(
    [...(crosshair ? [crosshair] : []), ...(axisNodes ? axisNodes.guides : [])],
    key,
  );
  const markers = prefixKeys(
    state && discrete ? hoverMarkers(viz, state) : [],
    key,
  );
  if (guides.length || markers.length) {
    const side: "back" | "front" = state ? state.layer : "back";
    const added = {guides, markers, side};
    const cardsKey = key(CARDS_KEY);
    const content = children.findIndex(
      n => n.key === key(PLOT_ZOOM_CONTENT_KEY),
    );
    if (content >= 0) {
      const group = children[content] as Parent;
      children = [...children];
      children[content] = {
        ...group,
        children: layer(group.children || [], added, cardsKey),
      } as SceneNode;
    } else children = layer(children, added, cardsKey);
  }
  const badges = axisNodes ? prefixKeys(axisNodes.badges, key) : [];
  // Tick labels under a badge hide while it shows.
  children = hideOverlappedTicks(children, badges.map(badgeRect));
  return [...surface, ...children, ...badges];
}

/**
    Decorates one small-multiples panel's chart body (see `decorateBody`),
    reading that panel's state. Returns new nodes: the panel groups are the
    chart's own `_chartScene`, which must not accumulate per-paint nodes.
*/
function decoratePanel(
  viz: VizInstance,
  group: SceneNode,
  panel: FacetPanelState,
): SceneNode {
  const kids = (group as Parent).children || [];
  const index = kids.findIndex(n => n.key === `${panel.key}/cells`);
  const cells = kids[index] as Parent | undefined;
  const body = cells && cells.children && (cells.children[0] as Parent);
  if (!cells || !body || !body.children) return group;
  const state = viz._sharedHoverState;
  const axis = viz._axisHoverState;
  const children = withFacetPanel(viz, panel, () =>
    decorateBody(
      viz,
      body.children!,
      {
        state: state && state.panel === panel.key ? state : null,
        axis: axis && axis.panel === panel.key ? axis : null,
      },
      k => `${panel.key}/${k}`,
    ),
  );
  const next = [...kids];
  next[index] = {
    ...cells,
    children: [{...body, children} as SceneNode, ...cells.children!.slice(1)],
  } as SceneNode;
  return {...group, children: next} as SceneNode;
}

/**
    Adds the hover's scene nodes (see `decorateBody`) to the chart body group
    (content space, so they track zoom) — to each panel's body when the chart
    is drawn as small multiples.
*/
export function appendSharedHoverNodes(viz: VizInstance, scene: Scene): void {
  const discrete = vizDiscrete(viz);
  if (discrete !== "x" && discrete !== "y" && !viz._axisHoverState) return;
  const cells = (scene.root.children as Parent[]).find(
    n => n.key === "viz-chart-cells",
  );
  const zoom = cells && cells.children && (cells.children[0] as Parent);
  const body = zoom && zoom.children && (zoom.children[0] as Parent);
  if (!body || !body.children) return;
  const panels = viz._facetPanels;
  if (panels) {
    body.children = body.children.map(group => {
      const panel = panels.find(p => p.key === group.key);
      return panel ? decoratePanel(viz, group, panel) : group;
    });
  } else
    body.children = decorateBody(
      viz,
      body.children,
      {state: viz._sharedHoverState, axis: viz._axisHoverState},
      k => k,
    );
}
