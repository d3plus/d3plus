/**
    Small multiples: draws a chart as a grid of panels, one per distinct
    `facet` value, sharing one set of chart chrome.

    Each panel's rows go through the chart's own data prep (rollup, legend
    hide/solo, threshold) separately. The chart then draws once with no body,
    to lay out its chrome (title, legend, colorScale, timeline, …) against
    every panel's rows; the area left over is split into a grid; then the
    chart's own body draw runs once per panel, against that panel's rows and
    with the panel's chart area as its margins.
    Each panel's nodes are wrapped in a group of their own (keys prefixed so
    panels never collide) and the groups become the chart's scene. Because
    every panel is drawn by the same chart instance, colors, hover, legend
    hide/solo, and tooltips work across panels exactly as within one chart.

    @module
*/
import type {DataPoint} from "@d3plus/data";
import type {ClipShape, SceneNode, Transform} from "@d3plus/render";

import {drawWithAlongLegend} from "../Plot/alongLegend.js";
import {warnConfigOnce} from "../../utils/configWarnings.js";
import {chartUtc} from "../Plot/plotRangeBreaks.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  FACET_ASPECT,
  facetActive,
  facetOuterAxes,
  facetScalesShared,
  resolveFacetConfig,
} from "./facetConfig.js";
import type {
  FacetCell,
  FacetConfig,
  FacetHooks,
  FacetPanelContext,
  FacetPanelState,
  ResolvedFacetConfig,
} from "./facetConfig.js";
import {facetFilteredData, facetGroups, facetTimeFilter} from "./facetData.js";
import type {FacetGroup} from "./facetData.js";
import {facetGrid, sameSize} from "./facetGrid.js";
import {
  layoutDimensions,
  layoutTitleTexts,
  layoutTitleTooltips,
  missingFacetMessage,
  placeFacets,
} from "./facetLayout.js";
import type {FacetLayoutCell} from "./facetLayouts.js";
import type {FacetArea, FacetGridOptions} from "./facetGrid.js";
import {
  addSides,
  alignInsets,
  edgeGrowth,
  edgeReserve,
  expandArea,
  settleExpansion,
  LABEL_COMBOS,
  labelExpansions,
  labelGutter,
  labelKey,
  labelOverhang,
  NO_EDGE,
  NO_SIDES,
  panelBase,
  panelEdgeRoom,
  plotOffsets,
  sidesApart,
} from "./facetGutter.js";
import type {EdgeRoom, FacetLabels, FacetSides} from "./facetGutter.js";
import {clearPanelSlots} from "./facetPanel.js";
import {fillFacetContext} from "./facetContext.js";
import {
  facetBodyNode,
  facetPanelNode,
  facetTitleNodes,
  prefixKeys,
} from "./facetScene.js";
import {
  facetTitleBand,
  facetTitleStyle,
  facetTitleTexts,
  panelTitle,
} from "./facetTitles.js";
import {chartWidth} from "../viz/letterbox.js";
import {drawWithLinkBackdrop} from "../viz/linkBackdrop.js";

/** A facet group with its drawable rows. */
interface Panel extends FacetGroup {
  data: DataPoint[];
}

/** What one panel draw leaves behind. */
interface PanelDraw {
  scene: SceneNode[];
  /** The data shapes an automatic `zoomMax` measures (see `VizInstance._zoomShapes`). */
  zoomShapes: SceneNode[];
  chartTransform?: Transform;
  chartClip?: ClipShape;
  /** The panel's plot area, for a chart that has one (see `facetContext.ts`). */
  plotArea?: VizInstance["_plotArea"];
  state: Record<string, unknown>;
}

/** Everything a facet draw needs, resolved once. */
interface FacetPlan {
  config: ResolvedFacetConfig;
  hooks: FacetHooks;
  panels: Panel[];
  area: FacetArea;
  shared: boolean;
  scales: unknown;
  /** `_padding` as the chrome left it; each panel draw starts from it. */
  padding: VizInstance["_padding"];
  /** Each panel's cell on a map-shaped grid (see `FacetConfig.layout`). */
  places?: FacetLayoutCell[];
}

/** Margins that make `area` the chart area of a `viz`-sized surface. */
export function facetAreaMargin(
  viz: Pick<VizInstance, "schema">,
  area: FacetArea,
): VizInstance["_margin"] {
  return {
    top: area.y,
    left: area.x,
    right: chartWidth(viz) - area.x - area.width,
    bottom: viz.schema.height - area.y - area.height,
  };
}

