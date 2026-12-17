import {date, getSize} from "@d3plus/dom";

import {computeTrailCatchup} from "./trailCatchup.js";
import type {DataPoint} from "@d3plus/data";
import {CanvasRenderer, SvgRenderer} from "@d3plus/render";
import type {PickResult, Scene, SceneEvent, SceneNode} from "@d3plus/render";

import VizBase from "./VizBase.js";
import type {ColorScale, Legend, Timeline} from "../../components/index.js";
import type {SizeLegendScale} from "../../components/SizeLegend/sizeLegendLayout.js";
import {
  applyColorScaleBucketOpacity,
  applyInteractionOpacity,
  applyLegendOpacity,
} from "./interactionOpacity.js";
import {chartAreaRect} from "../features/chartGeometry.js";
import {insetComponentScene} from "../features/insetState.js";
import type {InsetKey, InsetRegion} from "../features/insetState.js";
import {
  applyZoomPointerEvents,
  bindCanvasZoom,
} from "../drawSteps/zoomControls.js";
import {initVizDefaults} from "./vizDefaults.js";
import type {FacetHooks} from "../facet/facetConfig.js";
import {facetPanelAt, withFacetPanel} from "../facet/facetPanel.js";
import {vizRender} from "./vizRender.js";
import {vizDestroy} from "./vizDestroy.js";
import {motionReduced} from "./reducedMotion.js";
import {vizDraw} from "../pipeline/vizDraw.js";
import {vizPreDraw} from "../pipeline/vizPreDraw.js";
import type {VizInstance} from "./vizTypes.js";
import {handlerDatum, shapeClassTargets} from "./shapeClassTargets.js";
import {reportHandlerError} from "./reportHandlerError.js";
import {vizClassNameTargets} from "./vizClassName.js";
import {highContrastText, themeBackground} from "./vizTheme.js";
import {chartCellsNode} from "./chartOverlay.js";
import {applyClassName, withRootClasses} from "../../utils/className.js";
import {targetLegendMarkup} from "../features/legendExport.js";
import {handleAxisTooltip} from "../features/axisTooltip.js";
import {axisTooltipTarget} from "../../components/Axis/axisTooltipTargets.js";
import {
  handleColorScaleHover,
  handleSwatchLabelHover,
} from "../features/colorScaleHover.js";
import {appendFocusRing, syncKeyboardNav} from "./keyboardNav.js";
import {mountTargetFor} from "./mountTarget.js";
import {resetCursor} from "./setCursor.js";
import {leaveMark, syncHoverBand} from "./hoverBand.js";
import {routePointerEvent} from "./nearestHover.js";
import {nearestHoverSurface} from "./nearestHoverSurface.js";
import {selectClick} from "../drawSteps/selectActions.js";
import {chartWidth, placeCanvas, setLetterbox} from "./letterbox.js";
import {ratioSize} from "./sizeRatio.js";
import {applyForcedColors} from "./forcedColors.js";
import {
  legendTargetElement,
  paintLegendTarget,
  tagInteractionGroup,
} from "../features/legendTarget.js";

/** The interaction groups of chart chrome, whose nodes are not chart shapes. */
const chromeGroups = new Set(["axis", "timeline", "trend", "marginal"]);

/**
    The base class every d3plus chart extends. Owns the shared configuration surface (data, groupBy, size and color accessors, title, legend, tooltip, timeline, zoom, table view) and the render lifecycle that each chart type's definition plugs its layout into. Not used directly; see the chart classes (BarChart, Treemap, …).
*/
export default class Viz extends VizBase {
  static readonly _displayName: string = "Viz";
  /**
      Invoked when creating a new class instance, and sets any default parameters.
      @private
  */
  constructor() {
    super();
    initVizDefaults(this);
    this._constructed(new.target, Viz);
  }

  /**
   Called by draw before anything is drawn. Formats the data and performs preparations for draw.
   @private
   */
  _preDraw(): void {
    vizPreDraw(this as unknown as VizInstance);
  }

