/**
    Network — node-link diagram with optional d3-force layout.

    Implementation files in this folder:
      - `applyLayout.ts` — resolves nodes+links, runs force sim, normalizes
        link stroke sizes.
      - `emit.ts` — link Paths + per-shape-type node groups.
*/
import {mean} from "d3-array";

import type {DataPoint} from "@d3plus/data";

import accessor from "../../utils/accessor.js";
import {fieldAccessor} from "../../utils/fieldAccessor.js";
import constant from "../../utils/constant.js";
import {chartBounds} from "../features/chartGeometry.js";
import type {ChartDefinition} from "../definition/ChartDefinition.js";
import {ensureZoomDom} from "../features/ensureZoomDom.js";
import {isPointShape} from "../viz/nearestHover.js";
import {makeChart} from "../definition/makeChart.js";
import type {VizInstance} from "../viz/vizTypes.js";

import {applyNetworkLayout, networkSizeLegendScale} from "./applyLayout.js";
import {networkEmit} from "./emit.js";
import {sceneInsetRegion} from "../pipeline/insetPlacement.js";
import {graphNodeId, zoomToNodeBounds} from "./graph.js";
import {installGraphFluent} from "./graphFluent.js";
import type {GraphFluent} from "./graphFluent.js";
import {effectiveDuration} from "../viz/reducedMotion.js";
import {themed} from "../../utils/theme.js";
import {
  focusLink,
  installFocusBackgroundClick,
  linkEndsBox,
} from "../features/linkFocus.js";
import {
  isLinkDatum,
  legendHighlight,
  linkHighlight,
  linkMeta,
  linkTooltipConfig,
} from "../features/linkInteraction.js";
import {nodeStatsFields} from "../features/nodeStats.js";
import {
  linkBundleFields,
  linkSizeMaxField,
  linkStyleFields,
} from "../features/linkFields.js";
import {polylineBox} from "../features/polyline.js";
import {isSelfLoopMark, unionBox} from "../features/selfLoops.js";
import type {FocusBox} from "../features/linkFocus.js";
import {
  focusStem,
  stemHighlight,
  stemLinks,
  stemTooltipConfig,
} from "./stemHover.js";
import type {LinkDatum} from "../features/linkInteraction.js";
import type {GraphLink} from "./graph.js";
import {loaderFormatFields} from "../viz/loaderFormat.js";
import {clusterFields, installClusters} from "./clusters.js";
import {hullClick, hullHover} from "./clusterHulls.js";
import {
  closeOnZoom,
  collapsedHover,
  collapsedTooltipConfig,
  legendCollapsed,
  openCluster,
} from "./clusterCollapseEvents.js";
import {runChartDraw} from "../pipeline/runChartDraw.js";
import {bindNodeDrag, unbindNodeDrag} from "../features/nodeDrag.js";
import {FORCE_LIVE_DEFAULT, networkLive, stopLive} from "./liveForce.js";
import {
  deferPinnedClicks,
  networkNodeDrag,
  nudgeNetworkNode,
  unpinNetworkNode,
} from "./networkDrag.js";
import {installNodeKeys} from "../features/nodeKeys.js";

/** The node keys' instructions, read after keyboard navigation's own. */
const NETWORK_KEY_INSTRUCTIONS =
  "Hold Shift and use the arrow keys to move the focused node, and Shift+Backspace to unpin it.";

const getNodeId = graphNodeId;

type NodeRecord = {id: string; x: number; y: number; r: number};
type Predicate = boolean | ((d: DataPoint, i: number) => boolean);
type NetworkFluent = GraphFluent & {
  active: (predicate?: Predicate) => unknown;
  x: (accessor?: unknown) => unknown;
  y: (accessor?: unknown) => unknown;
};
// d3plus's `_aggs` slot is typed as `(leaves: DataPoint[]) => unknown` —
// the chart-internal aggregator helpers we install pass a closed-over
// accessor + the leaves; cast at the install site.
type Aggregator = (leaves: DataPoint[]) => unknown;
type NetworkViz = VizInstance & NetworkFluent;