/**
    Which axes a panel labels: every axis labeled on every panel, and each
    outer one (`true` for both) only along the grid's left/bottom edges.
*/
export function panelLabels(
  cell: FacetCell,
  outer: boolean | FacetLabels,
): FacetLabels {
  const {x, y} = typeof outer === "boolean" ? {x: outer, y: outer} : outer;
  return {x: x ? cell.edges.bottom : true, y: y ? cell.edges.left : true};
}

/** The labels every panel draws: the axes labeled on every panel, and none of the outer ones. */
function baselineLabels(outer: FacetLabels): FacetLabels {
  return {x: !outer.x, y: !outer.y};
}

/** Draws the chart's body for one panel's rows in `area`. */
function drawPanel(
  viz: VizInstance,
  plan: FacetPlan,
  data: DataPoint[],
  area: FacetArea,
  ctx: FacetPanelContext,
): PanelDraw {
  viz._filteredData = data;
  viz._margin = facetAreaMargin(viz, area);
  viz._padding = {...plan.padding};
  viz._chartScene = [];
  viz._chartTransform = undefined;
  viz._chartClip = undefined;
  viz._zoomShapes = undefined;
  viz._plotArea = undefined;
  if (!data.length || area.width <= 0 || area.height <= 0)
    return {scene: [], zoomShapes: [], state: {}};
  const undo = plan.hooks.panel ? plan.hooks.panel(viz, ctx) : undefined;
  viz._facetStep = "panel";
  let nodes: SceneNode[], scene: SceneNode[];
  try {
    viz._draw();
    nodes = viz._chartScene || [];
    scene = plan.hooks.scene ? plan.hooks.scene(viz, nodes) : nodes;
  } finally {
    viz._facetStep = undefined;
    if (undo) undo();
  }
  return {
    scene,
    zoomShapes: viz._zoomShapes || nodes,
    chartTransform: viz._chartTransform,
    chartClip: viz._chartClip,
    plotArea: viz._plotArea,
    state: plan.hooks.capture ? plan.hooks.capture(viz) : {},
  };
}

/** Each panel's labeled axes and edge room. */
type PanelContexts = Pick<FacetPanelContext, "labels" | "edgeRoom">[];

/** The most times the grid's labels are measured while its panels' base area settles. */
const LAYOUT_PASSES = 3;

/** The most times a panel draws while the panels' plot areas line up. */
const ALIGN_PASSES = 6;

/** The grid, and where each panel draws within it. */
interface GridLayout {
  cells: FacetCell[];
  columns: number;
  titleHeight: number;
  /** Which axes label only the grid's outer edges (see `facetOuterAxes`). */
  outer: FacetLabels;
  gutter: FacetSides;
  /** Each label combination's room beyond a bare panel's (see `labelExpansions`). */
  expansions: Record<string, FacetSides>;
  /** The room the grid keeps on its top edge and in its last column (see `edgeReserve`). */
  edge: EdgeRoom;
  /** Each label combination's edge room (see `FacetHooks.edgeRoom`). */
  edges: Record<string, EdgeRoom>;
}

/**
    Measures how much room each combination of axis labels takes, by drawing
    a probe panel with each (see `facet/facetGutter.ts`). A labeled panel
    draws in its base area grown by that room, where its axes can take more
    than in the base area (a narrow panel's axis drops its title to fit), so
    each combination is measured again in the area it grows to, until its
    room settles (see `settleExpansion`). The probes leave out the edge
    room (see `FacetHooks.edgeRoom`); when the chart has some, each
    combination is drawn again with it, for how much further in its plot
    then sits (`edges`).
*/
function measureLabels(
  viz: VizInstance,
  plan: FacetPlan,
  cell: FacetCell,
  area: FacetArea,
  outer: FacetLabels,
): {expansions: Record<string, FacetSides>; edges: Record<string, EdgeRoom>} {
  const data = plan.panels.find(p => p.data.length)?.data;
  const insets = plan.hooks.insets;
  if (!data || !insets) return {expansions: {}, edges: {}};
  const probe = (
    labels: FacetLabels,
    grown: FacetSides,
    edgeRoom = {top: !outer.x, right: !outer.y},
  ): FacetSides => {
    drawPanel(viz, plan, data, expandArea(area, grown), {
      cell,
      shared: plan.shared,
      labels,
      edgeRoom,
      scales: plan.scales,
    });
    return insets(viz);
  };
  const measured: Record<string, FacetSides> = {};
  // An axis labeled on every panel is labeled in every probe.
  const combos = LABEL_COMBOS.filter(l => (outer.x || l.x) && (outer.y || l.y));
  for (const labels of combos)
    measured[labelKey(labels)] = probe(labels, NO_SIDES);
  const held = plan.hooks.edgeRoom?.(viz) ?? NO_EDGE;
  const top = outer.x && held.top > 0,
    right = outer.y && held.right > 0;
  const edges: Record<string, EdgeRoom> = {};
  if (top || right)
    for (const labels of combos) {
      const key = labelKey(labels);
      const drawn = probe(labels, NO_SIDES, {top: true, right: true});
      edges[key] = {
        top: top ? Math.max(0, drawn.top - measured[key].top) : 0,
        right: right ? Math.max(0, drawn.right - measured[key].right) : 0,
      };
    }
  const baseline = baselineLabels(outer);
  const bare = measured[labelKey(baseline)] ?? NO_SIDES;
  const expansions = labelExpansions(measured, baseline);
  for (const labels of combos) {
    const key = labelKey(labels);
    expansions[key] = settleExpansion(expansions[key], bare, grown =>
      probe(labels, grown),
    );
  }
  return {expansions, edges};
}