  /**
      Composes a backend-agnostic scene graph from the shapes/features produced
      by the most recent render. Combines:
      - `_chartScene` (cells from `chartDef.emit`, or `Plot._paint` for the
        paint-driven Plot family) wrapped in viz-chart-cells
      - chart-level components (Legend/ColorScale/Timeline) via their toScene
      - `_featurePanels` (from FeatureModule layouts) wrapped in viz-features
  */
  toScene(): Scene {
    const viz = this as unknown as VizInstance;
    const children: SceneNode[] = themeBackground(this);
    // Chart cells stashed on _chartScene — via `chartDef.emit(ctx)` for
    // data-driven charts, or `Plot._paint` for the paint-driven Plot family.
    // Wraps in three groups:
    //   viz-chart-cells (clip window, untransformed)
    //     viz-zoom (zoom transform — pan/scale from d3-zoom)
    //       viz-chart-body (chart-positioning transform)
    //         … chart scene children
    // This lets zoom apply to the chart content WITHOUT moving legend/
    // title/total/etc. (which live in sibling viz-* groups, not under
    // viz-chart-cells). The zoom transform sits above the chart transform so
    // it lives in the same surface space d3-zoom measures the pointer in —
    // a wheel zoom stays anchored under the cursor regardless of margins or
    // a chart's own centering transform (Pie, Radar, …).
    if (this._chartScene && this._chartScene.length) {
      const sliced = applyInteractionOpacity(this._chartScene, viz);
      // Always emit the viz-zoom group (identity transform when no zoom is
      // active) so its key is stable across the first zoom. Otherwise the first
      // zoom adds a brand-new group → the renderer treats the chart cells as
      // exit+enter (teardown/rebuild) instead of tweening the group transform,
      // so the zoom snaps in instead of animating.
      const zoomNode = [
        {
          type: "group" as const,
          key: "viz-zoom",
          transform: this._zoomTransform ?? {x: 0, y: 0, scale: 1},
          children: [
            {
              type: "group" as const,
              key: "viz-chart-body",
              ...(this._chartTransform
                ? {transform: this._chartTransform}
                : {}),
              children: sliced,
            },
          ],
        },
      ];
      // Fixed clip window (e.g. Geomap's map rect): stays put in scene space
      // while the viz-zoom child transform pans/scales content beneath it.
      // Any zoomable chart without its own clip is clipped to the chart area,
      // so zoomed content can't spill over the legend/title/timeline.
      const clip =
        this._chartClip ??
        (this.schema.zoom && this._margin ? chartAreaRect(viz) : undefined);
      // Annotations and overlays sit beside the zoom group, unscaled.
      children.push(chartCellsNode(viz, zoomNode, clip));
    }
    // Chart-level components that have their own toScene.
    const components: [string, Legend | ColorScale | Timeline | undefined][] = [
      ["legend", this._legendClass],
      ["colorScale", this._colorScaleClass],
      ["timeline", this._timelineClass],
    ];
    // A legend drawn in another element (`legendTarget`) paints there.
    const external = legendTargetElement(viz);
    for (const [name, comp] of components) {
      if (name === "legend" && external) continue;
      if (
        comp &&
        typeof comp.toScene === "function" &&
        comp._select &&
        typeof comp._select.node === "function" &&
        comp._select.node()
      ) {
        let compScene: SceneNode = comp.toScene();
        // Tag the legend subtree so its swatches route to legend handlers via
        // the node stamp (renderer-independent), not just SVG DOM ancestry.
        if (name === "legend") {
          tagInteractionGroup(compScene, "legend");
          // Hovering a legend swatch dims the others, like the chart marks:
          // run the legend subtree through the same interaction-opacity pass
          // (a no-op when no hover/active predicate is set), where an entry
          // stays lit while a lit chart mark belongs to it.
          compScene = applyLegendOpacity(compScene, viz);
        }
        // Hovering a colorScale swatch (or a data shape) dims the sibling
        // swatches by bucket color — leaving the colorScale title/axis/gradient
        // untouched. Not tagged "legend": colorScale swatches keep the shape
        // event path (range-based tooltip + hover), unlike groupBy legend items.
        else if (name === "colorScale") {
          compScene = applyColorScaleBucketOpacity([compScene], viz)[0];
        }
        // Tag the timeline subtree so its ticks/labels are exempt from shape
        // tooltips and hover/active dimming (it's chrome, not data marks).
        else if (name === "timeline")
          tagInteractionGroup(compScene, "timeline");
        children.push({
          type: "group",
          key: `viz-${name}`,
          children:
            name === "timeline"
              ? [compScene]
              : insetComponentScene(
                  viz,
                  name as InsetKey,
                  compScene,
                  (comp as Legend | ColorScale).outerBounds(),
                ),
        });
      }
    }
    // E2: FeatureModule.layout() panels (title/subtitle/total, plus the
    // zoom/top-left-controls/attribution overlays appended post-draw).
    if (this._featurePanels && this._featurePanels.length) {
      children.push({
        type: "group",
        key: "viz-features",
        children: this._featurePanels,
      });
    }
    // Keyboard navigation's focus ring, above everything else.
    appendFocusRing(viz, children);
    return highContrastText(viz, {
      width: chartWidth(this),
      height: this.schema.height,
      root: {type: "group", key: "viz-root", children},
    });
  }

