/**
    The `legendFeature` FeatureModule, extracted from `features.ts` and
    re-exported there. The `layout` body is split into `buildLegendData`
    (rollup + sort + legend-depth) and `renderLegendFeature` (positioning,
    render, margin claim) so each stays a readable unit.
*/
import {merge} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";
import {elem} from "@d3plus/dom";
import type {D3Selection} from "@d3plus/dom";

import {configPrep} from "../../utils/index.js";
import {constantValue} from "../../utils/constant.js";
import type {ConfigPrepHost} from "../../utils/configPrep.js";

import type {FeatureLayout, FeatureModule, MarginClaim} from "./features.js";
import {
  cornerPlacements,
  sanitizePosition,
  sideControlsDrop,
} from "./features.js";
import type Legend from "../../components/Legend/Legend.js";
import {bottomRightClearance} from "../drawSteps/bottomRightControlsMarkup.js";
import {resolveSpec} from "../pipeline/resolveSpec.js";
import type {VizContext} from "../pipeline/stages.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {insetFrame, insetOrient, isInsetPending} from "./insetState.js";
import {linkLegendEmpty} from "../viz/linkLegend.js";
import type {InsetOrient} from "./insetState.js";
import {legendCategories, legendMergesIds} from "./legendCategory.js";
import {
  glyphLegendOrder,
  isGlyphShape,
  legendEntryIds,
} from "../glyph/glyphData.js";
import type {GlyphViz} from "../glyph/glyphData.js";
import {legendKeys, legendRows} from "./legendKeys.js";
import type {LegendEntry} from "./legendCategory.js";
import {chartBackground} from "../viz/backgroundInk.js";
import {effectiveDuration} from "../viz/reducedMotion.js";
import {swatchOutline} from "./swatchPaint.js";
import type {SwatchOutline} from "./swatchPaint.js";
import {chartWidth} from "../viz/letterbox.js";
import {forcedColorsOn} from "../viz/forcedColors.js";
import {FORCED_LINE_SWATCH} from "../viz/forcedColorsScene.js";
import {
  legendTargetElement,
  legendTargetHeight,
  legendTargetWidth,
  targetLegendShown,
} from "./legendTarget.js";

/** The legend's rolled-up entries, with the key and paint accessors its render reuses. */
export interface LegendData {
  legendData: DataPoint[];
  legendKey: (d: DataPoint, i: number) => string;
  getAttr: (d: DataPoint, i: number, attr: string) => string;
}

