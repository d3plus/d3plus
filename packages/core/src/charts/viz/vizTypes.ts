/**
    `Viz` — the typed contract for the runtime Viz surface that v4's free
    functions (plotPaint, vizPreDraw, vizDraw, runVizPipeline,
    apply*Layout stages, FeatureModules) read and write.

    This replaces `viz: any` across the free-function surface. The
    interface enumerates ~140 fields the audit found across the runtime
    code paths, grouped by category. Each entry is the BEST-EFFORT type
    inferred from usage; fields that are deeply chart-specific or
    loosely-shaped use `any` rather than half-accurate narrowing.

    Compatibility:
      - The class hierarchy (Viz/Plot/BarChart/.../Pie/Tree) already has
        `[key: string]: any` index signatures. Casting `this as Viz` from
        inside a class method is a widening, not a narrowing — TypeScript
        accepts it.
      - Chart-specific extensions (TreeViz/PieViz/etc.) can extend this
        interface to add stash slots (`_treeCtx`, `_pieData`, …). Today
        the index signature on the chart classes covers those.

    @module
*/

import type {PlotZoomBase, ZoomState} from "../Plot/plotZoom.js";
import type {ZoomWindows} from "../Plot/zoomWindow.js";
import type {FacetZoom} from "../Plot/facetZoom.js";
import type {GestureHoverState, ZoomGesture} from "../drawSteps/zoomGesture.js";
import type {TrendFit, TrendLineType} from "../Plot/trendLines.js";
import type {
  SwarmPaintInputs,
  SwarmPlacement,
  SwarmState,
} from "../Plot/swarm.js";
import type {MarginalLayout} from "../Plot/marginalLayout.js";
import type {BracketPlan, BracketSide} from "../features/bracketLayout.js";
import type {PlotOutlier} from "../Plot/outlierDetect.js";
import type {ShapeEmitter} from "../features/shapeEmit.js";
import type {BarSpanLayout} from "../Plot/barWidth.js";
import type {ConfidenceAxes} from "../Plot/confidenceAxes.js";
import type {ConfidenceBand} from "../Plot/confidenceBands.js";
import type {PlotFacetScales} from "../Plot/facetScales.js";
import type {AxisHoverState} from "../Plot/axisHover.js";
import type {ZoomControlIconKey} from "../drawSteps/zoomControlsMarkup.js";
import type {BottomRightBox} from "../drawSteps/bottomRightControlsMarkup.js";
import type {SelectTool} from "../drawSteps/selectRegion.js";
import type {SelectSurfaceState} from "../drawSteps/selectGesture.js";
import type {ControlsState} from "../drawSteps/controlsState.js";
import type {ControlsHistoryEntry} from "../drawSteps/controlsTypes.js";
import type {LegendTargetState} from "../features/legendTarget.js";
import type {ZoomTransform} from "d3-zoom";
import type {TabStopTest} from "./focusTargets.js";
import type {KeyboardNavState} from "./keyboardNav.js";
import type {KeyboardGesture} from "./keyboardNavHost.js";
import type {NearestHoverState} from "./nearestHover.js";
import type {ResolvedTheme} from "../../utils/theme.js";

import type {ColorDefaults} from "@d3plus/color";
import type {DataPoint} from "@d3plus/data";
import type {
  ClipShape,
  Scene,
  SceneEvent,
  SceneNode,
  Transform,
  TransitionRect,
} from "@d3plus/render";

import type {
  Axis,
  ColorScale,
  Legend,
  Message,
  SizeLegend,
  TextBox,
  Timeline,
  Tooltip,
} from "../../components/index.js";
import type {SizeLegendScale} from "../../components/SizeLegend/sizeLegendLayout.js";
import type {
  InsetKey,
  InsetPlacement,
  InsetRegion,
} from "../features/insetState.js";
import type Shape from "../../shapes/Shape.js";
import type {D3plusConfig, D3Scale} from "../../utils/index.js";
import type {
  PlotMeasureResult,
  PlotPaintContext,
} from "../features/plotPaint.js";
import type {FacetHooks, FacetPanelState} from "../facet/facetConfig.js";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import type {ResolvedSpec} from "../pipeline/resolveSpec.js";

/** Reads one `confidence` bound from a data row. */
export type ConfidenceAccessor = (d: DataPoint, i: number) => unknown;