  /**
      Called by render once all checks are passed.
      @private
  */
  _draw(): void {
    vizDraw(this as unknown as VizInstance);
  }

  /**
      The chart's size-legend radius scale (see `ChartDefinition.sizeLegendScale`).
      Charts that size marks override this; the base chart sizes nothing.
      @private
  */
  _sizeLegendScale(_available: {
    width: number;
    height: number;
  }): SizeLegendScale | null {
    return null;
  }

  /**
      The region chart chrome may be drawn inside, with the chart's mark boxes
      as obstacles (see `ChartDefinition.insetRegion`). Charts that leave
      negative space override this; the base chart offers none.
      @private
  */
  _insetRegion(): InsetRegion | null {
    return null;
  }

  /**
      The table view's rows, when the chart shows more than its data (see
      `ChartDefinition.tableData`). The base chart shows its data.
      @private
  */
  _tableData(): DataPoint[] | null {
    return null;
  }

  /**
      The shape a colorScale row draws as (see
      `ChartDefinition.colorScaleShape`): the row's `shape`, unless the chart
      draws it as something else.
      @private
  */
  _colorScaleShape(d: DataPoint, i: number): string {
    return this.schema.shape(d, i) as string;
  }

  /**
   * Applies the threshold algorithm according to the type of chart used.
   * @param {Array} data The data to process.
   * @param {Array} all Every row `data` was drawn from, legend-hidden ones included.
   * @private
   */
  _thresholdFunction(
    data: DataPoint[],
    _tree?: unknown,
    _all?: DataPoint[],
  ): DataPoint[] {
    return data;
  }

  /**
   * The legend rows with the chart's threshold bucket folded in, so the
   * legend shows the bucket rather than the items it holds.
   * @param {Array} legendData Every legend row, legend-hidden ones included.
   * @private
   */
  _thresholdLegend(legendData: DataPoint[]): DataPoint[] {
    return legendData;
  }

  /**
   * Detects width and height and sets SVG properties
   * @private
   */
  _setSVGSize(width?: number, height?: number): void {
    let [w, h] =
      width && height
        ? [width, height]
        : getSize(this._select.node().parentNode);
    w! -= parseFloat(this._select.style("border-left-width"));
    w! -= parseFloat(this._select.style("border-right-width"));
    h! -= parseFloat(this._select.style("border-top-width"));
    h! -= parseFloat(this._select.style("border-bottom-width"));
    // A `sizeRatio` sets a measured height from the chart's width, kept
    // inside its container; a letterbox narrows only the width it draws at.
    const frame = this._autoWidth ? w : this.schema.width;
    const ratio = this._autoHeight
      ? ratioSize(this, this.schema.sizeRatio, frame)
      : undefined;
    if (ratio !== undefined) h = ratio.height;

    const drawn = chartWidth(this);
    if (this._autoWidth) this._measuredWidth = w;
    if (this._autoHeight) this._measuredHeight = h;
    if (this._autoWidth && this.schema.width !== w) this.width(w);
    setLetterbox(this, ratio?.width, this.schema.width);
    if (chartWidth(this) !== drawn)
      this._select
        .style("width", `${chartWidth(this)}px`)
        .attr("width", `${chartWidth(this)}px`);
    if (this._autoHeight && this.schema.height !== h) {
      this.height(h);
      this._select
        .style("height", `${this.schema.height}px`)
        .attr("height", `${this.schema.height}px`);
    }
  }

  /**
      Draws the visualization given the specified configuration. An error thrown while the chart draws (by an accessor in its config, say) is logged with `console.error`, and the chart keeps what it last painted.
    @param callback Optional callback invoked after rendering completes. It also runs after every later redraw that doesn't pass a callback of its own, including the ones the chart starts itself (legend clicks, resizes, reloading after scrolling back into view), so it can redraw anything it adds to the chart. It still runs when the draw throws.
  */
  render(callback?: () => void): this {
    return vizRender(this, callback) as this;
  }

  /**
      Serializes the most recently rendered output to an SVG string. Returns
      `""` if the chart has not been rendered yet. Both backends support this:
      the SVG backend returns its live `<svg>`, the canvas backend re-renders the
      retained scene through a throwaway SVG backend. Its root element carries
      the chart's `className`. A legend drawn in a `legendTarget` element is
      composed back in, on the side its `legendPosition` names. Primarily
      used for server-side rendering (see `@d3plus/ssr`).
  */
  toSVGString(): string {
    const markup =
      targetLegendMarkup(this as unknown as VizInstance) ??
      this._sceneRenderer?.toSVGString?.() ??
      "";
    return withRootClasses(markup, this.schema.className);
  }