/** Where each panel draws: its cell, base area, chart area, labeled axes and edge room. */
interface PanelPlaces {
  cells: FacetCell[];
  bases: FacetArea[];
  areas: FacetArea[];
  ctxs: PanelContexts;
}

/**
    Draws every panel in its chart area and, when their plot areas come out
    apart, lines them up: each panel whose plot sits less far in from its
    base area than the furthest (see `alignInsets`) draws again in a chart
    area shrunk by the difference, until every plot lines up or the panels
    have drawn `ALIGN_PASSES` times. A panel's labels can take a different
    amount of room than the probes measured (one panel's category labels
    wrap or rotate where another's lie flat, or a narrower plot thins its
    ticks so the last label no longer overhangs its end). Panels line up
    whenever they share scales or an axis labels only the grid's outer
    edges; panels fitting their own scales, each labeling its own axes,
    keep their own plot areas. Returns each panel's draw and the chart
    area it drew in.
*/
function drawAligned(
  viz: VizInstance,
  plan: FacetPlan,
  places: PanelPlaces,
  outer: FacetLabels,
): {draws: PanelDraw[]; areas: FacetArea[]} {
  const {cells, bases, ctxs} = places;
  const insets = plan.hooks.insets;
  const align = !!insets && (plan.shared || outer.x || outer.y);
  const areas = [...places.areas];
  const draws: PanelDraw[] = [];
  const offsets: (FacetSides | undefined)[] = [];
  let pending = plan.panels.map(() => true);
  for (let pass = 0; pass < ALIGN_PASSES; pass++) {
    plan.panels.forEach((panel, i) => {
      if (!pending[i]) return;
      draws[i] = drawPanel(viz, plan, panel.data, areas[i], {
        cell: cells[i],
        key: `facet-${panel.key}`,
        shared: plan.shared,
        ...ctxs[i],
        scales: plan.scales,
      });
      // A panel that drew nothing has no plot to line up.
      offsets[i] =
        align && draws[i].scene.length
          ? plotOffsets(areas[i], bases[i], insets!(viz))
          : undefined;
    });
    if (!align || pass === ALIGN_PASSES - 1) break;
    const drawn = offsets.filter((d): d is FacetSides => !!d);
    const aligned = alignInsets(drawn);
    let k = 0;
    const shifts = offsets.map(d => (d ? aligned[k++] : NO_SIDES));
    pending = shifts.map(s => sidesApart(s, NO_SIDES) >= 0.5);
    if (!pending.some(Boolean)) break;
    shifts.forEach((s, i) => {
      if (pending[i]) areas[i] = expandArea(areas[i], s);
    });
  }
  return {draws, areas};
}