/** Margin object with all four sides. */
export interface Margin {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Padding object with all four sides. */
export interface Padding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** A drill-down entry on the Back history (`Viz._history`), pushed by a click.shape drill-down or a partition zoom and popped by Back. */
export interface DrillDownHistoryEntry {
  kind?: "drill";
  depth: number;
  filter?: (d: DataPoint, i: number) => boolean;
  /** `groupBy[groupDepth]`'s value for the clicked node — identifies the reunion node the Back morph grows back into. */
  groupId?: unknown;
  /** The groupBy index `groupId` was read at (== `_drawDepth` when the node was clicked). */
  groupDepth?: number;
  /** The legend's hide/solo state a drill to a deeper level cleared, which Back puts back. */
  legend?: LegendState;
}

/** The legend's hide/solo state: the legend ids hidden, and the ones shown alone. */
export interface LegendState {
  hidden: (string | number)[];
  solo: (string | number)[];
}

/** A legend entry on the Back history (`Viz._history`): the legend's hide/solo state before a legend click changed it. */
export interface LegendHistoryEntry extends LegendState {
  kind: "legend";
}

/** One entry on the Back history (`Viz._history`). */
export type HistoryEntry =
  DrillDownHistoryEntry | LegendHistoryEntry | ControlsHistoryEntry;

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
    D3-style selection — deliberately loose. d3-selection's element/datum
    generics are invariant, so a single typed alias can't accept every
    `select(...)` result the chart code assigns to `_select`/`_container`/etc.;
    the `any` methods + index signature are the escape hatch (same rationale as
    the per-class fluent-accessor index signatures).
*/
export type D3Selection = {
  node(): any;
  attr(name: string, ...args: any[]): any;
  style(name: string, ...args: any[]): any;
  selectAll(selector: string): any;
  select(selector: string | any): any;
  on(event: string, handler: any): any;
  call(...args: any[]): any;
  transition(...args: any[]): any;
  [key: string]: any;
};

/** A Renderer instance — loose to accept any backend (svg/canvas). */
export interface VizRenderer {
  kind: "svg" | "canvas";
  target(): {container: Element; width: number; height: number} | undefined;
  destroy(): void;
  drawScene(scene: any, opts?: any): any;
  toSVGString?(): string;
  toCanvas?(): HTMLCanvasElement;
  whenSettled?(): Promise<void>;
  [key: string]: any;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** What a tick label follows on hover: the marks holding `value` under `field` (see `hoverMatch`). */
export interface TickHoverMatch {
  field: string;
  value: unknown;
}

/**
    The structural contract free functions read/write on a chart instance.
    Class instances satisfy it via their `[key: string]: any` signature;
    chart-specific extensions (TreeViz, PieViz, etc.) add stash slots.
*/
export interface VizInstance {
  /**
      Post-coercion fluent storage. `any` is deliberate (see BaseClass.schema):
      accessor/const fields are stored as functions and called as such.
  */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: Record<string, any>;
  /** Chart-internal scratch (d3 layout instances, computed derived state). */
  ctx: Record<string, unknown>;

  /* 1. Dimensions & layout */
  _width: number;
  _height: number;
  _margin: Margin;
  _padding: Padding;

  /* 2. Data & filtering */
  _data: DataPoint[];
  /**
      The user's rows, when the chart replaces `_data` with rows it derives
      from them (Histogram's bins) before pre-draw.
  */
  _sourceData?: DataPoint[];
  _filteredData: DataPoint[];
  _formattedData?: DataPoint[];
  _legendData: DataPoint[];
  /**
      The rows a chart's threshold weighs: every row of the whole chart (all
      small-multiple panels), legend-hidden ones included.
  */
  _thresholdRows?: DataPoint[];
  /** Formats a threshold bucket member's value in tooltips (default: abbreviated). */
  _thresholdMemberFormat?: (value: number) => string;
  _hidden: (string | number)[];
  _solo: (string | number)[];
  /**
      Whether the chart has already run `filter` over a row of `_data`
      (Histogram's bins, binned from rows that passed it). The pipeline
      passes such rows without running `filter` on them again.
  */
  _filterApplied?: (d: DataPoint) => boolean;
  /**
      Shapes whose rows the pipeline keeps one by one instead of merging the
      rows that share a group (Hexbin's observations, which it bins).
  */
  _unmergedShapes?: string[];
  /**
      The rows the colorScale lays out from, for a chart whose colored marks
      aren't its rows (Hexbin's bins). The chart's rows rolled up by group
      when unset.
  */
  _colorScaleRows?: () => DataPoint[];
  /**
      The value the colorScale reads from a row, for a chart whose colored
      marks aren't its rows (a Geomap's `hexbin` bins): in place of the
      chart's `colorScale` while it returns one.
  */
  _colorScaleAccessor?: () =>
    ((d: DataPoint, i: number) => unknown) | undefined;
  _timeFilter?: (d: DataPoint, i: number) => boolean;

  /* 3. Grouping & aggregation */
  _groupBy: ((d: DataPoint, i: number) => DataPoint[keyof DataPoint])[];
  _depth?: number;
  _drawDepth: number;
  _aggs: Record<string, (leaves: DataPoint[]) => unknown>;
  /**
      Merges the rows that share a group and discrete position into one
      datum, in place of `merge(leaves, aggs)`; for a chart whose values
      aggregate through accessors rather than data keys.
  */
  _mergeRows?: (leaves: DataPoint[]) => DataPoint;
  /**
      Reads a `shapeConfig` as the chart takes it, each time one is set (a
      Plot makes its shapes' per-datum keys functions, see
      `Plot/shapeAccessors.ts`).
  */
  _readShapeConfig?: <T extends object>(config: T) => T;
  /**
      Further keys the rollup nests rows by, after the group and discrete
      keys, so rows that differ on one never merge (a Plot's time axes).
  */
  _nestKeys?: ((d: DataPoint, i: number) => DataPoint[keyof DataPoint])[];

  /* 4. Accessors */
  _id: (d: DataPoint, i: number) => string | number;
  _ids: (d: DataPoint, i: number) => string[];
  _drawLabel: (d: DataPoint, i: number, depth?: number) => string;
  _x?: (d: DataPoint, i: number) => number | Date | string;
  _y?: (d: DataPoint, i: number) => number | Date | string;
  _x2?: (d: DataPoint, i: number) => number | Date | string;
  _y2?: (d: DataPoint, i: number) => number | Date | string;
  _size?: (d: DataPoint, i?: number) => number;
  /** The data key `size` was set to, when it was set with a string; the size legend's default title. */
  _sizeKey?: string;
  /** The marks the size legend draws: circles, or squares for a Demers cartogram. */
  _sizeLegendShape?: "circle" | "square";
  _time?: (d: DataPoint, i: number) => string | number | Date;
  _label?: (d: DataPoint, i: number) => string;
  _sum?: (d: DataPoint, i: number) => number;

  /* 5. Config slots */
  _xConfig?: Record<string, unknown>;
  _yConfig?: Record<string, unknown>;
  _x2Config?: Record<string, unknown>;
  _y2Config?: Record<string, unknown>;
  _backgroundConfig?: Record<string, unknown>;