  /**
      Returns the underlying canvas element of the most recent render when the
      canvas backend is active (`renderer("canvas")`), or `undefined` otherwise.
      Server-side callers cast this to their native canvas to encode a raster
      (see `@d3plus/ssr`).
  */
  toCanvas(): unknown {
    return this._renderer === "canvas"
      ? this._sceneRenderer?.toCanvas?.()
      : undefined;
  }

  /**
      Selects which @d3plus/render backend paints the visible output.
      `"svg"` = SvgRenderer (default), `"canvas"` = CanvasRenderer.
      Boolean arguments both normalize to `"svg"`.
  */
  renderer(): "svg" | "canvas";
  renderer(_: "svg" | "canvas" | true | false): this;
  renderer(_?: "svg" | "canvas" | true | false): "svg" | "canvas" | this {
    if (!arguments.length) return this._renderer;
    this._renderer = _ === "canvas" ? "canvas" : "svg";
    return this;
  }

  /**
      Renders this chart through the @d3plus/render pluggable backends. Called
      automatically by `render()`. The compute pass draws into `this._select`
      (an auto-created svg INSIDE the user's target div) — that svg is the
      off-stage detached compute svg. SvgRenderer mounts to the user's target
      div (the parent), as a sibling to the detached compute svg. The compute
      svg's children get cleared so only the scene output is visible.
  */
  _drawSceneToTarget(durationOverride?: number): void {
    const kind = this._renderer === "canvas" ? "canvas" : "svg";
    const computeSvg =
      this._select && this._select.node ? this._select.node() : null;
    if (!computeSvg) return;
    // Mount renderer INSIDE the user's `_select` (svg or div). Tests like
    // `svgA.querySelector('[data-key="viz-legend"]')` need the scene output
    // to live inside the user's container, not as a sibling.
    const mountTarget = mountTargetFor(kind, computeSvg as Element);
    const scene = applyForcedColors(
      this as unknown as VizInstance,
      this.toScene(),
    );
    this._paintedScene = scene;
    const w = chartWidth(this) || 400;
    const h = this.schema.height || 300;
    this._ensureSceneRenderer(kind, mountTarget, w, h);
    placeCanvas(this);
    applyClassName(this);
    // `durationOverride` defaults to the chart's `_duration` for normal
    // re-renders. Interaction handlers (zoomed, hover, etc.) pass 0 to
    // skip the transition machinery — animating every wheel/drag tick
    // accumulates `setTimeout(duration+10)` per event. Reduced motion
    // zeroes every draw, overrides included.
    const drawDuration = motionReduced(this)
      ? 0
      : durationOverride !== undefined
        ? durationOverride
        : this._instantNextDraw
          ? 0
          : this.schema.duration;
    // A duration>0 render (drill-down, zoom, re-center) must win over any
    // pending coalesced duration-0 repaint — otherwise that repaint fires on
    // the next frame and interrupts this transition, snapping shapes to their
    // final geometry.
    if (drawDuration > 0 && this._sceneRepaintRAF != null) {
      cancelAnimationFrame(this._sceneRepaintRAF);
      this._sceneRepaintRAF = undefined;
    }
    // Mark the window during which an animated transition is in flight, so the
    // pointer bridge can ignore interaction until it settles. A hover/click
    // mid-transition would schedule a duration-0 repaint that interrupts the
    // running transition and snaps it to its end (the glitchy jump). Matches
    // the SvgRenderer/CanvasRenderer `duration + 10` end timer, plus a small
    // buffer so events re-enable just after the paint completes.
    if (drawDuration > 0)
      this._transitionEndsAt = Date.now() + drawDuration + 30;
    // Order persistent motion trails in time by the current timeline period, so
    // they grow only as playback moves forward and rewind when it steps back.
    // Only when the timeline selects a single period (`brushing: false`): a range
    // selection has no single "current time", which would scramble the step
    // logic, so we withhold the sequence and trails fall back to ephemeral.
    // Normalize to milliseconds via `date()` — the selection mixes Date objects
    // (brush/initial) and raw period numbers (playback), which compare on wildly
    // different scales otherwise, scrambling the forward/backward test.
    const sel = this._timelineSelection;
    const brushing = this._timelineClass
      ? (this._timelineClass.schema as {brushing?: boolean}).brushing !== false
      : true;
    const sequence =
      !brushing && Array.isArray(sel) && sel.length
        ? Math.max(...sel.map(v => Number(date(Number(v)))))
        : undefined;
    // A forward jump that skips periods (manual click, not single-step play) draws
    // one coarse segment; compute the marks' real positions at the skipped periods
    // so the trail bends through them (see render commitTrailCatchups).
    const trailCatchup =
      sequence !== undefined &&
      this._trailSeq !== undefined &&
      sequence > this._trailSeq
        ? computeTrailCatchup(
            this as unknown as VizInstance,
            scene,
            this._trailSeq,
            sequence,
          )
        : undefined;
    if (sequence !== undefined) this._trailSeq = sequence;
    this._sceneRenderer.drawScene(scene, {
      duration: drawDuration,
      sequence,
      trailCatchup,
      // The drill-down morph's resolved boxes for this draw, if a drill
      // click armed one (resolveDrillMorph, run just before this method via
      // runVizPipeline). One-shot: cleared right below so a later repaint
      // that reaches this method by some OTHER path (a zoom/pan tick, a
      // coalesced hover repaint, Rings' click-to-recenter) never inherits a
      // stale box from an earlier drill click.
      enterFrom: this._resolvedEnterFrom,
      enterFromBody: this._resolvedEnterFromBody,
      exitTo: this._resolvedExitTo,
      exitToBody: this._resolvedExitToBody,
      instantExitKey: this._resolvedInstantExitKey,
      reunionEnterKey: this._resolvedReunionEnterKey,
      reunionEnterFrom: this._resolvedReunionEnterFrom,
      instantExitAll: this._resolvedInstantExitAll,
    });
    this._resolvedEnterFrom = undefined;
    this._resolvedEnterFromBody = undefined;
    this._resolvedExitTo = undefined;
    this._resolvedExitToBody = undefined;
    this._resolvedInstantExitKey = undefined;
    this._resolvedReunionEnterKey = undefined;
    this._resolvedReunionEnterFrom = undefined;
    this._resolvedInstantExitAll = undefined;
    this._lastSceneRendered = scene;

    // Canvas backend: the compute <svg> (`_select`) is an emptied overlay
    // sitting on top of the <canvas>. An svg root hit-tests its whole box, so
    // even empty it swallows the pointer events the canvas needs for
    // tooltip/hover/legend picking — the symptom being "renders fine, no
    // tooltips." Make the overlay transparent to pointer events so the canvas
    // is the sole interaction surface. The only interactive DOM that still
    // lives in this svg is the timeline's d3-brush (the canvas can't host the
    // native brush handles), so re-enable events on just that group. On the
    // SVG backend `_select` IS the scene host, so events must stay enabled
    // (except while the zoom brush is active — see `applyZoomPointerEvents`).
    applyZoomPointerEvents(this);
    if (this._select && kind === "canvas")
      this._select
        .selectAll("g.d3plus-viz-timeline, g.d3plus-viz-brush")
        .style("pointer-events", "auto");
    if (kind === "canvas") bindCanvasZoom(this);
    paintLegendTarget(this as unknown as VizInstance, drawDuration);
    nearestHoverSurface(this as unknown as VizInstance);
    syncKeyboardNav(this as unknown as VizInstance);

    // The timeline brush (d3-brush DOM, mounted in `g.d3plus-viz-timeline` in
    // the outer svg) must paint above the scene-rendered timeline buttons/ticks
    // so its selection tint + handles sit on top of them (matching v3). The
    // renderer appends its scene <svg> last, so without this the brush layer
    // ends up behind it — the selection's translucent fill is then hidden by
    // the opaque buttons and only the edge handles peek out.
    if (kind === "svg") {
      const host =
        typeof (computeSvg as Element).querySelector === "function"
          ? (computeSvg as Element)
          : null;
      const tlGroup = host
        ? host.querySelector(":scope > g.d3plus-viz-timeline")
        : null;
      if (tlGroup) host!.appendChild(tlGroup);
      // Likewise the zoom brush and any chart-owned brush layer (`g.d3plus-viz-brush`), so their selections draw over the shapes.
      host
        ?.querySelectorAll(
          ":scope > g.d3plus-zoom-brush, :scope > g.d3plus-viz-brush, :scope > g.d3plus-select-brush",
        )
        .forEach(layer => {
          if (layer !== host.lastElementChild) host.appendChild(layer);
        });
    }
  }