/**
    Rolls filtered legend data up by paint attributes, computes
    `viz._legendDepth` (the lowest groupBy level whose values are unique) and
    `viz._legendCategories` (see `legendCategory.ts`), then sorts it.
    Returns the `legendData` array plus the `fill`/`getAttr` accessors the
    render step reuses. A legend set to a constant false (`legend(false)`)
    gets no entries, and its depth and categories stay as they were.
*/
export function buildLegendData(viz: VizInstance): LegendData {
  // Source: `_legendData` from the rollupAndFilter pipeline stage — same
  // arg drawLegend received via `drawLegend.bind(this)(this._legendData)`.
  const {getAttr, colorOf, keyOf} = legendKeys(viz);
  const legendKey = (d: DataPoint, i: number): string =>
    keyOf(d, i, colorOf(d, i));

  // A legend set to a constant false never shows, so it needs no entries,
  // unless its order places glyph wedges.
  const never = constantValue(viz.schema.legend);
  const glyphs = (viz as GlyphViz)._glyphKey !== undefined;
  if (never && !never.value && !targetLegendShown(viz) && !glyphs)
    return {legendData: [], legendKey, getAttr};

  const rollupData = legendRows(viz);
  const groups = new Map<string, {leaves: DataPoint[]; color: unknown}>();
  rollupData.forEach((d: DataPoint, i: number) => {
    const c = colorOf(d, i);
    const key = keyOf(d, i, c);
    const group = groups.get(key);
    if (group) group.leaves.push(d);
    else groups.set(key, {leaves: [d], color: c});
  });
  const entries: LegendEntry[] = Array.from(
    groups.values(),
    ({leaves, color}) => ({
      datum: merge(leaves, viz.schema.aggs) as unknown as DataPoint,
      color,
    }),
  );
  const legendData: DataPoint[] = entries.map(e => e.datum);

  // viz._legendDepth: the lowest groupBy level whose values are unique.
  // Intra-feature state, written before the Legend renders because
  // `legendLabel` reads it live to format each entry.
  const labels = legendData.map((d: DataPoint, i: number) =>
    viz._ids(d, i).slice(0, viz._drawDepth + 1),
  );
  viz._legendDepth = 0;
  for (let x = 0; x <= viz._drawDepth; x++) {
    const values = labels.map((l: string[]) => l[x]);
    if (
      !values.some((v: string | string[]) => Array.isArray(v)) &&
      Array.from(new Set(values)).length === legendData.length
    ) {
      viz._legendDepth = x;
      break;
    }
  }

  // Entries that each merge several ids are labelled by their color category.
  viz._legendCategories = legendMergesIds(viz, legendData)
    ? legendCategories(entries)
    : undefined;

  // A threshold bucket's entry comes last, whatever the sort.
  const bucket = (d: DataPoint): number => (d._isAggregation ? 1 : 0);
  legendData.sort(
    (a, b) => bucket(a) - bucket(b) || viz.schema.legendSort(a, b),
  );
  // Every glyph draws its wedges in the legend's order.
  if (glyphs) (viz as GlyphViz)._glyphOrder = glyphLegendOrder(legendData);

  return {legendData, legendKey, getAttr};
}

/**
    How far a side or bottom legend must drop/inset to clear the corner
    control panels. A right legend drops below the zoom panel (top-right), a
    left legend below the top-left panel (back/table-view/search). Against
    the bottom-right panel, a bottom legend pulls its right edge in
    (`insetRight`) and a side legend shortens to end above it (`shorten`).
    A top legend finds its own place beside them (see `paintTopLegend`).
*/
function legendCornerClearance(
  viz: VizInstance,
  position: string | false,
  layoutMargin: Required<MarginClaim>,
  padding: {top: number; right: number; bottom: number; left: number},
): {drop: number; insetRight: number; shorten: number} {
  const drop = sideControlsDrop(
    viz,
    position,
    layoutMargin.top,
    position === "left" ? layoutMargin.left : layoutMargin.right,
  );
  // The bottom-right corner panel (size legend): a bottom legend pulls its
  // right edge in beside it, a left/right legend stops short above it.
  const corner = bottomRightClearance(
    viz,
    position,
    layoutMargin.bottom + padding.bottom,
    layoutMargin.right + padding.right,
  );
  return {drop, insetRight: corner.inset, shorten: corner.drop};
}

/** Where and how the legend lays itself out for one render. */
export interface LegendFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  align: string;
  direction: "row" | "column";
  verticalAlign: string;
  visible: boolean;
}