/**
    Lays the grid out: sized for the panel titles and, with outer axis
    labels, for the room the labeled panels need. Shares the chart's scales
    (see `FacetHooks.share`) along the way, at the panels' size.
*/
function layoutGrid(
  viz: VizInstance,
  plan: FacetPlan,
  texts: string[],
  style: Record<string, unknown>,
): GridLayout {
  const {config, hooks, panels, area} = plan;
  const opts: FacetGridOptions = {
    columns: config.columns,
    rows: config.rows,
    padding: config.padding,
    titleHeight: 0,
    aspect:
      (typeof hooks.aspect === "function" ? hooks.aspect(viz) : hooks.aspect) ??
      FACET_ASPECT,
  };
  if (plan.places && config.layout) {
    opts.places = plan.places;
    opts.grid = layoutDimensions(config.layout);
  }
  const titleHeight = facetTitleBand(
    viz,
    texts,
    facetGrid(panels.length, area, opts),
    style,
  );
  opts.titleHeight = titleHeight;
  let first = facetGrid(panels.length, area, opts)[0];
  let probeArea = panelBase(first, titleHeight, NO_SIDES, 1);
  if (plan.shared && hooks.share) {
    // Scales are shared at the panels' size, which is what pixel-sized
    // domain padding (a bubble's radius) is measured in.
    viz._margin = facetAreaMargin(viz, probeArea);
    plan.scales = hooks.share(
      viz,
      panels.map(p => p.data),
    );
  }
  const outer = facetOuterAxes(viz, config, hooks, plan.shared);
  let expansions: Record<string, FacetSides> = {},
    edges: Record<string, EdgeRoom> = {},
    gutter = NO_SIDES,
    edge = NO_EDGE,
    cells: FacetCell[] = [],
    columns = 1;
  // The gutter shrinks every panel's base area, and a narrower plot can
  // thin its axis's ticks so that labels overhang its ends differently, so
  // the labels are measured again in the base area the gutter leaves until
  // that area settles.
  for (let pass = 0; pass < LAYOUT_PASSES; pass++) {
    if (outer.x || outer.y)
      ({expansions, edges} = measureLabels(viz, plan, first, probeArea, outer));
    gutter = labelGutter(expansions);
    edge = edgeReserve(expansions, edges, gutter);
    opts.gutter = {
      left: gutter.left,
      right: gutter.right + edge.right,
      bottom: gutter.bottom,
      top: edge.top,
    };
    opts.columnPadding = config.padding + labelOverhang(expansions);
    opts.titleHeight = titleHeight + gutter.top;
    cells = facetGrid(panels.length, area, opts);
    columns =
      opts.grid?.columns ?? Math.max(1, ...cells.map(c => c.column + 1));
    if (!cells.length || !(outer.x || outer.y)) break;
    const base = panelBase(cells[0], titleHeight, gutter, columns);
    if (sameSize(base, probeArea)) break;
    first = cells[0];
    probeArea = base;
  }
  return {
    cells,
    columns,
    titleHeight,
    outer,
    gutter,
    expansions,
    edge,
    edges,
  };
}

/** Draws every panel and composes them into the chart's scene; returns the per-panel state and every panel's data shapes. */
function drawPanels(
  viz: VizInstance,
  plan: FacetPlan,
): {states: FacetPanelState[]; zoomShapes: SceneNode[]} {
  const style = facetTitleStyle(viz, plan.config);
  const texts = plan.places
    ? layoutTitleTexts(plan.config, plan.panels, plan.places)
    : facetTitleTexts(plan.config, plan.panels, chartUtc(viz));
  const tooltips = plan.places ? layoutTitleTooltips(texts, plan.places) : [];
  const layout = layoutGrid(viz, plan, texts, style);
  const {cells, expansions, columns, outer, edge, edges} = layout;
  const bases = cells.map(cell =>
    panelBase(cell, layout.titleHeight, layout.gutter, columns, edge),
  );
  const titles = facetTitleNodes(
    cells
      .map((cell, i) => panelTitle(texts[i], cell, bases[i], tooltips[i]))
      .filter(t => t.text),
    style,
    viz.schema.locale,
  );
  const ctxs: PanelContexts = cells.map(cell => ({
    labels: panelLabels(cell, outer),
    edgeRoom: panelEdgeRoom(cell, columns, outer),
  }));
  const areas = cells.map((cell, i) => {
    const key = labelKey(ctxs[i].labels);
    const grow = addSides(
      expansions[key] ?? NO_SIDES,
      edgeGrowth(cell, columns, outer, edges[key] ?? NO_EDGE),
    );
    return expandArea(bases[i], grow);
  });
  const aligned = drawAligned(viz, plan, {cells, bases, areas, ctxs}, outer);
  let t = 0;
  const states: FacetPanelState[] = [];
  const scene: SceneNode[] = [];
  const zoomShapes: SceneNode[] = [];
  plan.panels.forEach((panel, i) => {
    const cell = cells[i];
    const area = aligned.areas[i];
    const key = `facet-${panel.key}`;
    const drawn = aligned.draws[i];
    const title = texts[i] ? titles[t++] : undefined;
    const body = drawn.scene.length
      ? facetBodyNode(
          key,
          prefixKeys(drawn.scene, key),
          drawn.chartTransform,
          drawn.chartClip,
        )
      : undefined;
    scene.push(
      facetPanelNode(
        key,
        title ? {...title, key: `${key}/title`} : undefined,
        body,
        texts[i],
      ),
    );
    zoomShapes.push(...drawn.zoomShapes);
    states.push({
      key,
      value: panel.value,
      cell,
      area,
      chartTransform: drawn.chartTransform,
      scene: drawn.scene,
      plotArea: drawn.plotArea,
      state: drawn.state,
      ...(plan.places?.[i]?.name ? {name: plan.places[i].name} : {}),
    });
  });
  fillFacetContext(viz, scene, states, plan.shared);
  viz._chartScene = scene;
  return {states, zoomShapes};
}