  /**
      Resolves the `(d, i, x)` a picked scene node reports to interaction
      handlers (tooltip, click, user `on` handlers). `pick.datum` is the raw
      scene datum; for a Plot shape that's the wrapped record `{data, i}`, which
      handlers expect unwrapped to `(d.data, d.i, wrapped)`. The base does that
      unwrap; Plot overrides this to report the point nearest the cursor for
      multi-point shapes (Line/Area) so a series tooltip reflects the hovered
      x rather than the whole-series aggregate.
      @private
  */
  _interactionDatum(
    pick: PickResult,
    _event: SceneEvent,
  ): {d: unknown; i: number; x: unknown} {
    return handlerDatum(pick.datum, pick.index ?? 0);
  }

  /**
      The `groupBy` level a shape's row stands for (see
      `ChartDefinition.shapeDepth`): undefined in the base chart, where every
      shape sits at the level the chart draws.
      @private
  */
  _shapeDepth(_d: DataPoint): number | undefined {
    return undefined;
  }

  /**
      Whether a painted scene node is a point mark that nearest-point hover
      (`hoverDistance`) resolves the pointer to. None in the base chart;
      charts drawn with points (Plot, Network, Geomap) accept theirs.
      @private
  */
  _pointMark(_node: SceneNode): boolean {
    return false;
  }