/**
    Configures and renders the chart's `_legendClass` Legend instance (or
    `legend`, drawn into `group`) in compute mode (Legend contributes to the
    scene via its `toScene()`, collected on Viz.toScene) into `frame`.
*/
export function paintLegend(
  viz: VizInstance,
  built: LegendData,
  frame: LegendFrame,
  legend: Legend = viz._legendClass!,
  group?: Element,
): void {
  const {legendData, legendKey, getAttr} = built;

  // Hidden entries, and those a link group's filter left with no rows,
  // draw faded.
  const hidden = (d: DataPoint, i: number): boolean => {
    const id = legendEntryIds(viz, d, i)[0] as string | number;
    return (
      viz._hidden.includes(id) ||
      (viz._solo.length > 0 && !viz._solo.includes(id)) ||
      linkLegendEmpty(viz, d, i)
    );
  };

  // An entry's swatch takes a 1px outline in its marks' stroke; a Line's
  // glyph (the line itself) and a hidden entry's take none.
  const background = chartBackground(viz);
  const outline = (d: DataPoint, i: number): SwatchOutline | undefined => {
    if (hidden(d, i) || viz.schema.shape(d, i) === "Line") return undefined;
    return swatchOutline(
      {
        stroke: getAttr(d, i, "stroke"),
        strokeWidth: getAttr(d, i, "strokeWidth"),
        strokeOpacity: getAttr(d, i, "strokeOpacity"),
      },
      {background},
    );
  };

  const transform = {transform: `translate(${frame.x}, ${frame.y})`};

  // The Legend instance renders into a `g.d3plus-viz-legend` group as a
  // child of the chart's svg. This group is created via the `elem` helper
  // so the Legend has a DOM `_select` (its `toScene()` walks from there).
  // Once Legend is fully compute-only the elem wrapper can go. The translate
  // is set without a transition: Legend.toScene reads it back as soon as the
  // draw finishes, and the scene renderer does the animating.
  const legendGroup =
    group ??
    elem("g.d3plus-viz-legend", {
      condition: frame.visible && !viz.schema.legendConfig.select,
      enter: transform,
      parent: viz._select as unknown as D3Selection,
      duration: 0,
      update: transform,
    }).node();

  // Under forced colors a line's swatch widens to show its dash.
  legend._lineSwatchWidth = forcedColorsOn(viz)
    ? FORCED_LINE_SWATCH
    : undefined;
  legend
    .renderMode("compute")
    .id(legendKey)
    .align(frame.align)
    .direction(frame.direction)
    .duration(effectiveDuration(viz))
    .data(frame.visible ? legendData : [])
    .height(frame.height)
    .locale(viz.schema.locale)
    .parent(viz)
    .select(legendGroup)
    .shape((d: DataPoint, i: number) => {
      const shape = viz.schema.shape(d, i);
      if (isGlyphShape(shape)) return "Circle";
      return shape === "Circle" || shape === "Line" ? shape : "Rect";
    })
    .verticalAlign(frame.verticalAlign)
    .width(frame.width)
    .shapeConfig(
      configPrep.bind(viz as unknown as ConfigPrepHost)(
        viz.schema.shapeConfig,
        "legend",
      ),
    )
    .shapeConfig({
      fill: (d: DataPoint, i: number) => {
        if (hidden(d, i)) return viz.schema.hiddenColor(d, i);
        const fill = getAttr(d, i, "fill");
        return viz._legendSwatchFill?.(d, i, fill) ?? fill;
      },
      // Resolved like the fill, so a texture draws its lines in the marks'
      // stroke even where the swatch takes no outline.
      stroke: (d: DataPoint, i: number) =>
        outline(d, i)?.stroke ?? getAttr(d, i, "stroke"),
      strokeWidth: (d: DataPoint, i: number) => outline(d, i)?.strokeWidth ?? 0,
      texture: (d: DataPoint, i: number) => getAttr(d, i, "texture"),
      labelConfig: {
        fontOpacity: (d: DataPoint, i: number) =>
          hidden(d, i) ? viz.schema.hiddenOpacity(d, i) : 1,
      },
    })
    .config(viz.schema.legendConfig)
    .render();
}

/**
    Whether every legend entry is drawn with its whole label: none dropped
    to a bare swatch, cut short, or wrapped onto extra lines to squeeze the
    legend into its width, and the legend itself not dropped for want of room.
*/
export function legendLabelsWhole(legend: Legend): boolean {
  const {width, height} = legend.outerBounds();
  if (!width || !height) return false;
  return (legend._lineData || []).every((d: Record<string, unknown>) => {
    if (!d.sentence) return true;
    const lines = (d.lines as string[]).length;
    return (
      (d.width as number) > 0 &&
      !d.truncated &&
      lines <= `${d.sentence}`.split("\n").length &&
      (d.height as number) <= (d.og as {height: number}).height
    );
  });
}