/** The laid-out links, from the last layout. */
const networkLinks = (viz: VizInstance): GraphLink[] =>
  ((viz.ctx.networkCtx as {links?: GraphLink[]} | undefined)?.links ??
    []) as GraphLink[];

/**
    The box a link's focus zooms to: its two ends, and its loop or bundled
    path when it has one.
*/
function networkLinkBox(viz: VizInstance, d: LinkDatum): FocusBox | null {
  const box = linkEndsBox(viz, d);
  const link = networkLinks(viz).find(l => l.datum === d);
  if (box && link?.loop) return unionBox(box, link.loop.box);
  if (box && link?.points) return unionBox(box, polylineBox(link.points));
  return box;
}

/** Grows a node focus's `[x0, x1]`/`[y0, y1]` domains around the node's loops. */
function includeNodeLoops(
  viz: VizInstance,
  id: string,
  xDomain: number[],
  yDomain: number[],
): void {
  for (const l of networkLinks(viz)) {
    if (!l.loop || l.source?.id !== id) continue;
    const [[x0, y0], [x1, y1]] = l.loop.box;
    xDomain[0] = Math.min(xDomain[0], x0);
    xDomain[1] = Math.max(xDomain[1], x1);
    yDomain[0] = Math.min(yDomain[0], y0);
    yDomain[1] = Math.max(yDomain[1], y1);
  }
}

/** The data, `nodes`, and `links` rows that have a `time` value. */
function networkTimeRows(viz: VizInstance): DataPoint[] {
  const time = viz.schema.time as
    ((d: DataPoint, i: number) => unknown) | undefined;
  if (!time) return viz._data;
  const rows = [viz._data, viz.schema.nodes, viz.schema.links].flatMap(r =>
    Array.isArray(r) ? (r as DataPoint[]) : [],
  );
  return rows.filter((d, i) => {
    const t = time(d, i);
    return t !== undefined && t !== null && t !== "";
  });
}

/** Installs the `click.shape` handler that focuses/zooms a node + its links. */
function setupNetworkClickShape(viz: VizInstance, v: NetworkViz) {
  viz.schema.on["click.shape"] = (
    d: DataPoint,
    i: number,
    x: unknown,
    event: MouseEvent,
  ) => {
    viz._tooltipClass!.data([]).render();
    if (openCluster(viz, d) || hullClick(viz, d, () => v.hover(false))) return;
    const shared = stemLinks(d);
    if (shared) {
      focusStem(viz, d, {
        nodeKey: (h, hi) => `${viz._ids(h, hi)[viz._drawDepth]}`,
        box: shared
          .map(l => networkLinkBox(viz, l))
          .reduce<FocusBox | null>(
            (box, b) => (box && b ? unionBox(box, b) : (box ?? b)),
            null,
          ),
      });
      return;
    }
    if (isLinkDatum(d)) {
      focusLink(viz, d, {
        nodeKey: (h, hi) => `${viz._ids(h, hi)[viz._drawDepth]}`,
        box: networkLinkBox(viz, d),
      });
      return;
    }

    if (viz._drawDepth >= viz.schema.groupBy.length - 1) {
      const id = getNodeId(viz, d, i);

      if (viz._focus && viz._focus === id) {
        v.active(false);
        viz.schema.on.mouseenter.bind(viz)(d, i, x, event);
        viz._focus = undefined;
        viz._zoomToBounds!(null);
      } else {
        v.hover(false);
        const links =
          (viz.ctx.linkLookup as Record<string, NodeRecord[]>)[id] ?? [];
        const node = (viz.ctx.nodeLookup as Record<string, NodeRecord>)[id];
        // An edge has no node to focus.
        if (!node) return;
        const filterIds: string[] = [id];
        const xDomain = [node.x - node.r, node.x + node.r];
        const yDomain = [node.y - node.r, node.y + node.r];

        links.forEach(l => {
          filterIds.push(l.id);
          if (l.x - l.r < xDomain[0]) xDomain[0] = l.x - l.r;
          if (l.x + l.r > xDomain[1]) xDomain[1] = l.x + l.r;
          if (l.y - l.r < yDomain[0]) yDomain[0] = l.y - l.r;
          if (l.y + l.r > yDomain[1]) yDomain[1] = l.y + l.r;
        });
        includeNodeLoops(viz, id, xDomain, yDomain);

        v.active((h: DataPoint, hi: number) => {
          const m = linkMeta(h);
          if (m) return m.source.id === id || m.target.id === id;
          return filterIds.includes(getNodeId(viz, h, hi));
        });

        viz._focus = id;
        zoomToNodeBounds(viz, xDomain, yDomain);
      }
    }
  };
}