  /**
      Whether a chart other than a Plot can name every series along it, so
      its default legend may stand aside (see `Plot/alongLegend.ts`).
  */
  _alongLabelsPossible?: (viz: VizInstance) => boolean;

  /* 6. Scene & output */
  _chartScene?: SceneNode[];
  /** The whole scene last painted (chart, legend, colorScale, chrome). */
  _paintedScene?: Scene;
  /** Called each time the chart's pipeline has run and painted (a Dashboard listens on its charts). */
  _onDrawn?: () => void;
  /** Whether a Dashboard draws this chart (it lines its charts up itself, so link-group alignment leaves it alone). */
  _inDashboard?: boolean;
  /** Whether the chart saves from `toSVGString()` on either renderer (a Dashboard, whose charts draw outside its own surface). */
  _vectorSave?: boolean;
  _chartTransform?: Transform;
  _chartClip?: ClipShape;
  _featurePanels?: SceneNode[];
  _previousShapes?: string[];
  _previousAnnotations?: Record<string, string[]>;
  _zoomTransform?: Transform;
  /** Whether the chart's point marks keep their pixel size through zoom (a Geomap's clustered points), so the size legend reads them unzoomed. */
  _pointsHoldSize?: boolean;
  /** Data-shape nodes the automatic `zoomMax` measures when they aren't `_chartScene`'s top level (Plot). */
  _zoomShapes?: SceneNode[];
  /** The unzoomed Plot draw an axis-rescaling zoom rescales from. */
  _plotZoomBase?: PlotZoomBase;
  /** The paint context and axis layout of a Plot's last draw, which `_repaintPlot` repaints at. */
  _plotPaintBase?: {pCtx: PlotPaintContext; layout: PlotMeasureResult};
  /**
      Repaints a Plot at its last layout and current zoom without measuring
      again (a dragged reference line moving); false when it can't.
  */
  _repaintPlot?: () => boolean;
  /**
      Which part of a small-multiples draw `_draw()` is running: `"chrome"`
      lays out the shared chart chrome and skips the chart body; `"panel"`
      draws one panel's body and skips the chrome (see `facet/drawFacets.ts`).
  */
  _facetStep?: "chrome" | "panel";
  /** The panels drawn this render when `facet` is set, in panel order. */
  _facetPanels?: FacetPanelState[];
  /** The window each small-multiples panel shows (see `Plot/facetZoom.ts`). */
  _facetZoom?: FacetZoom;
  /** The key of the small-multiples panel drawing, while one draws. */
  _facetPanelKey?: string;
  /** Whether the small-multiples panels last drawn share scales. */
  _facetShared?: boolean;
  /** A pending small-multiples redraw for a new window, by animation frame. */
  _facetZoomFrame?: number;
  /** The window an overview chart's band shows, kept across redraws (see `drawSteps/overview.ts`). */
  _overviewWindows?: ZoomWindows | null;
  /** Pending repaint that drops a Plot's zoom clip once an animated reset settles. */
  _plotUnclipTimer?: ReturnType<typeof setTimeout>;
  /**
      Chart-specific zoom: repaints for a transform and returns true, or
      returns false to fall back to picture zoom (Plot rescales its axes).
  */
  _zoomRescale?: (t: ZoomState, duration?: number) => boolean;
  /** Chart-specific handling of zoom gestures (Geomap turns a globe on a drag). */
  _zoomGesture?: ZoomGesture;
  /** The zoom gesture holding off tooltips and hover, while one is in progress. */
  _gestureHover?: GestureHoverState;
  /** Whether a globe drag is turning the map (Geomap skips refitting meanwhile). */
  _globeDragging?: boolean;
  /** The rotation a Geomap globe had before it was first dragged, with its projection. */
  _globeHome?: {projection: unknown; rotate: number[]};
  /** Cleanup functions returned by `zoomControlIcons`' mount functions, keyed by button. */
  _zoomIconCleanup?: Partial<Record<ZoomControlIconKey, () => void>>;
  /** Cleanup function returned by an `attributionIcon` mount function. */
  _attributionIconCleanup?: () => void;

