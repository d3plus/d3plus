/**
    FeatureModule + layout engine. The chart-level features (title,
    subtitle, total, legend, timeline, colorScale, back) are
    `FeatureModule` values composed by `runLayout`, which performs
    **explicit margin negotiation** — each feature returns a `MarginClaim`
    + optional `panel` scene node + optional declarative `vizUpdate`
    writes, and the engine accumulates margins across features in order.

    Every Plot-family + chart-shell feature here is wired into
    `vizDraw` via `runLayout(ctx, [...features])`.
*/
import {extent, sum} from "d3-array";

import {unique} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";
import {date, elem, rtl as detectRTL} from "@d3plus/dom";

import type {SceneNode} from "@d3plus/render";

import type TextBox from "../../components/TextBox.js";
import type {TextBoxDatum} from "../../components/textBoxLayout.js";
import {textBoxLines} from "../../components/textBoxScene.js";
import type {VizContext} from "../pipeline/stages.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {wholeWordFit, wholeWords} from "../../utils/wholeWords.js";
import {
  zoomControlsBox,
  zoomControlsReach,
} from "../drawSteps/zoomControlsMarkup.js";
import {getTopLeftContributions} from "../drawSteps/topLeftControls.js";
import {
  topLeftControlsInset as topLeftControlsInsetRaw,
  topLeftControlsReach,
} from "../drawSteps/topLeftControlsMarkup.js";
import {effectiveDuration} from "../viz/reducedMotion.js";
import {timelineRangeBreaks, timelineUtc} from "../Plot/plotRangeBreaks.js";
import {
  computeTimeFilter,
  startingSelection,
  timeRows,
} from "../pipeline/preDrawData.js";
import {classTimelineMode} from "../../components/Timeline/timelineMode.js";
import {chartWidth} from "../viz/letterbox.js";