  /**
      Pointer hook run by `_routeSceneEvent` before any handler routing, for
      every event including ones over empty space. No-op here; Plot overrides
      it to drive the shared multi-series tooltip and crosshair.
      @private
  */
  _sharedHover(_event: SceneEvent): void {}

  /**
      The element the chart draws on: its root svg, or its canvas.
      @private
  */
  _classNameTargets(): {el: Element; keep?: string[]}[] {
    return vizClassNameTargets(
      this._select?.node?.(),
      this._sceneRenderer,
      this._renderer === "canvas" ? "canvas" : "svg",
    );
  }

  /**
      The chart's small-multiple hooks (see `ChartDefinition.facet`). The base
      chart has none: each panel draws the way the whole chart does.
      @private
  */
  _facetHooks(): FacetHooks {
    return {};
  }

  /**
      Reuses the scene renderer when it matches `kind` and `mountTarget`
      (resizing it to `w` × `h`), or tears it down and mounts a fresh one
      bridged to the chart's pointer handlers.
      @private
  */
  _ensureSceneRenderer(
    kind: "svg" | "canvas",
    mountTarget: Element,
    w: number,
    h: number,
  ): void {
    // Reuse the renderer instance if it matches the kind, to avoid mount
    // churn. `target()` is the public Renderer-interface method (no
    // reaching into renderer-private slots). It's optional on the
    // interface; third-party renderers without it fall through to
    // remount on every draw — correct but with mount churn.
    const currentContainer = this._sceneRenderer?.target
      ? this._sceneRenderer.target()?.container
      : undefined;
    const containerChanged = this._sceneRenderer?.target
      ? currentContainer !== mountTarget
      : false;
    if (
      !this._sceneRenderer ||
      this._sceneRenderer.kind !== kind ||
      containerChanged
    ) {
      // Tear down the outgoing renderer before mounting a fresh one. It owns
      // its own DOM (canvas/svg + overlay host), pointer listeners, and
      // transition timers; without this, switching kind (svg<->canvas) or
      // container orphans that DOM in the user's element, stacking the old
      // mode's output behind the new one and accumulating on every switch.
      // The surface it leaves behind drops the hand cursor it may hold.
      if (this._sceneRenderer) resetCursor(this);
      if (
        this._sceneRenderer &&
        typeof this._sceneRenderer.destroy === "function"
      )
        this._sceneRenderer.destroy();
      const Ctor = kind === "canvas" ? CanvasRenderer : SvgRenderer;
      this._sceneRenderer = new Ctor();
      // `_scenePixelRatio`, when set (e.g. by @d3plus/ssr for hi-res PNG output),
      // fixes the canvas backing-store scale; otherwise the renderer falls back
      // to `devicePixelRatio`.
      this._sceneRenderer.mount({
        container: mountTarget,
        width: w,
        height: h,
        pixelRatio: this._scenePixelRatio,
      });
      // Bridge renderer pointer events → viz.schema.on handlers. Without this,
      // tooltips never fire on the v4 scene-rendered path because
      // `shape.on(evt, fn)` in plotPaint only wires d3-selection
      // listeners on DOM nodes the scene renderer doesn't create.
      // Renderer events carry the picked scene node; `routePointerEvent`
      // resolves nearest-point hover, then `_routeSceneEvent` routes them. `_lastScenePick` remembers the most recently hovered node
      // so `mouseleave` — fired with a null pick — can still tell the matching
      // handlers which shape/legend item was left (so the tooltip clears).
      this._lastScenePick = null;
      this._sceneRenderer.on((event: SceneEvent) =>
        routePointerEvent(this as unknown as VizInstance, event),
      );
    } else {
      this._sceneRenderer.resize(w, h);
    }
  }