  /* 7. Lifecycle & rendering */
  _select?: D3Selection;
  _sceneRenderer?: VizRenderer;
  _duration: number;
  /** Paints the next draw without motion (it follows a gesture, or reloads a chart scrolled back into view). */
  _instantNextDraw?: boolean;
  _renderer?: "svg" | "canvas";
  _focus?: string | number | undefined;
  /**
      Runs when a click lands on no mark, given its point on the chart's
      surface (see `routePointerEvent`): a Network or ArcDiagram clears its
      focus there.
  */
  _backgroundClick?: (point: [number, number]) => void;
  _active?: ((d: DataPoint, i?: number) => boolean) | false;
  _hover?: ((d: DataPoint, i?: number) => boolean) | false;
  /**
      The marks a hover stands for when its predicate lights more of them
      (a Matrix cell lights its whole row and column): while `hover` is the
      current hover, `hoverMatch` labels follow `rows` instead of every
      matched mark.
  */
  _hoverFocus?: {
    hover: (d: DataPoint, i: number) => boolean;
    rows: DataPoint[];
  };
  /** True while the current hover came from a colorScale bucket swatch. */
  _hoverBucket?: boolean;
  /** The colorScale bucket a hovered swatch label lights (see `handleSwatchLabelHover`). */
  _swatchLabelBucket?: DataPoint;
  /**
      The key, and its outline, a key entry's highlight holds across while
      the pointer is between two of its entries (see `holdKeyHover`).
  */
  _keyHold?: {key: "colorScale" | "legend"; hull: [number, number][]};
  /**
      Hovering a shape outlines it even when nothing else dims
      (`hoverOpacity` 1), as Calendar's days do (see `shapeHoverEnabled`).
  */
  _hoverOutline?: boolean;
  _highlight?: ((d: DataPoint, i?: number) => boolean) | false;
  /** The data rows reference lines with `highlight` emphasize, while no `_highlight` is set. */
  _referenceHighlight?: Set<DataPoint> | null;
  /** The `link` group this chart is registered under (see `linkGroup.ts`). */
  _linkGroup?: string;
  /** The value a row matches other linked charts' rows on, when it isn't the chart's id (a Dashboard's legend rows match on their entry and every chart's id). */
  _linkBy?: (d: DataPoint, i: number) => unknown;
  /** The padding its margins take to line its plot up with its link group's (see `linkAlign.ts`). */
  _linkAlign?: {left: number; right: number};
  /** The padding its last draw took (see `linkAlign.ts`). */
  _linkAlignDrawn?: {left: number; right: number};
  /** Redraws in a row its link group has asked of it to line up (see `linkAlign.ts`). */
  _linkAlignRuns?: number;
  /** Whether the coming draw is one its link group asked for to line up. */
  _linkAlignRedraw?: boolean;
  /** The categorical scale `initColorDefaults` created; linked charts still using it share their group's instead. */
  _autoColorScale?: unknown;
  /** The `controls`' current values and filters (see `controlsState.ts`). */
  _controls?: ControlsState;
  /** The row filter the chart's `controls` add on top of its `filter`. */
  _controlsFilter?: (d: DataPoint, i: number) => boolean;
  /** The row filter a Dashboard's `controls` add to the charts in it. */
  _inheritedControlsFilter?: (d: DataPoint, i: number) => boolean;
  /** On a Dashboard, the `chartConfig` its `controls`' values set, applied over each chart's own config. */
  _controlsChartConfig?: Record<string, unknown>;
  /** The legend drawn in another page element (see `legendTarget.ts`). */
  _legendTarget?: LegendTargetState;
  /** Whether the search control's input is currently open. */
  _searchOpen?: boolean;
  /** The search control's current (lowercased) search term. */
  _searchTerm?: string;
  /** The `_highlight` predicate saved when the search box opened, restored when it closes. */
  _searchPrevHighlight?: ((d: DataPoint, i?: number) => boolean) | false;
  /** 0-based index of the current match within `searchMatches(...)`, once Enter/Shift+Enter has stepped to one. */
  _searchMatchIndex?: number;
  _ordinalColorScale?: ((value: string) => string) | undefined;
  _hoverDatum?: DataPoint | null;
  /** The node the pointer last entered, and the datum it reports to handlers. */
  _lastScenePick?: {
    node?: SceneNode;
    d?: unknown;
    i?: number;
    isLegend?: boolean;
  } | null;
  /** The row whose bar's hover band shows (see `hoverBand.ts`). */
  _hoverBandRow?: unknown;
  /** Epoch ms until which an animated transition is in flight (pointer routing pauses). */
  _transitionEndsAt?: number;
  /** Keyboard navigation's host element and focused mark (see `keyboardNav.ts`). */
  _keyboardNav?: KeyboardNavState;
  /** A chart's own keys, taken before mark navigation (Geomap's globe keys). */
  _keyboardGesture?: KeyboardGesture;
  _userHover?: number;
  _userDuration?: number;
  _brushing?: boolean;
  /** The standing box or lasso selection (see `selection`). */
  _selection?: ((d: DataPoint, i?: number) => boolean) | false;
  /** The tool a drag selects with, or null while a drag pans (see `selectMode`). */
  _selectTool?: SelectTool | null;
  /** The `selectMode` the select tool was last reset from. */
  _selectModeSeen?: SelectTool | false;
  /** The surface box and lasso selection listen on (see `selectGesture.ts`). */
  _selectSurface?: SelectSurfaceState;
  /** Whether the table-view toggle is currently showing the data table instead of the chart. */
  _tableView?: boolean;
  /** The data table's current page (0-indexed), when `tableViewPageSize` paginates it. */
  _tableViewPage?: number;
  /** The data table's current sort column + direction, when the user has clicked a header. */
  _tableViewSort?: {column: string; direction: "asc" | "desc"};
  /** Which dataset the data table currently shows — `viz._data` (raw) once toggled, `viz._filteredData` (aggregate) by default. */
  _tableViewDataSource?: "raw" | "aggregate";
  /** Cached first-occurrence-index lookups (exact JSON match, and groupBy-key fallback) for restoring `.data()` insertion order to the aggregate view; invalidated by comparing against the raw array reference they were built from. */
  _tableViewGroupOrder?: {
    data: DataPoint[];
    exact: Map<string, number>;
    group: Map<string, number>;
  };
  /** Timeline brush selection (timeline feature). */
  _timelineSelection?: (Date | number)[] | false;
  /** The last drawn timeline value (ms), to detect multi-period trail jumps. */
  _trailSeq?: number;
  /** The user-set data, retained to detect changes across `.data()` calls. */
  _userData?: DataPoint[] | string;
  /** The Back history: drill-downs and legend clicks, newest last. */
  _history?: HistoryEntry[];
  /**
      The local, chart-family-defined "body rect" flip-morph fractions are
      measured against — e.g. Treemap/Pack's margin-adjusted chart area at
      local origin, or Plot's measured axis plot rect. Set by `runChartDraw`
      (via `ChartDefinition.chartBodyRect`) or by Plot's own paint pipeline.
  */
  _bodyRect?: {x: number; y: number; width: number; height: number};
  /**
      One-shot: the clicked node's rect, captured at click time and
      normalized as fractions of the *pre-click* `_bodyRect`, armed by
      `clickShape`. Resolved into `_resolvedEnterFrom` (against the *new*
      draw's `_bodyRect`) and cleared by `resolveDrillMorph`. Also carries:
      `key`, the clicked node's own scene key, resolved into
      `_resolvedInstantExitKey` so its own exit (now filtered out of the new
      scene) is removed instantly instead of animating on top of the
      children that replace it; and, when the clicked node carried them
      (currently only Pie/Donut wedges), `parentStartAngle`/`parentEndAngle`
      — its angular range, read by the next draw's `pieEmit` to build each
      entering child wedge's `flipFromArc` (a real arc confined within that
      range, at full radius) via the actual arc generator.
  */
  _pendingEnterOrigin?: {
    fx: number;
    fy: number;
    fw: number;
    fh: number;
    key?: string | number;
    parentStartAngle?: number;
    parentEndAngle?: number;
  };
  /**
      One-shot: the group id/depth being un-filtered by a Back click, armed by
      the two Back-click sites — plus the OLD (pre-render) `_bodyRect`,
      captured at the same moment, so the exiting siblings' own (frozen)
      geometry can be read as proportions of the frame they were actually
      laid out in. Resolved into `_resolvedExitTo`/`_resolvedExitToBody` (by
      finding the matching node in the *new* `_chartScene`) and cleared by
      `resolveDrillMorph`.
  */
  _pendingExitReunion?: {
    groupId: unknown;
    groupDepth: number;
    body?: {x: number; y: number; width: number; height: number};
  };
  /**
      The drill-down morph's resolved enter/exit boxes for the upcoming
      `drawScene` call, plus each one's "body" reference box (the full
      layout entering/exiting nodes' own geometry is proportional within —
      see `DrawOptions.enterFromBody`/`exitToBody`). Set by
      `resolveDrillMorph`, read and one-shot cleared by `_drawSceneToTarget`.
  */
  _resolvedEnterFrom?: TransitionRect;
  _resolvedEnterFromBody?: TransitionRect;
  _resolvedExitTo?: TransitionRect;
  _resolvedExitToBody?: TransitionRect;
  /** See `DrawOptions.instantExitKey` — the clicked node's own key, resolved from `_pendingEnterOrigin.key`. */
  _resolvedInstantExitKey?: string | number;
  /** See `DrawOptions.reunionEnterKey` — the Back click's reunion node's own key, resolved when `resolveDrillMorph` finds a match. */
  _resolvedReunionEnterKey?: string | number;
  /** See `DrawOptions.reunionEnterFrom` — the OLD (pre-Back) body rect, the full size the reunion node's former children occupied. */
  _resolvedReunionEnterFrom?: TransitionRect;
  /** See `DrawOptions.instantExitAll` — set alongside `_resolvedReunionEnterKey`, when a reunion match was found. */
  _resolvedInstantExitAll?: boolean;
  /** Cached measured size of the shared top-left controls panel (back/table-view/search). `measurement` is `topLeftControlsMarkup.ts`-internal (per-item positions); `signature` is the cache key (each contribution's html + resolved style). */
  _topLeftControlsBox?: {
    width: number;
    height: number;
    signature: string;
    measurement: unknown;
  };