/**
    Draws `viz` as small multiples. Returns false (drawing nothing) when
    there's nothing to split: no facet values, or no rows passing the
    chart's filters.
*/
export function drawFacets(viz: VizInstance): boolean {
  const config = resolveFacetConfig(
    viz.schema.facetConfig as FacetConfig | undefined,
  );
  let groups = facetGroups(viz, config.sort);
  const placed = config.layout && placeFacets(groups, config.layout);
  if (placed) {
    if (placed.missing.length)
      warnConfigOnce(
        viz,
        "facetLayoutMissing",
        `facetConfig.layout has no cell for ${missingFacetMessage(placed.missing.map(g => g.value))}; those panels are left out.`,
      );
    groups = placed.placed.map(p => p.group);
  } else if ((viz.schema.facetConfig as FacetConfig | undefined)?.layout)
    warnConfigOnce(
      viz,
      "facetLayoutUnknown",
      `facetConfig.layout is not a known layout ("us-states", "eu-countries", "world-regions") or a {value: [row, column]} map; panels fill rows instead.`,
    );
  if (!groups.length || !(viz._filteredData || []).length) return false;
  const timeFilter = facetTimeFilter(viz);
  const panels: Panel[] = groups.map(g => ({
    ...g,
    data: facetFilteredData(viz, g.rows, timeFilter),
  }));
  // The chart's rows are every panel's rows: the chrome (a colorScale's
  // domain, the title and total) reads the values the panels draw, not
  // values rolled up across panels.
  const all = panels.flatMap(p => p.data);
  if (!all.length) return false;
  viz._filteredData = all;
  viz._insetPending = null;
  viz._insetPlacement = null;

  // Chrome that reads what the panels draw (a stacked legend's order) sees
  // every panel's rows before it lays out.
  const hooks = viz._facetHooks ? viz._facetHooks() : {};
  if (hooks.chrome) {
    hooks.chrome(
      viz,
      panels.map(p => p.data),
    );
    viz._filteredData = all;
  }
  viz._facetStep = "chrome";
  try {
    viz._draw();
  } finally {
    viz._facetStep = undefined;
  }
  const margin = {...viz._margin};
  const padding = {...viz._padding};
  const area: FacetArea = {
    x: margin.left,
    y: margin.top,
    width: chartWidth(viz) - margin.left - margin.right,
    height: viz.schema.height - margin.top - margin.bottom,
  };

  const shared = facetScalesShared(config, hooks);
  const plan: FacetPlan = {
    config,
    hooks,
    panels,
    area,
    shared,
    scales: undefined,
    padding,
    places: placed ? placed.placed.map(p => p.cell) : undefined,
  };
  let drawn = drawPanels(viz, plan);
  if (hooks.redraw?.(viz)) drawn = drawPanels(viz, plan);
  const {states, zoomShapes} = drawn;

  viz._filteredData = all;
  viz._margin = margin;
  viz._padding = padding;
  viz._chartTransform = undefined;
  viz._chartClip = undefined;
  viz._bodyRect = {...area};
  viz._zoomShapes = zoomShapes;
  viz._facetPanels = states;
  // A drill-down redraws every panel in place: there's no single body for
  // the clicked mark to morph out of or back into.
  viz._pendingEnterOrigin = undefined;
  viz._pendingExitReunion = undefined;
  clearPanelSlots(viz, states);
  return true;
}

/**
    Draws the chart for this render: as small multiples when `facet` is set,
    otherwise as one chart (with chrome placed inside it when it fits, and
    its unfiltered marks behind while its link group filters it).
*/
export function drawChart(viz: VizInstance): void {
  drawWithAlongLegend(viz, () => {
    viz._facetPanels = undefined;
    if (facetActive(viz) && drawFacets(viz)) return;
    drawWithLinkBackdrop(viz);
  });
}