/**
    Paints a top legend into the first of `cornerPlacements` beside the
    corner control panels where every entry keeps its whole label (see
    `legendLabelsWhole`): centered between them, then inset from each by its
    own amount, and last a full-width row below them. Returns how far the
    legend dropped below `frame.y`.
*/
function paintTopLegend(
  viz: VizInstance,
  built: LegendData,
  frame: LegendFrame,
  top: number,
  right: number,
): number {
  const placements =
    frame.visible && !viz.schema.legendConfig.select
      ? cornerPlacements(viz, top, frame.x, right, true)
      : [{left: 0, right: 0, drop: 0}];
  for (const [i, {left: l, right: r, drop}] of placements.entries()) {
    paintLegend(viz, built, {
      ...frame,
      x: frame.x + l,
      y: frame.y + drop,
      width: frame.width - l - r,
      height: frame.height - drop,
    });
    if (i === placements.length - 1 || legendLabelsWhole(viz._legendClass!))
      return drop;
  }
  return 0;
}

/**
    Whether the legend shows at all: `position === false` forces it off so
    `.legendPosition(false)` is an actual hide signal (the legend's render
    runs against [] data, which exits any prior DOM and emits no scene).
*/
export function legendVisible(viz: VizInstance, built: LegendData): boolean {
  const config = resolveSpec(viz);
  const position = sanitizePosition(
    viz.schema.legendPosition.bind(viz)(config),
    viz,
  );
  if (position === false) return false;
  if (targetLegendShown(viz)) return built.legendData.length > 0;
  return Boolean(viz.schema.legend.bind(viz)(config, built.legendData));
}

/**
    Lays the legend out to be drawn inside the chart (see
    `pipeline/insetPlacement.ts`): at the origin — Viz.toScene moves it into
    place — as a column or a row sized against the chart area `area`.
    Returns the legend's measured size, or null when it isn't showing or
    couldn't fit its labels.
*/
export function paintLegendInset(
  viz: VizInstance,
  orient: InsetOrient,
  area: {width: number; height: number},
  built: LegendData = buildLegendData(viz),
): {width: number; height: number} | null {
  const visible = legendVisible(viz, built) && !viz.schema.legendConfig.select;
  const frame = insetFrame(orient, area);
  paintLegend(viz, built, {
    x: 0,
    y: 0,
    ...frame,
    align: "left",
    direction: orient,
    verticalAlign: "top",
    visible,
  });
  if (!visible) return null;
  const legend = viz._legendClass!;
  const labelsFit = (legend._lineData || []).every(
    (d: Record<string, unknown>) => (d.width as number) > 0,
  );
  const {width, height} = legend.outerBounds();
  return labelsFit && width && height ? {width, height} : null;
}

/**
    Lays the legend out for the `legendTarget` element (see
    `legendTarget.ts`) at its width and with the chart's `legendConfig`, as
    the in-chart legend lays out. Where `legendConfig` sets no `direction`
    or `align`, it is a column down an element taller than it is wide (a
    sidebar), else centered rows wrapping to its width, as tall as the
    element (or the chart, while the element is only as tall as the legend).
*/
function paintTargetLegend(
  viz: VizInstance,
  built: LegendData,
  element: HTMLElement,
): void {
  const width = legendTargetWidth(element, chartWidth(viz));
  const own = legendTargetHeight(element, viz._legendTarget?.host, 0);
  const column = own > width;
  paintLegend(viz, built, {
    x: 0,
    y: 0,
    width,
    height: own || viz.schema.height,
    align: column ? "left" : "center",
    direction: column ? "column" : "row",
    verticalAlign: "top",
    visible: legendVisible(viz, built),
  });
}