/** Installs the `click.legend` handler that focuses/zooms a legend group. */
function setupNetworkClickLegend(viz: VizInstance, v: NetworkViz) {
  viz.schema.on["click.legend"] = (
    d: DataPoint,
    i: number,
    x: unknown,
    event: MouseEvent,
  ) => {
    const collapsed = legendCollapsed(viz, d, i);
    if (collapsed) {
      openCluster(viz, collapsed.node.data);
      return;
    }
    const idList = viz._ids(d, i);
    const id = idList[idList.length - 1];
    const ids = viz._id(d, i) as string | number | (string | number)[];

    if (viz._drawDepth >= viz.schema.groupBy.length - 1) {
      if (viz._focus && viz._focus === ids) {
        v.active(false);
        viz._focus = undefined;
        viz._zoomToBounds!(null);
      } else {
        v.hover(false);
        const idArr = Array.isArray(ids) ? ids : [ids];
        const nodes = idArr.map(
          nid =>
            (viz.ctx.nodeLookup as Record<string, NodeRecord>)[String(nid)],
        );
        const filterIds = [`${id}`];
        const xDomain = [nodes[0].x - nodes[0].r, nodes[0].x + nodes[0].r];
        const yDomain = [nodes[0].y - nodes[0].r, nodes[0].y + nodes[0].r];

        nodes.forEach(l => {
          filterIds.push(l.id);
          if (l.x - l.r < xDomain[0]) xDomain[0] = l.x - l.r;
          if (l.x + l.r > xDomain[1]) xDomain[1] = l.x + l.r;
          if (l.y - l.r < yDomain[0]) yDomain[0] = l.y - l.r;
          if (l.y + l.r > yDomain[1]) yDomain[1] = l.y + l.r;
        });

        v.active((h: DataPoint, hi: number) => {
          const m = linkMeta(h);
          if (m)
            return (
              filterIds.includes(m.source.id) && filterIds.includes(m.target.id)
            );
          const myIds = viz._ids(h, hi);
          return filterIds.includes(`${myIds[myIds.length - 1]}`);
        });

        viz._focus = ids as unknown as string;
        zoomToNodeBounds(viz, xDomain, yDomain);
      }

      viz.schema.on.mouseenter.bind(viz)(d, i, x, event);
      viz.schema.on["mousemove.legend"].bind(viz)(d, i, x, event);
    }
  };
}