/** A margin claim, in pixels along each side. Unclaimed sides default to 0. */
export interface MarginClaim {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

/** The shape a `layout` step returns: optional panel node + margin claim + optional viz writebacks. */
export interface FeatureLayout {
  panel: SceneNode | null;
  margin: MarginClaim;
  /**
      v4 purity: features that need to publish CROSS-FEATURE state — a
      write that a DIFFERENT feature or downstream stage will read — return
      those writes here as declarative key→value pairs. `runLayout`
      applies them to viz after the layout call so the next feature in
      the chain sees them.

      Key convention: keys are auto-prefixed with `_` to match viz's
      internal field convention. Return `{drawDepth: 2}` to write
      `viz._drawDepth`; explicitly-underscored keys (`{_drawDepth: 2}`)
      pass through unchanged for the rare case where the engine
      shouldn't prepend. This rule exists because a leading underscore
      is easy to forget and writing `viz.drawDepth` (no underscore) is
      almost never what callers want.

      Intra-feature local writes (a feature setting state that its OWN
      component instance reads inside the same `layout()` body) are
      legitimate direct mutations on viz — `vizUpdate` would defer the
      write past the local read. legendFeature's `_legendDepth` is an
      example of an intra-feature local; timelineFeature's
      `_timelineSelection` similarly mutates from its event handler
      context. The contract is about CROSS-feature mutation, not all
      mutation.
  */
  vizUpdate?: Record<string, unknown>;
}

/**
    A chart-level component (title, subtitle, total, legend, timeline,
    colorScale, back, attribution) expressed as a pure value. Each feature:
      - contributes config keys to the chart's schema (`configFields`),
      - optionally derives extra fields onto the pipeline context (`derive`),
      - optionally claims a margin region + emits its panel scene (`layout`),
      - optionally registers event reducers (`events`).
*/
export interface FeatureModule {
  name: string;
  /** Keys the chart's config inherits from this feature (used by E4 fluent gen). */
  configFields?: string[];
  /** Extra derivations to add into the pipeline context. */
  derive?: (ctx: VizContext) => Partial<VizContext>;
  /**
      Pure layout: read the (possibly updated-by-earlier-features) context and
      return the panel scene + margin this feature claims. The layoutEngine
      threads the margin claims through `ctx.layoutMargin` so a feature can
      read what earlier features already took.
  */
  layout?: (
    ctx: VizContext & {layoutMargin: Required<MarginClaim>},
  ) => FeatureLayout;
  /**
      Event reducers `(ctx, event) => Partial<VizConfig>`. Fire when a
      user interaction occurs on a node tagged with this feature's name.
  */
  events?: Record<string, (ctx: VizContext, event: unknown) => unknown>;
}

/**
    Result of running a list of features through the layout engine.
*/
export interface LayoutResult {
  /** Panel nodes in feature order, ready to compose into the scene root. */
  panels: SceneNode[];
  /** Final margin after every feature claimed its space. */
  margin: Required<MarginClaim>;
}

/**
    The resolved values for `legendPosition` and `colorScalePosition`.
    `false` means "hidden" (the feature still runs to tear down DOM); the
    four strings are the four sides. Both also accept `"auto"` (the
    default), which `sanitizePosition` resolves to a side.
*/
export type PanelPosition = false | "top" | "right" | "bottom" | "left";

const VALID_POSITIONS: ReadonlySet<PanelPosition | string> = new Set([
  false as unknown as string,
  "top",
  "right",
  "bottom",
  "left",
]);

/**
    The side an `"auto"` legend or colorScale takes when it isn't drawn
    inside the chart: the right of charts more than 1.5 times as wide as
    they are tall, the bottom otherwise.
*/
export function autoPosition(viz: VizInstance): "right" | "bottom" {
  return chartWidth(viz) > viz.schema.height * 1.5 ? "right" : "bottom";
}

/**
    Canonical sanitizer for `legendPosition` / `colorScalePosition`:
    resolves `"auto"` to a side for `viz` (see `autoPosition`), and falls
    back to `"bottom"` when the user-supplied accessor returns
    something outside the allowed set. Single source of truth — used by
    `vizDraw` (for sanitized ctx publication) and by `legendFeature`
    + `colorScaleFeature` (for their internal positioning math).
*/
export function sanitizePosition(
  raw: unknown,
  viz: VizInstance,
): PanelPosition {
  if (raw === "auto") return autoPosition(viz);
  return (VALID_POSITIONS.has(raw as string) ? raw : "bottom") as PanelPosition;
}

/**
    Runs each feature's `layout` in order, accumulating margin claims so that
    later features see the space already taken by earlier ones. The order of
    `features` is the layout order — this is how implicit `this._margin +=`
    side effects become *explicit* data flow.

    Today's order in `Viz._draw` (`drawTitle`, `drawSubtitle`, `drawTotal`,
    `drawBack`, `drawAttribution`, `drawColorScale`, `drawLegend`,
    `drawTimeline`) should be ported verbatim as the default sequence — port
    the math first, then improve.
*/
export function runLayout(
  ctx: VizContext,
  features: FeatureModule[],
  baseMargin: Required<MarginClaim> = {top: 0, right: 0, bottom: 0, left: 0},
): LayoutResult {
  // `claims` is this call's accumulated margin (the returned delta).
  // `layoutMargin` handed to each feature is the running TOTAL —
  // `baseMargin` (margin already taken by prior runLayout calls in the same
  // draw) plus the claims taken so far in this call — so a feature reads
  // the true current margin without touching viz._margin.
  const claims: Required<MarginClaim> = {top: 0, right: 0, bottom: 0, left: 0};
  const panels: SceneNode[] = [];
  for (const f of features) {
    if (!f.layout) continue;
    const layoutMargin: Required<MarginClaim> = {
      top: baseMargin.top + claims.top,
      right: baseMargin.right + claims.right,
      bottom: baseMargin.bottom + claims.bottom,
      left: baseMargin.left + claims.left,
    };
    const result = f.layout({...ctx, layoutMargin});
    const {panel, margin: claim, vizUpdate} = result;
    if (panel) panels.push(panel);
    claims.top += claim.top ?? 0;
    claims.right += claim.right ?? 0;
    claims.bottom += claim.bottom ?? 0;
    claims.left += claim.left ?? 0;
    // v4 purity: features publish cross-feature viz writes declaratively
    // via `vizUpdate`. The engine applies them — features don't mutate
    // viz directly from layout(). Skips own component-instance config
    // calls (those are local mutation, not cross-feature). Use
    // `Object.keys` (not `for...in`) so inherited enumerable properties
    // on a class-instance vizUpdate don't leak onto viz.
    //
    // Key convention: keys are auto-prefixed with `_` to land on the
    // viz's internal field convention (`viz._drawDepth`, `viz._legendDepth`).
    // Features should return UNPREFIXED keys (`{drawDepth: 2}`); the
    // engine normalizes — so feature authors can't accidentally write
    // `viz.drawDepth` (a different non-underscore property) instead of
    // `viz._drawDepth`. Keys that already start with `_` are passed
    // through unchanged so future explicit-internal writes still work.
    if (vizUpdate && ctx.viz) {
      const target = ctx.viz as Record<string, unknown>;
      for (const k of Object.keys(vizUpdate)) {
        const key = k.startsWith("_") ? k : `_${k}`;
        target[key] = vizUpdate[k];
      }
    }
  }
  return {panels, margin: claims};
}

/* --------------------------- text-block features --------------------------- */

/** A TextBox `_textData()` row, as the text-block features read it. */
/**
    A little breathing room added to a NON-zero corner inset, on top of the
    exact pixel width the corner panel measured at. Without it, content
    insets to EXACTLY the corner box's edge — any tiny discrepancy between
    that hidden-probe measurement and the real rendered box (sub-pixel
    rounding, a font metric quirk) then reads as the text visibly, if
    slightly, running under the buttons.
*/
const CORNER_INSET_GAP = 6;

/**
    How far content starting `top` px down the chart, whose right edge sits
    `right` px in from the chart's right edge, must pull in its right edge to
    clear the zoom-control panel pinned to the chart's top-right corner. Zero
    when the chart shows no controls or the content starts below their reach
    (see `zoomControlsReach`).
*/
export function zoomControlsInset(
  viz: VizInstance,
  top: number,
  right: number,
): number {
  const box = zoomControlsBox(viz as never);
  if (!box || top >= zoomControlsReach(viz as never)) return 0;
  const inset = box.width - right;
  return inset > 0 ? inset + CORNER_INSET_GAP : 0;
}

/**
    The left-side mirror of `zoomControlsInset`: how far content starting
    `top` px down the chart, whose left edge sits `left` px in from the
    chart's left edge, must pull in to clear the shared top-left controls
    panel (back / table-view / search). Zero when nothing is showing there
    or content starts below the panel's height.
*/
export function topLeftControlsInset(
  viz: VizInstance,
  top: number,
  left: number,
): number {
  const contributions = getTopLeftContributions(viz as never);
  const inset = topLeftControlsInsetRaw(viz as never, top, left, contributions);
  return inset > 0 ? inset + CORNER_INSET_GAP : 0;
}

/**
    How far a left or right legend/colorScale starting `top` px down the
    chart, its outer edge `edge` px in from the chart's edge on that side,
    must drop to start below the corner control panel on its side: the
    top-left panel for `"left"`, the zoom controls for `"right"`. Zero when
    that panel isn't showing, is narrower than `edge`, or ends above `top`.
*/
export function sideControlsDrop(
  viz: VizInstance,
  position: string | false,
  top: number,
  edge: number,
): number {
  if (position === "right" && zoomControlsInset(viz, top, edge))
    return zoomControlsReach(viz as never) - top;
  if (position === "left" && topLeftControlsInset(viz, top, edge))
    return (
      topLeftControlsReach(
        viz as never,
        getTopLeftContributions(viz as never),
      ) - top
    );
  return 0;
}

/**
    The combined left+right corner-panel insets for content starting `top`
    px down the chart, plus the single symmetric amount CENTERED content
    should inset both sides by to stay centered on the full chart width even
    when only one corner has something to avoid (the larger of the two —
    see `cornerPlacements`).
*/
export function cornerInsets(
  viz: VizInstance,
  top: number,
  left: number,
  right: number,
): {left: number; right: number; symmetric: number} {
  const leftInset = topLeftControlsInset(viz, top, left);
  const rightInset = zoomControlsInset(viz, top, right);
  return {
    left: leftInset,
    right: rightInset,
    symmetric: Math.max(leftInset, rightInset),
  };
}

/**
    How far down the chart the corner control panels (zoom, top-left) reach:
    content starting at least this far down clears both, with a gap below
    the buttons equal to their inset from the chart's top edge. Zero when
    neither is showing.
*/
export function cornerControlsHeight(viz: VizInstance): number {
  return Math.max(
    zoomControlsReach(viz as never),
    topLeftControlsReach(viz as never, getTopLeftContributions(viz as never)),
  );
}

/** One place to lay content out at the top of the chart: how far each side insets, and how far it drops. */
export interface CornerPlacement {
  left: number;
  right: number;
  drop: number;
}

/**
    The places, in order, that content starting `top` px down the chart tries
    beside the corner control panels, whose edges sit `left` and `right` px
    in from the chart's. Centered content first insets both sides by the SAME
    (larger) amount, so it stays centered on its full width; then each side
    insets by its own corner's amount; last, the content drops below the
    panels and takes the full width, so a narrow chart never loses it. Just
    the full width when no panel is in the way.
*/
export function cornerPlacements(
  viz: VizInstance,
  top: number,
  left: number,
  right: number,
  centered: boolean,
): CornerPlacement[] {
  const insets = cornerInsets(viz, top, left, right);
  if (!(insets.left || insets.right)) return [{left: 0, right: 0, drop: 0}];
  const placements: CornerPlacement[] = [];
  if (centered && insets.left !== insets.right) {
    placements.push({left: insets.symmetric, right: insets.symmetric, drop: 0});
  }
  placements.push({left: insets.left, right: insets.right, drop: 0});
  placements.push({
    left: 0,
    right: 0,
    drop: Math.max(0, cornerControlsHeight(viz) - top),
  });
  return placements;
}

/** Where a text block sits: its left edge, wrap width, drop below its top, and its wrapped rows. */
interface TextBlockFit {
  x: number;
  width: number;
  drop: number;
  boxes: TextBoxDatum[];
}

/**
    Wraps a text block starting `top` px down the chart in the room the
    corner control panels leave it. Text alongside the zoom controls (right)
    and/or the top-left controls (back/table-view/search) wraps short of
    them, taking the first of `cornerPlacements` it fits without being cut
    short.

    Text fits a placement only in whole words: one that only fits by breaking
    a word mid-word moves on to the next. The full-width row is the last
    resort, so a word too wide even for that still breaks there.
*/
function fitTextBlock(
  viz: VizInstance,
  textClass: TextBox,
  top: number,
  left: number,
  right: number,
  width: number,
): TextBlockFit {
  const split = textClass.split() as (sentence: string, i?: number) => string[];
  const fit = (
    x: number,
    w: number,
    drop: number,
  ): {fits: boolean; result: TextBlockFit} => {
    textClass.width(w);
    const wrap = (): TextBlockFit & {lines: string[]; truncated: boolean} => {
      const boxes = textClass._textData();
      return {
        x,
        width: w,
        drop,
        boxes,
        lines: boxes[0]?.lines ?? [],
        truncated: !boxes.length || boxes[0].truncated,
      };
    };
    return wholeWordFit(wrap(), () => {
      textClass.split(wholeWords(split));
      const whole = wrap();
      textClass.split(split);
      return whole;
    });
  };
  const full = fit(left, width, 0).result;
  if (!full.boxes.length) return full;
  const placements = cornerPlacements(
    viz,
    top,
    left,
    right,
    full.boxes[0].tA === "middle",
  );
  if (placements.length === 1) return full;
  for (const [i, {left: l, right: r, drop}] of placements.entries()) {
    const {fits, result} = fit(left + l, width - l - r, drop);
    if (fits || i === placements.length - 1) return result;
  }
  return full;
}

/**
    Shared layout logic for any "single line of text claiming margin" feature
    (title, subtitle, total and note at the top, footer at the bottom). Each
    feature passes the viz fields that source its text + TextBox + config;
    the helper computes the panel + margin claim using the TextBox's pure
    `_textData()` (no DOM).
*/
export function textBlockLayout(
  ctx: VizContext & {layoutMargin: Required<MarginClaim>},
  opts: {
    panelKey: string;
    getText: (viz: VizInstance) => string | false;
    textClassKey: string; // e.g. "_titleClass"
    configKey: string; // schema key, e.g. "titleConfig"
    paddingMethod: string; // schema key, e.g. "titlePadding"
    /** The side it claims: `"top"` (the default) or `"bottom"`. */
    side?: "top" | "bottom";
  },
): FeatureLayout {
  const {viz, layoutMargin} = ctx;
  const text = opts.getText(viz);
  if (!text) return {panel: null, margin: {}};

  const usesPadding = (
    viz.schema[opts.paddingMethod] as (viz: VizInstance) => boolean
  )(viz);
  const padding = usesPadding
    ? viz._padding
    : {top: 0, right: 0, bottom: 0, left: 0};
  const textClass = viz[opts.textClassKey];
  textClass
    .data([{text}])
    .locale(viz.schema.locale)
    .config(viz.schema[opts.configKey]);
  const bottom = opts.side === "bottom";
  // A bottom block sits clear of the corner controls, which sit at the top.
  const {x, width, drop, boxes} = fitTextBlock(
    viz,
    textClass,
    bottom ? viz.schema.height : layoutMargin.top,
    layoutMargin.left + padding.left,
    layoutMargin.right + padding.right,
    chartWidth(viz) -
      (layoutMargin.left + layoutMargin.right + padding.left + padding.right),
  );
  if (!boxes.length) return {panel: null, margin: {}};
  const box = boxes[0];

  const lineHeight = box.lH;
  const blockPadding = (viz.schema[opts.configKey]?.padding as number) ?? 0;
  const height = box.lines.length * lineHeight + blockPadding * 2;
  // The claimed margin (below) already reserves `blockPadding` above AND
  // below the text — shifting the panel down by that same amount is what
  // actually centers the text within that reserved band, rather than
  // pinning it flush to the very top of it. Previously `blockPadding` only
  // grew/shrank the claimed space; it never moved the text within it,
  // which is why the default title padding (5px) had no visible effect —
  // the title sat at the top of its claim regardless, reading noticeably
  // higher than the same-row zoom/back/search buttons beside it.
  const y = bottom
    ? viz.schema.height - layoutMargin.bottom - height + blockPadding
    : layoutMargin.top + drop + blockPadding;

  const rtl = detectRTL();
  const placed = textBoxLines(box, width, rtl);
  const lines = placed.lines.map((ln, i) => ({
    ...ln,
    y: (i + 1) * lineHeight - (lineHeight - box.fS),
  }));

  const panel: SceneNode = {
    type: "text",
    key: opts.panelKey,
    x: 0,
    y: 0,
    lines,
    font: {
      family: box.fF,
      size: box.fS,
      anchor: placed.anchor,
      baseline: "alphabetic",
      ...(rtl ? {dir: "rtl" as const} : {}),
    },
    paint: {fill: box.fC, opacity: box.fO},
    transform: {x, y},
  };

  return {
    panel,
    margin: bottom ? {bottom: height} : {top: drop + height},
  };
}

/**
    Title as a FeatureModule. Uses `_titleClass._textData()` for height
    (pure compute, no DOM) and returns the margin claim explicitly.
*/
export const titleFeature: FeatureModule = {
  name: "title",
  configFields: ["title", "titleConfig", "titlePadding"],
  layout: ctx =>
    textBlockLayout(ctx, {
      panelKey: "viz-title",
      getText: viz =>
        viz.schema.title ? viz.schema.title(viz._filteredData || []) : false,
      textClassKey: "_titleClass",
      configKey: "titleConfig",
      paddingMethod: "titlePadding",
    }),
};

/** Converts `drawSubtitle.ts` to a FeatureModule. Mirrors titleFeature. */
export const subtitleFeature: FeatureModule = {
  name: "subtitle",
  configFields: ["subtitle", "subtitleConfig", "subtitlePadding"],
  layout: ctx =>
    textBlockLayout(ctx, {
      panelKey: "viz-subtitle",
      getText: viz =>
        viz.schema.subtitle
          ? viz.schema.subtitle(viz._filteredData || [])
          : false,
      textClassKey: "_subtitleClass",
      configKey: "subtitleConfig",
      paddingMethod: "subtitlePadding",
    }),
};

/* -------------------------------- Legend --------------------------------- */

export {legendFeature} from "./featuresLegend.js";

/* -------------------------------- Timeline ------------------------------- */

/**
    Helper mirroring drawTimeline's `setTimeFilter`. Triggers a re-render when
    the brush selection changes — kept here so the feature owns its event flow.
*/
function setTimeFilter(viz: VizInstance, s: Date | Date[] | number[]): void {
  if (!Array.isArray(s)) s = [s, s] as Date[];
  if (JSON.stringify(s) !== JSON.stringify(viz._timelineSelection)) {
    viz._timelineSelection = s;
    const nums = (s as Array<Date | number>).map(Number) as number[];
    const utc = timelineUtc(viz);
    viz.timeFilter!((d: DataPoint) => {
      const ms = (date(viz.schema.time(d), {utc}) as Date).getTime();
      return ms >= nums[0] && ms <= nums[1];
    }).render!();
  }
}

/**
    The rows in the period the chart starts on: its filtered data, or —
    for a chart that reads time from rows beyond its data (see
    `ChartDefinition.timeRows`) — those rows that the time filter keeps.
*/
function shownRows(viz: VizInstance): DataPoint[] {
  const own = viz._timeRows?.();
  if (!own) return viz._filteredData || [];
  const filter = viz.schema.timeFilter || computeTimeFilter(viz);
  return filter ? own.filter(filter) : own;
}

/**
    Converts `drawTimeline.ts` to a FeatureModule.

    Visible only when `_time` is set, `_timeline` is truthy, and there is more
    than one distinct tick. Renders the chart's `_timelineClass` Timeline
    instance (compute mode — scene comes from Timeline.toScene via Viz.toScene's
    components collection) and claims `margin.bottom` from its outerBounds.
*/
export const timelineFeature: FeatureModule = {
  name: "timeline",
  configFields: ["timeline", "timelineConfig", "timelinePadding"],
  layout: ({viz, layoutMargin}) => {
    let timelinePossible = viz.schema.time && viz.schema.timeline;
    const utc = timelineUtc(viz);
    const ticks = (
      timelinePossible
        ? unique(timeRows(viz).map(viz.schema.time)).map((d: unknown) =>
            date(d as string | number, {utc}),
          )
        : []
    ) as Date[];
    timelinePossible = timelinePossible && ticks.length > 1;
    const padding = viz.schema.timelinePadding(viz)
      ? viz._padding
      : {top: 0, right: 0, bottom: 0, left: 0};

    const transform = {
      transform: `translate(${layoutMargin.left + padding.left}, 0)`,
    };

    const timelineGroup = elem("g.d3plus-viz-timeline", {
      condition: timelinePossible,
      enter: transform,
      parent: viz._select,
      duration: effectiveDuration(viz),
      update: transform,
    }).node();

    if (!timelinePossible) return {panel: null, margin: {}};

    const timeline = viz._timelineClass
      .renderMode("compute")
      .domain(extent(ticks) as [Date, Date])
      .duration(effectiveDuration(viz))
      .height(viz.schema.height - layoutMargin.bottom)
      .locale(viz.schema.locale)
      .select(timelineGroup)
      .ticks(ticks.sort((a: Date, b: Date) => +a - +b))
      .width(
        chartWidth(viz) -
          (layoutMargin.left +
            layoutMargin.right +
            padding.left +
            padding.right),
      );

    // Clamp bound = the full time range (every tick); it never goes stale
    // mid-render. Clamping to `viz._filteredData`'s extent instead collapsed a
    // freshly-committed range down to the previous selection — the release
    // snap-back (e.g. [2017,2024] clamped to a stale [2022,2022]).
    const fullExtent = extent(ticks) as [Date, Date];
    if (!viz._timelineSelection) {
      // First render only: default to the *filtered* extent, which the
      // synthesized default timeFilter pins to the latest period (see
      // vizPreDraw). `timelineDefault` or `timelineConfig.selection` overrides it.
      // A row merged across periods holds each of their times.
      const filtered = extent(
        shownRows(viz)
          .flatMap((d: DataPoint, i: number) => viz.schema.time(d, i))
          .map((d: unknown) => date(d as string | number, {utc})) as Date[],
      ) as [Date, Date];
      viz._timelineSelection =
        startingSelection(viz) || (filtered[0] ? filtered : fullExtent);
    } else {
      if (viz._timelineSelection[0] < fullExtent[0])
        viz._timelineSelection[0] = fullExtent[0];
      if (viz._timelineSelection[1] > fullExtent[1])
        viz._timelineSelection[1] = fullExtent[1];
    }
    timeline.selection(viz._timelineSelection);

    // Repaint the scene when playback toggles without moving the selection
    // (e.g. a manual pause), so the play/pause glyph refreshes immediately.
    timeline._onPlayToggle = () => viz._scheduleSceneRepaint();

    // The timeline hides what its time axis hides, unless `timelineConfig`
    // sets its own `rangeBreaks`.
    const inherited = timelineRangeBreaks(viz);
    timeline.rangeBreaks(inherited.length ? inherited : false);
    // It reads time in UTC when its time axis does (see `timelineUtc`).
    timeline.utc(utc);
    // `timelineConfig.selection` is where the timeline starts (see
    // `startingSelection`); after that the viewer's selection stands.
    const config = {...viz.schema.timelineConfig};
    delete config.selection;
    timeline
      .config(config)
      .on("brush", (s: Date[]) => {
        // Filter on "end", not on every brush move. Re-rendering the whole Viz
        // mid-drag re-creates the d3-brush (and starts a brush transition),
        // which fights the active gesture and can make the selection snap back
        // on release — and it re-lays-out the chart on every pixel of the drag,
        // which is costly for large data. The brush still tracks the cursor
        // live; the chart updates when the drag finishes. User `on.brush`
        // callbacks still fire for custom live behavior.
        if (config.on && config.on.brush) config.on.brush(s);
      })
      .on("end", (s: Date[]) => {
        setTimeFilter(viz, s);
        if (config.on && config.on.end) config.on.end(s);
      })
      .render();
    classTimelineMode(
      timelineGroup as Element | null,
      "d3plus-viz-timeline",
      timeline._buttonBehaviorCurrent,
    );

    return {
      panel: null,
      margin: {bottom: timeline.outerBounds().height + timeline.padding() * 2},
    };
  },
};

/* ------------------------------- ColorScale ------------------------------ */

export {colorScaleFeature} from "./featuresColorScale.js";

/* ------------------------------ Attribution ------------------------------ */

export {attributionFeature} from "./attributionFeature.js";

/**
    Converts `drawTotal.ts` to a FeatureModule. Slightly different from title/
    subtitle: the text comes from `sum()` over the filtered data when `_total`
    is a function, or from `sum(data.map(_size))` when `_total === true`.
*/
export const totalFeature: FeatureModule = {
  name: "total",
  configFields: ["total", "totalConfig", "totalFormat", "totalPadding"],
  layout: ctx =>
    textBlockLayout(ctx, {
      panelKey: "viz-total",
      getText: viz => {
        const data = viz._filteredData || [];
        const total =
          typeof viz.schema.total === "function"
            ? sum(data.map(viz.schema.total))
            : viz.schema.total === true && viz._size
              ? sum(data.map(viz._size))
              : false;
        return total ? viz.schema.totalFormat(total) : false;
      },
      textClassKey: "_totalClass",
      configKey: "totalConfig",
      paddingMethod: "totalPadding",
    }),
};