/**
    Positions and renders the legend, then returns the margin claim derived
    from the outerBounds it just measured. Claims nothing while the legend
    is being laid out for the chart's interior, or drawn in another element
    (`legendTarget`).
*/
function renderLegendFeature(
  viz: VizInstance,
  built: LegendData,
  layoutMargin: Required<MarginClaim>,
): FeatureLayout {
  const target = legendTargetElement(viz);
  if (target) {
    paintTargetLegend(viz, built, target);
    return {panel: null, margin: {}};
  }
  if (isInsetPending(viz, "legend")) {
    paintLegendInset(
      viz,
      insetOrient(viz, "legend"),
      {
        width: chartWidth(viz) - layoutMargin.left - layoutMargin.right,
        height: viz.schema.height - layoutMargin.top - layoutMargin.bottom,
      },
      built,
    );
    return {panel: null, margin: {}};
  }

  const config = resolveSpec(viz);
  const position = sanitizePosition(
    viz.schema.legendPosition.bind(viz)(config),
    viz,
  );
  const wide = ["top", "bottom"].includes(position as string);
  const padding = viz.schema.legendPadding(viz)
    ? viz._padding
    : {top: 0, right: 0, bottom: 0, left: 0};
  const {drop, insetRight, shorten} = legendCornerClearance(
    viz,
    position,
    layoutMargin,
    padding,
  );

  const frame: LegendFrame = {
    x: wide ? layoutMargin.left + padding.left : layoutMargin.left,
    y: (wide ? layoutMargin.top : layoutMargin.top + padding.top) + drop,
    width:
      (wide
        ? chartWidth(viz) -
          (layoutMargin.left +
            layoutMargin.right +
            padding.left +
            padding.right)
        : chartWidth(viz) - (layoutMargin.left + layoutMargin.right)) -
      insetRight,
    height:
      (wide
        ? viz.schema.height - (layoutMargin.bottom + layoutMargin.top)
        : viz.schema.height -
          (layoutMargin.bottom +
            layoutMargin.top +
            padding.bottom +
            padding.top)) -
      drop -
      shorten,
    align: wide ? "center" : (position as string),
    direction: wide ? "row" : "column",
    verticalAlign: !wide ? "middle" : (position as string),
    visible: legendVisible(viz, built),
  };
  let topDrop = 0;
  if (position === "top")
    topDrop = paintTopLegend(
      viz,
      built,
      frame,
      layoutMargin.top,
      layoutMargin.right + padding.right,
    );
  else paintLegend(viz, built, frame);

  const legendBounds = viz._legendClass!.outerBounds();
  const margin: MarginClaim = {};
  if (!viz.schema.legendConfig.select && legendBounds.height) {
    if (wide)
      (margin as Record<string, number>)[position as string] =
        topDrop + legendBounds.height + viz._legendClass!.padding() * 2;
    else
      (margin as Record<string, number>)[position as string] =
        legendBounds.width + viz._legendClass!.padding() * 2;
  }
  return {panel: null, margin};
}

/**
    Converts `drawLegend.ts` to a FeatureModule.

    Layout responsibility: roll filtered data up by paint attributes, configure
    + render the chart's `_legendClass` Legend instance (compute mode — Legend
    contributes to the scene via its `toScene()` collected on Viz.toScene),
    and return the margin claim corresponding to its outerBounds + padding.
    No panel SceneNode is emitted — Legend is a component, not a panel; the
    scene composition for Legend happens via Viz.toScene's `components` array.
*/
export const legendFeature: FeatureModule = {
  name: "legend",
  configFields: [
    "legend",
    "legendConfig",
    "legendPadding",
    "legendPosition",
    "legendSort",
    "legendTarget",
  ],
  layout: ({
    viz,
    layoutMargin,
  }: VizContext & {layoutMargin: Required<MarginClaim>}) => {
    const built = buildLegendData(viz);
    return renderLegendFeature(viz, built, layoutMargin);
  },
};