/** Installs mouseenter/mouseleave/mousemove handlers that drive hover highlighting. */
function setupNetworkMouse(viz: VizInstance, v: NetworkViz) {
  viz.schema.on.mouseenter = () => undefined;
  viz.schema.on["mouseenter.legend"] = (d: DataPoint, i: number) => {
    v.hover(legendHighlight(viz, d, i));
  };
  viz.schema.on["mouseleave.shape"] = () => {
    v.hover(false);
  };
  const defaultMouseMove = viz.schema.on["mousemove.shape"];
  viz.schema.on["mousemove.shape"] = (
    d: DataPoint,
    i: number,
    x: unknown,
    event: MouseEvent,
  ) => {
    const show = (row: DataPoint, ri: number) =>
      defaultMouseMove(row, ri, undefined, event);
    if (hullHover(viz, d, highlight => v.hover(highlight), show)) return;
    defaultMouseMove(d, i, x, event);
    collapsedHover(viz, d, i);
    const nodeKey = (h: DataPoint, hi: number) =>
      `${viz._ids(h, hi)[viz._drawDepth]}`;
    if (stemLinks(d)) {
      v.hover(stemHighlight(viz, d, nodeKey));
      return;
    }
    if (isLinkDatum(d)) {
      v.hover(linkHighlight(viz, d, nodeKey));
      return;
    }
    const id = getNodeId(viz, d, i);
    const links =
      (viz.ctx.linkLookup as Record<string, NodeRecord[]>)[id] ?? [];
    const node = (viz.ctx.nodeLookup as Record<string, NodeRecord>)[id];
    // An edge has no node to focus.
    if (!node) return;
    const filterIds: string[] = [id];
    const xDomain = [node.x - node.r, node.x + node.r];
    const yDomain = [node.y - node.r, node.y + node.r];

    links.forEach(l => {
      filterIds.push(l.id);
      if (l.x - l.r < xDomain[0]) xDomain[0] = l.x - l.r;
      if (l.x + l.r > xDomain[1]) xDomain[1] = l.x + l.r;
      if (l.y - l.r < yDomain[0]) yDomain[0] = l.y - l.r;
      if (l.y + l.r > yDomain[1]) yDomain[1] = l.y + l.r;
    });

    v.hover((h: DataPoint, hi: number) => {
      const m = linkMeta(h);
      if (m) return m.source.id === id || m.target.id === id;
      return filterIds.includes(nodeKey(h, hi));
    });
  };
}

/** Installs the shape/legend/mouse event handlers that drive Network focus + hover. */
function setupNetworkEvents(viz: VizInstance, v: NetworkViz) {
  installFocusBackgroundClick(viz);
  setupNetworkClickShape(viz, v);
  setupNetworkClickLegend(viz, v);
  setupNetworkMouse(viz, v);
}

/** Installs the per-instance fluent methods (the shared graph ones, plus x/y). */
function setupNetworkFluent(v: NetworkViz) {
  installGraphFluent(v);
  /**
      The x position of each node: a key in the data or `nodes`, or an
      accessor function. Defaults to `"x"`. When any node has no x/y
      position, every node is placed by a force simulation instead.
      @type {string | function}
  */
  v.x = function (this: VizInstance, _?: unknown) {
    if (!arguments.length) return this._x;
    if (typeof _ === "function") {
      this._x = _ as unknown as (
        d: DataPoint,
        i: number,
      ) => string | number | Date;
    } else {
      const key = _ as string;
      this._x = fieldAccessor(key) as unknown as (
        d: DataPoint,
        i: number,
      ) => string | number | Date;
      if (!this.schema.aggs[key])
        this.schema.aggs[key] = mean as unknown as Aggregator;
    }
    return this;
  };
  /**
      The y position of each node: a key in the data or `nodes`, or an
      accessor function. Defaults to `"y"`. When any node has no x/y
      position, every node is placed by a force simulation instead.
      @type {string | function}
  */
  v.y = function (this: VizInstance, _?: unknown) {
    if (!arguments.length) return this._y;
    if (typeof _ === "function") {
      this._y = _ as unknown as (
        d: DataPoint,
        i: number,
      ) => string | number | Date;
    } else {
      const key = _ as string;
      this._y = fieldAccessor(key) as unknown as (
        d: DataPoint,
        i: number,
      ) => string | number | Date;
      if (!this.schema.aggs[key])
        this.schema.aggs[key] = mean as unknown as Aggregator;
    }
    return this;
  };
}