  /**
      Routes a renderer pointer event to the chart's handlers. Over a
      small-multiples panel, the handlers run with that panel's chart state in
      place (see `facet/facetPanel.ts`), so code written for one chart reads the
      panel under the pointer.
      @private
  */
  _routeSceneEvent(event: SceneEvent): void {
    const viz = this as unknown as VizInstance;
    const panel = facetPanelAt(viz, event.point);
    // A map-shaped grid's panel heads its marks' tooltips with its place's
    // name; its title's own tooltip already shows it.
    if (viz._tooltipClass)
      viz._tooltipClass._heading = axisTooltipTarget(event.pick?.node)
        ? undefined
        : panel?.name;
    withFacetPanel(viz, panel, () => this._dispatchSceneEvent(event));
  }

  /**
      Routes a renderer pointer event to the matching `viz.schema.on` handlers.
      Bridges the v4 scene-rendered path (SvgRenderer/CanvasRenderer), where
      compute-mode shapes mount no per-shape DOM, so `shape.on(evt, fn)`
      listeners never fire. We look up the appropriate `on` key from the picked
      scene node: legend swatches route to legend handlers, chart shapes to
      shape (+ shape-class-scoped) handlers, and chrome (axis/timeline/back) is
      excluded. Split out of `_drawSceneToTarget` to keep that method small.
      @private
  */
  _dispatchSceneEvent(event: SceneEvent): void {
    // Ignore all pointer interaction while an animated transition (zoom,
    // re-center, drill-down, entrance) is in flight. Hovering or clicking a
    // shape mid-transition would fire a handler that schedules a duration-0
    // repaint, interrupting the running transition and snapping it to its end
    // — the glitchy jump. `_transitionEndsAt` is stamped by `_drawSceneToTarget`
    // for the transition's duration; it lapses on its own, so interaction
    // resumes the instant the transition settles.
    // Runs for every event, picked or not, so a chart can track the pointer
    // across empty space (Plot's shared tooltip + crosshair) — and ahead of
    // the transition guard below, so leaving mid-transition still clears it.
    this._sharedHover(event);
    handleColorScaleHover(this as unknown as VizInstance, event);
    // An axis title or tick label with a tooltip of its own (see
    // `handleAxisTooltip`), shown last so nothing above replaces it; a
    // swatch label showing one also lights its bucket.
    const axisTip = handleAxisTooltip(this as unknown as VizInstance, event);
    handleSwatchLabelHover(this as unknown as VizInstance, event, axisTip);
    if (axisTip) return;
    if (event.type === "mouseleave") leaveMark(this as unknown as VizInstance);
    this._dispatchPick(event);
  }