  /* 8. Plot-specific (only present on Plot subclasses) */
  _xAxis?: Axis;
  _yAxis?: Axis;
  _x2Axis?: Axis;
  _y2Axis?: Axis;
  /** The x/y data keys, when set by string (Plot's default axis titles). */
  _xKey?: string;
  _yKey?: string;
  _xFunc?: (d: DataPoint, axis?: string) => number;
  _yFunc?: (d: DataPoint, axis?: string) => number;
  /** The plot area (inside the axes) in chart content space, set by the paint phase. */
  _plotArea?: {x: number; y: number; width: number; height: number};
  /** How far the x and y axes that cross the plot (`crossAt`) moved from its edges, set by the paint phase. */
  _plotCross?: {x: number; y: number};
  /** The x/y axis domains the paint phase drew (the shared tooltip's crosshair spans them). */
  _plotAxisDomains?: {x: unknown[]; y: unknown[]};
  /** While a small-multiples panel draws with shared scales: the domains and size scale every panel uses. */
  _plotFacetScales?: PlotFacetScales;
  /** Crosshair guide-line paint for the shared tooltip. */
  _crosshairConfig?: Record<string, unknown>;
  /** The chart's Tab stops inside its keyboard navigation (see `TabStopTest`). */
  _keyboardTabStop?: TabStopTest;
  /** Whether the shared tooltip's crosshair spans the whole plot area, not just the drawn domain. */
  _crosshairFullSpan?: boolean;
  /**
      The active shared-tooltip hover, if any: the snapped discrete position
      (pixel + data value), the hovered Line points to mark, and which side of
      the marks the crosshair draws on.
  */
  _sharedHoverState?: {
    mode: "shared" | "single";
    axis: "x" | "y";
    px: number;
    value: unknown;
    markers: {datum: DataPoint; x: number; y: number}[];
    layer: "back" | "front";
    /** The small-multiples panel the hover is in, by key. */
    panel?: string;
  } | null;
  /** The hovered point's axis guides and badges (`axisHover`), if any. */
  _axisHoverState?: AxisHoverState | null;
  /** True while the shared multi-series tooltip owns the tooltip. */
  _sharedHoverActive?: boolean;
  /** The tooltip's own `arrow`/`thead`/`tbody`, held while the shared tooltip replaces them. */
  _sharedTooltipSaved?: {arrow: unknown; thead: unknown; tbody: unknown};
  /** False when a chart's own tooltip rows already list a snapped mark's values, so its x/y rows are left out. */
  _tooltipAxisRows?: boolean;
  /** Axis `tickFormat`s that label ticks with something other than their values (BumpChart's series names at each rank), each with the format its axis's values take outside the axis (see `axisValue`). */
  _tickLabelFormats?: Map<unknown, (value: unknown) => string>;
  /** What an axis's tick labels follow on hover, by axis, in place of their tick values (BumpChart's rank labels follow the series they name): a `hoverMatch` for a tick, or undefined to leave it as is (see `tagHoverTicks`). */
  _tickHoverMatch?: Partial<
    Record<
      "x" | "y" | "x2" | "y2",
      (tick: unknown) => TickHoverMatch | undefined
    >
  >;
  /** A chart's own value column for the shared tooltip, in place of the continuous axis's: its title and each row's value. Undefined to use the axis's. */
  _sharedTooltipValue?: () =>
    {title: string; value: (d: DataPoint, i: number) => string} | undefined;
  /** Rows a chart adds under the shared tooltip's series, for the hovered discrete value (Dumbbell's change). */
  _sharedTooltipRows?: (value: unknown) => [string, string][];
  /** Internal size scale built in Plot's pipeline; maps `_size` → pixel radius. */
  _sizeScaleD3?: D3Scale;
  /** The radius scale the chart's layout actually drew with; the size legend paints from it. Null when nothing is sized. */
  _sizeLegendFinal?: SizeLegendScale | null;
  /** Size-legend component, rendered in the bottom-right corner panel. */
  _sizeLegendClass?: SizeLegend;
  /** The bottom-right corner panel reserved in `vizDraw` for this draw (see `bottomRightControlsMarkup.ts`). */
  _bottomRightBox?: BottomRightBox | null;
  /** Chrome being laid out for the chart's interior this pass, which claims no margin (see `pipeline/insetPlacement.ts`). */
  _insetPending?: Set<InsetKey> | null;
  /** The chrome drawn inside the chart's negative space this draw, and where. */
  _insetPlacement?: InsetPlacement | null;
  /** The discrete axis a Plot inferred from text values this draw, used when `discrete` is unset (read through `vizDiscrete`). */
  _discrete?: string;
  /** Per-axis "is this axis time-valued" flags, set by `formatPlotData`. */
  _xTime?: boolean;
  _x2Time?: boolean;
  _yTime?: boolean;
  _y2Time?: boolean;
  /** The baseline a Plot's bars and areas grow from this draw when the chart sets none (see `Plot/plotShapes.ts`). */
  _shapeBaseline?: number;
  /** The `baseline` the user set: one end of the value axis's domain, like `yDomain([n])` (see `Plot/baselineDomain.ts`). */
  _userBaseline?: number;
  _stackOffset?: (series: number[][][], order: number[]) => void;
  /** d3-stack order: an accessor, or an explicit array of series keys. */
  _stackOrder?: ((series: number[][][]) => number[]) | unknown[];
  /** With `stackNeutral`, each stack key's place along the scale (see `Plot/stackNeutral.ts`), which the shared tooltip lists rows in. */
  _stackNeutralRanks?: Map<string, number>;
  /** The series of the last stacked draw in reading order, which the default legend follows (see `Plot/stackLegendOrder.ts`). */
  _stackLegendOrder?: string[];
  /** The `confidence` bounds as `[lower, upper]` accessors (either may be `false`), or `false` when off. */
  _confidence?:
    [ConfidenceAccessor | false, ConfidenceAccessor | false] | false;
  /** Every `confidence` band, outermost first; `_confidence` holds the first band's pair. */
  _confidenceBands?: ConfidenceBand[];
  /** A `{x, y}` `confidence` setting's bounds by axis (see `Plot/confidenceAxes.ts`), or null. */
  _confidenceAxes?: ConfidenceAxes | null;
  /** The bounds along the axis `_confidence` doesn't bound, from a `{x, y}` setting; `false` when none. */
  _confidenceCross?:
    [ConfidenceAccessor | false, ConfidenceAccessor | false] | false;
  _lineMarkers?: boolean;
  _groupPadding?: number;
  _annotations?: Record<string, unknown>[];
  /**
      Reference lines a chart draws on a Plot of its own, after the user's
      `referenceLines` (e.g. Pareto's 80% line), as `referenceLines` entries.
  */
  _plotReferenceLines?: () => Record<string, unknown>[];
  /**
      Whether the discrete axis plots every period of `time` through
      values of its own (a CyclePlot's cycles), so the timeline starts on
      every period, as it does when the axis plots the `time` values.
  */
  _timeOnDiscrete?: boolean;
  /**
      A chart's own text for an axis's value in a hovered row's tooltip
      (a CyclePlot's dates, which its x axis places by cycle), undefined to
      format the axis value, or null to leave the row out of a single-mark
      tooltip (whose title already shows it).
  */
  _tooltipAxisLabel?: (
    axis: "x" | "y",
    d: DataPoint,
    i: number,
  ) => string | null | undefined;
  _axisPersist?: boolean;
  _labelConnectorConfig?: Record<string, unknown>;
  _lineMarkerConfig?: Record<string, unknown>;
  _confidenceConfig?: Record<string, unknown>;
  /** The `trendLine` setting: a regression type, `true` (linear), or `false`. */
  _trendLine?: TrendLineType;
  _trendLineConfig?: Record<string, unknown>;
  /** The trend lines fit by `computePlotTrendFits` for the current draw. */
  _trendFits?: TrendFit[];
  /** The swarm resolved by `formatPlotData` for the current draw, or null when off. */
  _swarm?: SwarmState | null;
  /** Places a swarm's circles in place of Plot's packing (DotPlot's stacks; see `swarmPlacements`). */
  _swarmPlacements?: (
    viz: VizInstance,
    inputs: SwarmPaintInputs,
  ) => Map<DataPoint, SwarmPlacement>;
  _discreteCutoff?: number;
  /** Per-datum `[start, end]` along the discrete axis; makes that axis continuous (see Plot/discreteSpan.ts). */
  _discreteExtent?: (d: DataPoint) => [number, number];
  /** The `barWidth` layout of the current draw: each bar's span along the discrete axis (see Plot/barWidth.ts). */
  _barSpans?: BarSpanLayout;
  /** The series part of a stacked row's stack group; by default every groupBy level above the leaf. */
  _stackGroup?: (d: DataPoint, i: number) => string;
  /** Extra room (px) reserved above a Plot's chart area, inside its margins. */
  _plotInsetTop?: number;
  /** The marginal strips a Plot draws this render, and the room they take (see `Plot/marginalLayout.ts`). */
  _plotMarginals?: MarginalLayout | null;
  /** The rows a Plot's bracket annotations take outside its plot area this render (see `features/bracketLayout.ts`). */
  _plotBrackets?: BracketPlan | null;
  /** Which sides a small-multiples panel draws its brackets on, while one draws: a side set `false` is left to the grid's outer edge. */
  _facetBrackets?: Partial<Record<BracketSide, boolean>>;
  /** The rows `outlier` flags this render, keyed by source row (see `Plot/outlierDetect.ts`). */
  _plotOutliers?: Map<DataPoint, PlotOutlier>;
  /**
      Room (px) a chart reserves at the bottom of a Plot's area, between the
      value axis's range and the x axis, given the area's height. The plot
      area (hover, zoom clip) takes it in.
  */
  _plotInsetBottom?: (plotHeight: number) => number;
  /** The least room (px) a chart needs left of a Plot's area, for its own axis there. */
  _plotMinLeft?: () => number;
  /** Axis config a chart supplies beneath the user's `xConfig`/`yConfig`. */
  _plotAxisDefaults?: {
    x?: Record<string, unknown>;
    y?: Record<string, unknown>;
  };
  /**
      Values a chart adds to an axis's values, given the plotted rows and the
      axis (`"x"`, `"x2"`, `"y"`, or `"y2"`), so its domain covers marks that
      reach past each row's own value (e.g. BoxWhisker's precomputed whiskers
      and outliers).
  */
  _plotAxisValues?: (
    rows: Record<string, unknown>[],
    axis: string,
  ) => unknown[];
  /**
      The rows that place an axis's values, given the plotted rows and the
      axis (`"x"`, `"x2"`, `"y"`, or `"y2"`): a chart can leave out rows its
      marks don't draw, or add rows at values they reach (e.g. BoxWhisker's
      hidden outliers and the whisker ends past what remains).
  */
  _plotAxisRows?: (
    rows: Record<string, unknown>[],
    axis: string,
  ) => Record<string, unknown>[];
  /** Per-chart overrides of Plot's shape emitters, by shape key (see `emitShape`). */
  _plotShapeEmitters?: Record<string, ShapeEmitter>;
  /**
      The color a mark draws a datum in where that differs along the mark (a
      line colored by its values, see `Plot/valueColors.ts`), for swatches and
      hover markers; undefined for the mark's own paint. Set each paint.
  */
  _datumColor?: (datum: unknown) => string | undefined;
  /** A legend entry's fill in place of `fill`, its marks' color (see `Plot/valueColorsScene.ts`). */
  _legendSwatchFill?: (d: DataPoint, i: number, fill: string) => string;
  /**
      Row shapes a chart draws as circles sized by `size` (e.g. Lollipop's
      Bar rows, drawn as stems with Circle heads), so Plot's size legend keys
      them like Circle rows. `["Circle"]` when unset.
  */
  _plotCircleShapes?: string[];
  /**
      For charts whose marks read as one per category (Lollipop, Dumbbell):
      builds the hover predicate Plot's snapped hover sets for the hovered
      column, from the rows of the column's marks. When unset, only a
      stacked bar column highlights.
  */
  _plotColumnHighlight?: (
    rows: Set<DataPoint>,
  ) => (d: DataPoint, i: number) => boolean;
  /** Scene nodes a chart draws beneath a Plot's shapes, given those shapes' nodes and the axis position functions. */
  _plotUnderlay?: (
    shapes: SceneNode[],
    x: (v: unknown) => number,
    y: (v: unknown) => number,
  ) => SceneNode[];
  /**
      Whether a stacked Plot stamps each row with its share of its stack
      (`share` / `__d3plusShare`), which feeds the share label line and the
      Share tooltip row; on unless `false`. A chart whose stacks hold one
      bar apiece (Waterfall) turns it off, since every share would be 1.
  */
  _stackShares?: boolean;
  _buffer?: Record<string, unknown>;

