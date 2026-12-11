/**
    `ChartDefinition` — charts as *values*, not classes.

    A chart in v4 is the def value `{name, fields?, ctx?, layoutStage?, emit,
    chartTransform?, decorateScene?, setup?, thresholdFunction?}`. Each
    chart's def lives next to its applyLayout + emit in `./<ChartName>/`;
    `makeChart(def, Base?)` produces the chart class from the def.
*/

import type {DataPoint} from "@d3plus/data";
import type {Scene, SceneNode} from "@d3plus/render";

import type {FacetHooks} from "../facet/facetConfig.js";
import type {InsetRegion} from "../features/insetState.js";
import type {ChartView} from "../features/sceneAnnotations.js";
import type {TransformStage, VizContext} from "../pipeline/stages.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {SizeLegendScale} from "../../components/SizeLegend/sizeLegendLayout.js";

interface ChartDefinitionBase {
  /** Stable name for tagging and class generation. */
  name: string;
  /** Chart-internal scratch seeded onto `viz.ctx.<key>` at construction. */
  ctx?: Record<string, unknown>;
  /**
      Scalar defaults seeded onto `viz._<key>` at construction. Defs that
      need instance slots keep them here; user-facing values otherwise go
      in `fields[].default` and chart-internal scratch in `ctx`.
  */
  defaults?: Record<string, unknown>;
  /** Fluent accessor declarations; `makeChart` installs each as `viz.<key>()`. */
  fields?: import("../../fluent.js").ConfigField[];
  /**
      Chart-specific layout stage run in `_draw` after the shared chart-shell
      prep (`vizPreDraw`). If absent, `makeChart` doesn't invoke
      `runChartDraw` — the chart relies on its parent's `_draw` only.
  */
  layoutStage?: TransformStage;
  /**
      Optional size-legend scale, called before layout so the bottom-right
      corner panel can reserve room: the value → pixel-radius scale the chart
      will draw with, for a chart area of `available` px (the area before the
      legend's own reservation, so any area-dependent radius only shrinks
      from here). Return null when nothing is sized. The chart's layout
      stores the scale it actually drew with on `viz._sizeLegendFinal`, which
      is what the legend paints.
  */
  sizeLegendScale?: (
    viz: VizInstance,
    available: {width: number; height: number},
  ) => SizeLegendScale | null;
  /**
      Optional region for drawing chart chrome (the size legend, legend, or
      colorScale) inside the chart's negative space, called after layout:
      the area chrome may occupy plus the boxes of the chart's marks, in
      surface coordinates (see `sceneInsetRegion`). Return null when the
      chart has no room to offer.
  */
  insetRegion?: (viz: VizInstance) => InsetRegion | null;
  /**
      Optional rows for the table view, in place of the chart's data: for a
      chart whose marks come from more than its data (ArcDiagram's nodes and
      links). Return null to show the data.
  */
  tableData?: (viz: VizInstance) => DataPoint[] | null;
  /**
      Optional rows whose `time` values the timeline lists and the starting
      period is picked from, in place of the chart's data: for a chart whose
      marks also come from rows outside it that carry a time (Network's
      `nodes` and `links`).
  */
  timeRows?: (viz: VizInstance) => DataPoint[];
  /**
      Optional shape a colorScale row draws as, when it isn't the row's
      `shape`: the `shapeConfig` key the colorScale's bucket swatches take
      their stroke and opacity from (a Geomap row drawn as a topojson Path).
  */
  colorScaleShape?: (viz: VizInstance, d: DataPoint, i: number) => string;
  /**
      Optional test for which painted scene nodes are point marks, the marks
      nearest-point hover (`hoverDistance`) resolves the pointer to (see
      `isPointShape`). Without one, the base chart's applies (none for a
      data-driven chart; Circle and Rect shapes for the Plot family).
  */
  pointMark?: (viz: VizInstance, node: SceneNode) => boolean;
  /**
      Optional test for the data marks a box or lasso selection picks (see
      `selectMode`), for a chart whose scene holds marks that aren't its
      rows (a Network's links). Without one, every data mark is selectable.
  */
  selectMark?: (viz: VizInstance, node: SceneNode) => boolean;
  /**
      Optional `groupBy` level a shape's row stands for, for a chart that
      draws several levels at once (a Sunburst's rings). The `tooltip`
      accessor receives it as `depth` (see `tooltipLevels`). Return undefined
      for a row at the level the chart draws.
  */
  shapeDepth?: (viz: VizInstance, d: DataPoint) => number | undefined;
  /**
      Optional small-multiples hooks (see `facet/facetConfig.ts`): the panel
      aspect the chart reads best at, and for charts with scales, how panels
      share them. A chart without any still draws as small multiples, each
      panel drawn the way the whole chart is.
  */
  facet?: FacetHooks;
  /**
      Optional pure threshold algorithm (replaces the base chart's
      `_thresholdFunction`): returns the drawn rows `data` with small items
      bucketed. `all` holds every row they were drawn from, legend-hidden
      ones included. The legend's rows run through it too, so the legend
      shows the bucket rather than the items it holds.
  */
  thresholdFunction?: (
    viz: VizInstance,
    data: unknown[],
    all?: unknown[],
  ) => unknown[];
  /**
      Optional chart-specific `_chartTransform` builder. Receives the viz
      after the layout stage runs; returns the transform applied to the
      chart scene. Default: margin-origin translation.
  */
  chartTransform?: (
    viz: VizInstance,
  ) => import("@d3plus/render").Transform | undefined;
  /**
      Optional fixed clip region for the chart-cells group (a window in absolute
      scene coordinates that the chart content is clipped to). Geomap uses this to
      contain projected geography within the map rectangle so it can't spill under
      the legend/timeline; the clip stays put while pan/zoom moves content beneath
      it. The chart-cells group is untransformed (`chartTransform` applies to a
      group inside it), so the clip is in surface coordinates. Zoomable charts
      without one are clipped to the chart area.
  */
  chartClip?: (
    viz: VizInstance,
  ) => import("@d3plus/render").ClipShape | undefined;
  /**
      Optional chart-specific "local body rect" — the box the drill-down morph
      transition (`enterFrom`/`exitTo`) measures its fractions against. Read
      directly off `def` by `runChartDraw` (same pattern as `chartClip`), after
      the layout stage runs. Default: the margin-adjusted chart area at local
      origin (0,0), i.e. `{x: 0, y: 0, ...chartBounds(viz)}` — correct for any
      chart whose emitted nodes sit inside the `chartTransform`-wrapped body
      group at that same local origin (Treemap; Pack overrides this, since its
      body is a diameter-sized square, not the full chart area).
  */
  chartBodyRect?: (viz: VizInstance) => {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /**
      Optional pass over the chart's finished scene, run each time the chart
      builds it (`toScene()`): after the chart cells, components, and feature
      panels are composed, on every paint — the first render, redraws, and
      the repaints that skip layout (hover and active restyles, zoom and pan,
      table-view toggles), with either renderer. Returns the scene to paint.

      With small multiples it runs once, on the composed scene holding every
      panel; per-panel nodes belong in `facet.scene` instead. When
      `makeChart` specializes another chart class, each def's hook runs once
      per build, the base chart's first.

      It runs on every hover frame, so keep it cheap and free of layout
      work, and return the same `scene` object when it changes nothing.
  */
  decorateScene?: (viz: VizInstance, scene: Scene) => Scene;
  /**
      Nodes drawn over the chart's marks in the chart's own pixels, outside
      its zoom group: laid out for each view (the chart, or each
      small-multiples panel) with the transforms that place its marks, so
      they follow a zoom or pan at their own size. Runs again when the scene
      or the view changes, not on the repaints between. Its nodes draw
      under the chart's annotations, which keep clear of them.
  */
  overlay?: (viz: VizInstance, views: ChartView[]) => SceneNode[];
  /**
      `false` when the chart's tooltip already shows its colorScale value
      (Calendar's "Value" row, Hexbin's measure), so shape tooltips don't
      add the colorScale's value rows (see `colorScaleTooltipRows`).
  */
  colorScaleTooltip?: false;
  /**
      Imperative per-instance setup hook — runs once after `applyDefinition`
      seeds the chart. Use for event handler overrides and shadowed methods
      that don't fit the declarative `fields`/`ctx` surface.
  */
  setup?: (viz: VizInstance) => void;
}

/**
    A data-driven chart's emit: a pure function from a chart context (with
    optional laid-out `shapeData`) to the scene nodes for one frame.
*/
export type ChartEmit = (
  ctx: VizContext & {shapeData?: DataPoint[]},
) => SceneNode[];

/** Data-driven chart: `emit(ctx)` produces the scene nodes. */
export interface DataDrivenChartDefinition extends ChartDefinitionBase {
  paintDriven?: false;
  emit: ChartEmit;
}

/**
    Paint-driven chart: `Plot._paint` populates `viz._chartScene` by calling
    `plotPaint`, which builds the scene from the paint context assembled in
    `drawPlot`. There is no `emit` step — `runChartDraw` refuses to drive
    paint-driven defs (see runChartDraw.ts), so the scene is produced entirely
    inside the Plot draw flow.
*/
export interface PaintDrivenChartDefinition extends ChartDefinitionBase {
  paintDriven: true;
}

/** Discriminated union; use `isPaintDriven` to narrow. */
export type ChartDefinition =
  DataDrivenChartDefinition | PaintDrivenChartDefinition;

/** Type guard for the paint-driven variant. */
export function isPaintDriven(
  def: ChartDefinition,
): def is PaintDrivenChartDefinition {
  return def.paintDriven === true;
}