  /**
      Routes an event over a mark or legend entry (or leaving one) to the
      matching `viz.schema.on` handlers (see `_dispatchSceneEvent`). Also
      reached directly by a legend drawn in another element (see
      `legendTarget.ts`), whose events don't track the pointer over the
      chart.
      @private
  */
  _dispatchPick(event: SceneEvent): void {
    if (this._transitionEndsAt && Date.now() < this._transitionEndsAt) return;
    const pick = event.pick;
    // Dispatch helper shared by the live-pick path and the leave path.
    const fire = (key: string, d: unknown, i: number, x: unknown): void => {
      const fn = this.schema.on && this.schema.on[key];
      if (typeof fn === "function") {
        try {
          fn.call(this, d, i, x, event.nativeEvent);
        } catch (error) {
          reportHandlerError(error);
        }
      }
    };
    if (event.type === "mouseleave") {
      const lastPick = this._lastScenePick;
      if (lastPick) {
        fire(
          `mouseleave.${lastPick.isLegend ? "legend" : "shape"}`,
          lastPick.d,
          lastPick.i,
          lastPick.x,
        );
        for (const t of lastPick.shapeTargets)
          fire(`mouseleave.${t.shapeType}`, t.d, t.i, t.x);
        fire("mouseleave", lastPick.d, lastPick.i, lastPick.x);
      }
      this._lastScenePick = null;
      // Cleared here, then re-set by the enter/move the renderer fires
      // synchronously when the pointer crosses to an adjacent node — so a
      // shape→label hand-off leaves `_hoverDatum` pointing at the new node
      // (same datum), which `mouseleave` reads to suppress a flicker.
      this._hoverDatum = null;
      return;
    }
    if (!pick || !pick.node) return;
    // Scene nodes carry interaction metadata stamped by Viz.toScene.
    const nodeAny = pick.node as {interactionGroup?: string};
    // Axis ticks/labels, the timeline, and Plot's trend lines and marginal
    // strips are chrome — they carry data but are not chart shapes, so they
    // must not fire shape tooltips/handlers (their own tooltips run in
    // `_sharedHover`).
    if (chromeGroups.has(nodeAny.interactionGroup ?? "")) return;
    // Prefer the node's stamped interaction group (set by Viz.toScene), so
    // legend swatches route to legend handlers on Canvas too — where the
    // single canvas element has no per-shape DOM to walk. Fall back to SVG
    // DOM ancestry for nodes the stamp didn't reach.
    const target = event.nativeEvent && (event.nativeEvent as Event).target;
    const isLegendNode =
      nodeAny.interactionGroup === "legend" ||
      (target && typeof (target as Element).closest === "function"
        ? !!(target as Element).closest('[data-key="viz-legend"]')
        : false);
    const suffix = isLegendNode ? "legend" : "shape";
    const handlerKey = `${event.type}.${suffix}`;
    // Resolve the datum + index this pick reports to handlers, ONCE, and reuse
    // it for every handler fired below so tooltip/click/user handlers agree on
    // which datum the pointer is over. The base unwraps the node's raw datum to
    // its source row; Plot overrides `_interactionDatum` to report the point
    // nearest the cursor for multi-point shapes (Line/Area).
    const {
      d: sourceDatum,
      i: sourceIndex,
      x: rawDatum,
    } = this._interactionDatum(pick, event);
    // A node with no data (an inset legend's backdrop, gridlines) is not a
    // chart shape.
    if (sourceDatum === undefined) return;
    // While a select tool is on, a click on a mark selects it instead.
    if (selectClick(this as never, event, sourceDatum, isLegendNode)) return;
    // Shape-class-scoped handlers (`"click.Bar"`, `"mousemove.Circle"`): the
    // node's own shape type, then any composite it is a part of (`"click.Box"`
    // on a box's whisker). On the scene path this is the only place these fire
    // (compute-mode shapes wire no DOM listeners). Legend nodes are excluded so
    // a legend swatch's shape type can't masquerade as a chart-shape handler.
    const shapeTargets = isLegendNode
      ? []
      : shapeClassTargets(pick.node, {
          d: sourceDatum,
          i: sourceIndex,
          x: rawDatum,
        });
    this._lastScenePick = {
      d: sourceDatum,
      i: sourceIndex,
      x: rawDatum,
      isLegend: isLegendNode,
      shapeTargets,
      // The live picked node's own geometry, read synchronously by clickShape
      // (before the drill-down re-render replaces this frame) to arm the
      // forward drill-down morph.
      node: pick.node,
    };
    this._hoverDatum = rawDatum;
    syncHoverBand(this as unknown as VizInstance);
    const hover = this._hover;
    fire(handlerKey, sourceDatum, sourceIndex, rawDatum);
    for (const t of shapeTargets)
      fire(`${event.type}.${t.shapeType}`, t.d, t.i, t.x);
    // Also fire the un-suffixed handler (e.g. "mousemove") so user-registered
    // global handlers see the event too.
    fire(event.type, sourceDatum, sourceIndex, rawDatum);
    // The mark whose handlers set the current hover, so leaving another mark
    // leaves it in place (see `mouseleave.ts`).
    if (this._hover !== hover) this._hoverOwner = rawDatum;
  }

  /**
      Coalesces interaction-driven scene repaints (hover/active dimming) into a
      single paint per animation frame. A fast pointer sweep across a dense
      chart fires a hover transition per shape crossed; painting each one
      synchronously rebuilt the whole scene back-to-back, saturating the main
      thread (~200ms stalls) so the tooltip couldn't reposition and appeared
      stuck at its last spot. Only the latest hover state is visible, so the
      intermediate paints are wasted — collapse them to one rAF-scheduled draw.
  */
  _scheduleSceneRepaint(): void {
    if (!this._sceneRenderer) return;
    if (typeof requestAnimationFrame !== "function") {
      this._drawSceneToTarget(0);
      return;
    }
    if (this._sceneRepaintRAF != null) return;
    this._sceneRepaintRAF = requestAnimationFrame(() => {
      this._sceneRepaintRAF = undefined;
      this._drawSceneToTarget(0);
    });
  }

  /**
      Tears down the visualization: disconnects the ResizeObserver, stops listening for web font loads and polling for data, cancels work waiting for idle time and a draw that has not run yet, and removes DOM event listeners. Call this when unmounting to avoid memory leaks.
  */
  destroy(): this {
    vizDestroy(this);
    return this;
  }
}