export const networkDef: ChartDefinition = {
  name: "Network",

  layoutStage: applyNetworkLayout,
  sizeLegendScale: (viz, {width, height}) =>
    networkSizeLegendScale(viz, width, height),
  emit: networkEmit,
  insetRegion: sceneInsetRegion,
  // `nodes` and `links` rows with a `time` value join the data's periods.
  timeRows: networkTimeRows,

  // Network mounts its own zoom surface (with a background hitArea whose
  // click handler closes over class state); `chartTransform` (default
  // margin-origin) is fine for the scene.
  setup: (viz: VizInstance) => {
    const v = viz as NetworkViz;
    setupNetworkEvents(viz, v);

    // `links()` / `nodes()` / `nodeGroupBy()` / `size()` / `x()` / `y()` /
    // `hover()` need imperative method bodies (queue loading, aggs side
    // effects). Install them per-instance.
    setupNetworkFluent(v);
    installClusters(viz);
    // Zooming back out closes the clusters it opened.
    viz._zoomRescale = zoom => closeOnZoom(viz, zoom.k);

    // Default x/y accessors for nodes (Network reads node coords directly).
    viz._x = accessor("x") as VizInstance["_x"];
    viz._y = accessor("y") as VizInstance["_y"];

    // A frame of the live simulation, or a dragged node, re-lays the chart
    // out at the nodes' new positions.
    networkLive(viz).relayout = () =>
      runChartDraw(viz, networkDef, applyNetworkLayout);
    const drag = networkNodeDrag(viz);
    deferPinnedClicks(viz);
    const draggable = () =>
      viz.schema.nodeDrag !== false &&
      viz.schema.layout !== "circle" &&
      !viz._facetPanels?.length;
    installNodeKeys(viz, {
      nodeAt: key => drag.nodeAt({key}),
      nudge: (id, by) => nudgeNetworkNode(viz, id, by),
      reset: id => unpinNetworkNode(viz, id),
      enabled: draggable,
      messages: {nudge: "{0} moved and pinned", reset: "{0} unpinned"},
      instructions: NETWORK_KEY_INSTRUCTIONS,
    });

    // Wrap _draw to also call ensureZoomDom (Network needs a DOM zoom group).
    const supDraw = v._draw.bind(viz);
    v._draw = function (callback?: () => void) {
      const result = supDraw(callback);
      const {width, height} = chartBounds(viz);
      ensureZoomDom(viz, {
        kind: "network",
        width,
        height,
        duration: effectiveDuration(viz),
      });
      bindNodeDrag(viz, drag, draggable);
      return result;
    };
    const supDestroy = v.destroy.bind(viz);
    v.destroy = function () {
      stopLive(viz);
      unbindNodeDrag(viz);
      return supDestroy();
    };
  },

  // Small-multiple panels as close to square as the grid allows.
  facet: {aspect: 1},

  // Nodes (and loops, which sit within reach of their node) are points for
  // `hoverDistance`; links keep exact hit-testing.
  pointMark: (_viz, node) => isPointShape(node) || isSelfLoopMark(node),
  selectMark: (_viz, node) => isPointShape(node),

  ctx: {},

  fields: [
    /**
        Draws arrowheads on the links: `true` (or `"target"`) at each link's
        target end, `"source"` at its source end, `"both"`, or `false` for
        none. Also accepts an accessor function returning one of those per
        link.
        @type {boolean | "target" | "source" | "both" | function}
    */
    {key: "arrows", default: false},
    /**
        The arrowhead size in pixels, or an accessor function returning one
        per link. Defaults to three times the link's stroke width, at least 6
        and at most 12 pixels, but never under 1.5 times the stroke width so
        the head stays wider than its line. The line stops at the head's base.
        @type {number | function}
    */
    {key: "arrowSize"},
    ...clusterFields(),
    /**
        Draws each cluster (see `cluster`) as one node, sized by the area of
        its members together and named and colored as its cluster is, with
        the links between clusters rerouted to it and summed (links inside
        it are left out). Clicking it, or its cluster's legend entry, opens
        it: its members grow out of it, over a soft hull in its color, as
        the chart zooms to them (hovering the hull dims the rest of the
        chart, and its tooltip is the closed node's).
        Back closes it again, as does a click on its hull or its name, and so does zooming back out (see
        `clusterConfig.collapseZoom`). Its tooltip lists how many nodes it
        holds, the largest (or most connected) of them, and their summed
        `size`. Applies while clusters color the chart, with the `"force"`
        layout, outside small multiples. Defaults to `false`.
    */
    {key: "clusterCollapse", default: false},
    /**
        Keeps the force simulation running after the chart draws, so the
        layout settles in view and the other nodes react while one is
        dragged, when the network has at most this many nodes. `true` runs
        it live at any size, `false` never. Larger networks are laid out
        before they draw. Nodes with an `x` and `y` in the data stay where
        the data puts them, and a viewer who asks for reduced motion (see
        `reducedMotion`) gets the laid-out network without the motion.
        @type {number | boolean}
    */
    {key: "forceLive", default: FORCE_LIVE_DEFAULT},
    ...linkStyleFields(),
    ...linkBundleFields(),
    ...loaderFormatFields("links", "nodes"),
    /**
        How the nodes are placed. `"force"` (the default) places them at
        their `x` and `y`, or by a force simulation when any node has none.
        `"circle"` spaces them evenly around a circle, ordered by cluster
        (or top-level group) and then most connected first (see
        `nodeSort`), with links bowing in toward the center and each label
        turned outward along its node's spoke past the circle. A node's
        loops point outward. With `linkBundle`, the bundled paths replace
        the bowed ones. `"hierarchical"` places them in layers along the
        links' direction, from each link's `source` to its `target`, the
        first layer at the side `layoutDirection` names: each link leaves
        its source and enters its target square to the layers, drawn as
        `linkStyle` sets (a smooth curve by default), links that close a
        cycle run back against the flow, links that span several layers
        pass through the layers between clear of their nodes, the order
        within each layer keeps links from crossing where it can, and
        unlinked parts of the network sit side by side, nodes with no
        links in rows after the last layer. A node drags along its layer
        only and stays where it is dropped, its links drawn again as it
        moves, `linkBundle` is ignored, and clusters color the nodes
        without naming them on the chart.
        @type {"force" | "circle" | "hierarchical"}
    */
    {key: "layout", default: "force"},
    /**
        Which way the layers run when `layout` is `"hierarchical"`:
        `"down"` (the first layer at the top, the default), `"up"`,
        `"right"` (the first layer at the left), or `"left"`.
        @type {"down" | "up" | "right" | "left"}
    */
    {key: "layoutDirection", default: "down"},
    /**
        How links are drawn when `layout` is `"hierarchical"`. `"spline"`
        (the default) draws each link as one smooth curve that leaves its
        source and meets its target square to the layers, an S-curve
        between neighboring layers, and a long link sweeps past the layers
        between, bending only to steer around a node. `"orthogonal"` routes them like a
        flowchart's: straight out of the source, across in the gaps
        between layers on rounded corners, and straight into the target,
        links out of one node sharing a stem that splits in the gap and
        links into one node joining one stem with one arrowhead; hovering
        a shared stretch lights every link on it, and its tooltip lists
        them. `"step"` routes them the same way on square corners, its
        tracks packed closer. `"straight"` draws straight lines, bending only in the layers a
        link passes. The other layouts ignore it.
        @type {"spline" | "orthogonal" | "step" | "straight"}
    */
    {key: "linkStyle", default: "spline"},
    /**
        How far links bow in toward the center when `layout` is
        `"circle"`, from `0` (straight lines) to `1` (each link curves
        through the center's pull, as a chord diagram's do). It sets the
        share of the way from the middle of a link's chord to the center
        that its curve's control point sits. Defaults to `0.5`, which keeps
        links between neighbors near the rim and lets long ones cross the
        middle. Bundled links (`linkBundle`) ignore it.
        @type {number}
    */
    {key: "linkBow", default: 0.5},
    {key: "links", default: []},
    /**
        The thickness of each link: a pixel number used for every link, or an
        accessor function whose values are scaled between `linkSizeMin` and
        `linkSizeMax` (see `linkSizeScale`). The function receives each
        link, with `source` and `target` set to the data of the nodes at its
        ends, and its index in `links`.
        @type {number | function}
    */
    {
      key: "linkSize",
      default: constant(1),
      coerce: v => (typeof v === "function" ? v : constant(v as number)),
    },
    /**
        The widest link, in pixels, when `linkSize` values differ. Defaults
        to half the smallest node's radius.
    */
    linkSizeMaxField(),
    /** The thinnest link, in pixels, when `linkSize` values differ. */
    {key: "linkSizeMin", default: 1},
    /**
        The type of [continuous d3-scale](https://github.com/d3/d3-scale#continuous-scales)
        used to size links (e.g. `"linear"`, `"sqrt"`, `"log"`).
    */
    {key: "linkSizeScale", default: "sqrt"},
    {key: "noDataMessage", default: false},
    /**
        Lets the viewer drag the nodes (with the `"force"` layout). A dropped
        node stays where it is dropped, and a double-click lets it go. While
        the simulation runs live (see `forceLive`) the other nodes react to
        the dragged one.
    */
    {key: "nodeDrag", default: true},
    {key: "nodeGroupBy", default: [accessor("id")]},
    /**
        The order of the nodes around the circle when `layout` is
        `"circle"`: `"data"` (their order in `nodes`), `"label"`
        (alphabetical), `"group"` (by cluster or top-level group, then by
        label), `"degree"` (most connected first), or a comparator function
        receiving two node rows. Defaults to each cluster (or top-level
        group) together, largest first, its most connected nodes first.
        @type {"data" | "label" | "group" | "degree" | function}
    */
    {key: "nodeSort"},
    /**
        How many links a node's tooltip lists under its number of
        connections, strongest first: a number, or `false` for none. Defaults
        to 3 when the links differ in `linkSize`, and none otherwise.
        @type {number | false}
    */
    {key: "nodeTooltipLinks"},
    ...nodeStatsFields(),
    {
      key: "tooltipConfig",
      merge: true,
      factory: (viz: VizInstance) =>
        collapsedTooltipConfig(
          stemTooltipConfig(linkTooltipConfig(viz), viz),
          viz,
        ),
    },
    {key: "nodes", default: []},
    /**
        The maximum pixel radius used when sizing nodes. Defaults to half the
        distance between the two closest nodes, and, when Network lays the
        nodes out itself, no more than a twelfth of the chart's smaller side.
        @type {number}
    */
    {key: "sizeMax"},
    /** The minimum pixel radius used when sizing nodes. */
    {key: "sizeMin", default: 5},
    /**
        The type of [continuous d3-scale](https://github.com/d3/d3-scale#continuous-scales)
        used to size nodes (e.g. `"linear"`, `"sqrt"`, `"log"`).
    */
    {key: "sizeScale", default: "sqrt"},
    {key: "shape", default: constant("Circle"), coerce: "const"},
    {
      key: "shapeConfig",
      merge: true,
      factory: (viz: VizInstance) => ({
        ariaLabel: (d: DataPoint, i: number) => {
          const sizeFn = viz._size as
            ((d: DataPoint, i: number) => unknown) | undefined;
          const validSize = sizeFn ? `, ${sizeFn(d, i)}` : "";
          return `${viz._drawLabel(d, i)}${validSize}.`;
        },
        labelConfig: {
          duration: 0,
          fontMin: 1,
          fontResize: true,
          textAnchor: "middle",
          verticalAlign: "middle",
        },
        // Thin (1px) lines need more contrast than a wide flow-width stroke
        // (cf. Sankey's #DBDBDB) to read clearly against a white background.
        Path: {
          fill: "none",
          label: false,
          stroke: () => themed(viz._theme, t => t.link, "#adb5bd"),
        },
      }),
    },
  ],
};

/**
    Creates a network visualization based on a defined set of nodes and edges.
*/
export default makeChart(networkDef);