  /* 9. Feature/component class references */
  _legendClass?: Legend;
  _colorScaleClass?: ColorScale;
  _timelineClass?: Timeline;
  _titleClass?: TextBox;
  _subtitleClass?: TextBox;
  _messageClass?: Message;
  _tooltipClass?: Tooltip;
  _legendDepth?: number;
  /** The color category each legend entry stands for, when the legend is labelled by color rather than groupBy. */
  _legendCategories?: WeakMap<DataPoint, string>;
  /** The legend setting the chart starts with, which along labels may hide (see `Plot/alongLegend.ts`). */
  _defaultLegend?: unknown;
  /** Whether this draw hides the default legend for along labels. */
  _alongLegendHide?: boolean;
  /** This draw's along label counts (see `Plot/alongLegend.ts`). */
  _alongStats?: {series: number; requested: number; placed: number};
  _colorScalePosition?: (config: VizInstance) => string | false;
  _colorScale?: false | string | ((d: DataPoint, i: number) => string);
  /** False when the chart's tooltip already shows its colorScale value (see `ChartDefinition.colorScaleTooltip`). */
  _colorScaleTooltip?: boolean;
  _timeline?: boolean;
  _total?: boolean | ((d: DataPoint[], i: number) => number);

  /* 10. DOM + interaction */
  _container?: D3Selection;
  /**
      Element d3-zoom binds to. Defaults to `_container` (the compute svg); the
      Canvas backend points it at the <canvas> so pan/zoom and pointer picking
      share one interaction surface.
  */
  _zoomEventTarget?: D3Selection;
  _zoomGroup?: D3Selection;
  _tileGroup?: D3Selection;
  // Opaque d3 instances (d3-tile generator, d3-zoom behavior + brush); their
  // generic types add no value at this contract boundary.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _tileGen?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _zoomBehavior?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _zoomBrush?: any;
  _zoomSet?: boolean;
  /** Whether a Geomap's themed basemap resolved dark on the latest draw. */
  _basemapDark?: boolean;
  /** The chart's theme, resolved on its latest draw (see `applyVizTheme`). */
  _theme?: ResolvedTheme;
  /** The `colorDefaults` entries the user set, which win over the theme's (see `signalColor`). */
  _ownColorDefaults?: Partial<ColorDefaults>;
  /** Stops the `"auto"` theme's page watcher, while one is installed. */
  _themeWatch?: () => void;
  /** The attribution d3plus last set from the tile URL (vs. a user-set one). */
  _tileAttribution?: string | false;
  /** Whether a compact (ⓘ) attribution was clicked open. */
  _attributionPinned?: boolean;
  _zoomToBounds?: (bounds: number[][] | null, duration?: number) => void;
  _renderTiles?: (transform?: ZoomTransform, duration?: number) => void;
  /**
      Geomap only: the static (identity-transform) basemap tile list — URLs and
      projection-pixel positions — used by @d3plus/ssr to fetch + inline tiles.
  */
  _computeTileList?: () => Array<{
    key: string;
    url: string;
    x: number;
    y: number;
    size: number;
  }>;
  /** Set by @d3plus/ssr: emit ocean/tiles into the scene for a complete server render. */
  _ssr?: boolean;
  /** Set by @d3plus/ssr: pre-fetched basemap tiles keyed by `${x}-${y}-${z}` → data URI. */
  _ssrTiles?: Map<string, string>;
  _wirePlotShapeEvents?: (
    shape: Shape,
    shapeKey: string,
    events: string[],
  ) => void;

  /* 11. Identity */
  _uuid: string;

  /* Pipeline shims (these are class methods on chart instances) */
  _preDraw(): void;
  _draw(callback?: () => void): void;
  /** Plot's paint phase: builds `_chartScene` from the measured context. */
  _paint?(pCtx: PlotPaintContext): VizInstance;
  _drawSceneToTarget(durationOverride?: number): void;
  /** Tears the chart down (see `Viz.destroy`). */
  destroy(): unknown;
  /** Whether a painted node is a point mark nearest-point hover resolves to (see `hoverDistance`). */
  _pointMark?(node: SceneNode): boolean;
  /** Whether a box or lasso selection can pick a scene node (see `ChartDefinition.selectMark`). */
  _selectMark?(node: SceneNode): boolean;
  /** Nearest-point hover's cached diagrams and resolved mark (see `nearestHover.ts`). */
  _nearestHover?: NearestHoverState;
  /** Routes a renderer pointer event (or a replayed one) to the chart's handlers. */
  _routeSceneEvent?(event: SceneEvent): void;
  /** Routes an event over a mark or legend entry (or leaving one) to the chart's handlers, without the pointer tracking over the chart's surface. */
  _dispatchPick?(event: SceneEvent): void;
  _scheduleSceneRepaint(): void;
  _sceneRepaintRAF?: number;
  _thresholdLegend?(legendData: DataPoint[]): DataPoint[];
  _thresholdFunction?(
    data: DataPoint[],
    tree?: unknown,
    all?: DataPoint[],
  ): DataPoint[];
  /** The chart's size-legend radius scale, estimated before layout for the given chart area (see `ChartDefinition.sizeLegendScale`). */
  _sizeLegendScale?(available: {
    width: number;
    height: number;
  }): SizeLegendScale | null;
  /** The region chart chrome may be drawn inside, with the chart's marks as obstacles (see `ChartDefinition.insetRegion`). */
  _insetRegion?(): InsetRegion | null;
  /** The table view's rows in place of the chart's data (see `ChartDefinition.tableData`). */
  _tableData?(): DataPoint[] | null;
  /** The rows the timeline reads its periods from, when not the data (see `ChartDefinition.timeRows`). */
  _timeRows?(): DataPoint[] | undefined;
  /** The shape a colorScale row draws as (see `ChartDefinition.colorScaleShape`). */
  _colorScaleShape?(d: DataPoint, i: number): string;
  /** The `groupBy` level a shape's row stands for (see `ChartDefinition.shapeDepth`). */
  _shapeDepth?(d: DataPoint): number | undefined;
  /** The chart's small-multiple hooks (see `ChartDefinition.facet`). */
  _facetHooks?(): FacetHooks;
  toScene?(): SceneNode;
  config?(_?: D3plusConfig): D3plusConfig | this;
  active?(_?: unknown): unknown;
  hover?(_?: unknown): unknown;
  highlight?(_?: unknown): unknown;
  /* Fluent accessors invoked imperatively by features/pipeline (installFluent). */
  timeFilter?(_?: ((d: DataPoint, i: number) => boolean) | false): VizInstance;
  render?(callback?: () => void): VizInstance;
}
