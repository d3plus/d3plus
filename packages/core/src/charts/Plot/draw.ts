/**
    `drawPlot` — Plot's layout/measure orchestration, extracted from the
    class body. Allocates throwaway measure-only axes, threads the data
    through the `pipeline.ts` stages, computes the padding the axes need,
    runs the base `Viz` draw, then hands a fully-populated context to
    `_paint`.
*/
import {groups} from "d3-array";

import type {DataPoint} from "@d3plus/data";

import {
  AxisBottom,
  AxisLeft,
  AxisTop,
  TextBox,
} from "../../components/index.js";
import type {Axis} from "../../components/index.js";
import * as shapes from "../../shapes/index.js";
import type {D3Scale} from "../../utils/index.js";

import {measureAxes} from "../features/axesMeasure.js";
import type {AxisMeasureResult} from "../features/axesMeasure.js";
import {endLabelsInRoom, measureEndLabels} from "../features/plotEndLabels.js";
import type {XLabelClaim} from "../features/plotEndLabels.js";
import type {
  AxisMeasureInputs,
  LineLabelMeasurement,
} from "../features/axesMeasure.js";
import type {LabelWidth, PlotPaintContext} from "../features/plotPaint.js";
import Viz from "../viz/Viz.js";
import {runStages} from "../pipeline/stages.js";
import type {
  PlotConfigScales,
  PlotScales,
  VizContext,
} from "../pipeline/stages.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {
  computePlotAxisValues,
  computePlotInitialDomains,
  computePlotScales,
  extendPlotOppScales,
  formatPlotData,
  measurePlotLineLabels,
  preparePlotAxisLayout,
} from "./pipeline.js";
import {plotMarginalLayout} from "./marginalLayout.js";
import {roundPlotOpenEnds} from "./openDomainEnds.js";
import {recordStackLegendOrder} from "./stackLegendOrder.js";
import {computePlotTrendFits} from "./trendLines.js";
import {computePlotOutliers} from "./outlierDetect.js";
import {vizDiscrete} from "../viz/discrete.js";
import {chartWidth} from "../viz/letterbox.js";
import {planBrackets} from "../features/bracketLayout.js";

/** A formatted Plot data row (the PlotDatum shape produced by `formatPlotData`). */
type Row = Record<string, unknown>;
/** The four configured scales threaded between the layout stages. */
type Scales = {x: D3Scale; y: D3Scale; x2: D3Scale; y2: D3Scale};

const testLineShape = new shapes.Line();
const testTextBox = new TextBox();

const superDraw = (viz: VizInstance, callback?: () => void) =>
  (Viz.prototype._draw as (...args: unknown[]) => unknown).call(viz, callback);

/** Runs format + per-axis-value stages; returns formatted data and axis-value bundles. */
function runPlotDataStages(viz: VizInstance) {
  const plotCtx = runStages({viz}, [
    formatPlotData,
    computePlotAxisValues,
    computePlotTrendFits,
    computePlotOutliers,
  ]);
  // Time flags (xTime/x2Time/yTime/y2Time) are written onto `viz` by
  // `formatPlotData` and read directly via `viz._xTime` etc. downstream.
  return {
    data: plotCtx.plotFormattedData!,
    axisData: plotCtx.plotAxisData!,
    x2Exists: plotCtx.x2Exists!,
    y2Exists: plotCtx.y2Exists!,
    xData: plotCtx.xData!,
    x2Data: plotCtx.x2Data!,
    yData: plotCtx.yData!,
    y2Data: plotCtx.y2Data!,
    stackGroup: plotCtx.plotStackGroup!,
    missingRows: plotCtx.plotMissingRows ?? [],
  };
}

/** Runs domain + scale stages; returns domains, stack data, and scale bundles. */
function runPlotLayoutStages(
  viz: VizInstance,
  data: Row[],
  axisData: Row[],
  stackGroup: (d: DataPoint, i: number) => string,
  axisValues: {
    xData: unknown[];
    x2Data: unknown[];
    yData: unknown[];
    y2Data: unknown[];
  },
) {
  const {xData, x2Data, yData, y2Data} = axisValues;
  // Stacked/non-stacked domain construction + domain/scale setup are stages
  // on `plotDef`. Run them together and read all the outputs the paint phase
  // below needs.
  const layoutCtx = runStages(
    {
      viz,
      plotFormattedData: data,
      plotAxisData: axisData,
      xData,
      x2Data,
      yData,
      y2Data,
      plotStackGroup: stackGroup,
    },
    [computePlotInitialDomains, computePlotScales],
  );
  // The legend reads in the stacks' order. A small multiple's panel draws
  // after the legend, which the facet chrome hook orders instead.
  if (viz._facetStep !== "panel")
    recordStackLegendOrder(viz, layoutCtx.plotStackPositions);
  return {
    plotInitialDomains: layoutCtx.plotInitialDomains!,
    plotDiscreteKeys: layoutCtx.plotDiscreteKeys!,
    plotStackData: layoutCtx.plotStackData!,
    plotStackKeys: layoutCtx.plotStackKeys!,
    plotDomains: layoutCtx.plotDomains!,
    plotScales: layoutCtx.plotScales!,
    plotConfigScales: layoutCtx.plotConfigScales!,
    plotOpps: layoutCtx.plotOpps!,
    plotOpenEnds: layoutCtx.plotOpenEnds,
  };
}

/** Extends opposite-axis scales via buffers; returns the reassigned x/y/x2/y2. */
function runPlotExtendScales(
  viz: VizInstance,
  data: Row[],
  axisData: Row[],
  layoutCtx: {
    plotScales: PlotScales;
    plotConfigScales: PlotConfigScales;
    plotOpenEnds?: VizContext["plotOpenEnds"];
  },
  scales: Scales,
): Scales {
  // Opposite-axis scale extension via buffers lives in the
  // `extendPlotOppScales` stage. Reassigns x/y/x2/y2 from the stage's
  // returned scales bundle.
  const extCtx = runStages(
    {
      viz,
      plotFormattedData: data,
      plotAxisData: axisData,
      plotScales: {...layoutCtx.plotScales, ...scales},
      plotConfigScales: layoutCtx.plotConfigScales,
      plotOpenEnds: layoutCtx.plotOpenEnds,
    },
    [extendPlotOppScales, roundPlotOpenEnds],
  );
  const ext = extCtx.plotScales!;
  return {x: ext.x, y: ext.y, x2: ext.x2, y2: ext.y2};
}

/** Runs axis-layout prep; returns domains, default configs, show flags, ticks, and bar labels. */
function runPlotAxisPrep(
  viz: VizInstance,
  axisData: Row[],
  layoutCtx: {plotScales: PlotScales},
  scales: Scales,
  exists: {x2Exists: boolean; y2Exists: boolean},
  axisValues: {x2Data: unknown[]; y2Data: unknown[]; yData: unknown[]},
) {
  const {x2Exists, y2Exists} = exists;
  const {x2Data, y2Data, yData} = axisValues;
  // Axis-layout-prep lives in `preparePlotAxisLayout`.
  // Produces xDomain/yDomain/etc., defaultConfig/showX/showY, yC, barLabels,
  // and the four ticks arrays (null when ticks show, [] when redundant).
  const prepCtx = runStages(
    {
      viz,
      plotAxisData: axisData,
      plotScales: {...layoutCtx.plotScales, ...scales},
      x2Exists,
      y2Exists,
      x2Data,
      y2Data,
      yData,
    },
    [preparePlotAxisLayout],
  );
  return {
    xDomain: prepCtx.plotXDomain! as number[],
    x2Domain: prepCtx.plotX2Domain! as number[],
    yDomain: prepCtx.plotYDomain! as number[],
    y2Domain: prepCtx.plotY2Domain! as number[],
    defaultConfig: prepCtx.plotDefaultConfig!,
    defaultX2Config: prepCtx.plotDefaultX2Config!,
    defaultY2Config: prepCtx.plotDefaultY2Config!,
    showX: prepCtx.plotShowX!,
    showY: prepCtx.plotShowY!,
    yC: prepCtx.plotYC!,
    xTicks: prepCtx.plotXTicks!,
    x2Ticks: prepCtx.plotX2Ticks!,
    yTicks: prepCtx.plotYTicks!,
    y2Ticks: prepCtx.plotY2Ticks!,
    barLabels: prepCtx.plotBarLabels!,
    barLabelCheck: prepCtx.plotBarLabelCheck,
  };
}

/** The four throwaway measure-only test axes. */
type TestAxes = {xTest: Axis; x2Test: Axis; yTest: Axis; y2Test: Axis};

/** Assembles the joint axis solve's inputs (see `measureAxes`). */
function plotAxisMeasureInputs(
  testAxes: TestAxes,
  prep: ReturnType<typeof runPlotAxisPrep>,
  configScales: PlotConfigScales,
  frame: {
    x2Exists: boolean;
    y2Exists: boolean;
    height: number;
    width: number;
    xData: unknown[];
    x: D3Scale;
  },
): AxisMeasureInputs {
  const {x2Exists, y2Exists, height, width, xData, x} = frame;
  return {
    ...testAxes,
    xDomain: prep.xDomain,
    x2Domain: prep.x2Domain,
    yDomain: prep.yDomain,
    y2Domain: prep.y2Domain,
    xTicks: prep.xTicks,
    x2Ticks: prep.x2Ticks,
    yTicks: prep.yTicks,
    y2Ticks: prep.y2Ticks,
    xConfigScale: configScales.xConfigScale,
    x2ConfigScale: configScales.x2ConfigScale,
    yConfigScale: configScales.yConfigScale,
    y2ConfigScale: configScales.y2ConfigScale,
    defaultX2Config: prep.defaultX2Config,
    defaultY2Config: prep.defaultY2Config,
    yC: prep.yC,
    showX: prep.showX,
    showY: prep.showY,
    x2Exists,
    y2Exists,
    height,
    width,
    xData,
    xScalePadding: x.padding ? x.padding() : 0,
    barLabelCheck: prep.barLabelCheck,
  };
}

/** Builds the line-label width measure callback for the four-axis margin solve. */
function makePlotLineLabelMeasure(
  viz: VizInstance,
  data: Row[],
  layoutCtx: {plotScales: PlotScales; plotConfigScales: PlotConfigScales},
  y2Exists: boolean,
  testAxes: {xTest: Axis; yTest: Axis},
): () => LineLabelMeasurement {
  const {xTest, yTest} = testAxes;
  return () => {
    const lineLabelCtx = runStages(
      {
        viz,
        plotFormattedData: data,
        plotScales: layoutCtx.plotScales,
        plotConfigScales: layoutCtx.plotConfigScales,
        plotTestAxes: {xTest, yTest},
        plotLineLabelTest: {testLineShape, testTextBox},
        y2Exists,
      },
      [measurePlotLineLabels],
    );
    return {
      labelWidths: lineLabelCtx.plotLabelWidths as LabelWidth[],
      largestLabel: lineLabelCtx.plotLargestLabel,
      xRangeMax: lineLabelCtx.plotXRangeMax,
      startLabelSpace: lineLabelCtx.plotStartLabelSpace ?? 0,
    };
  };
}

/**
    Draws the chart's chrome (title, legend, …) through the base Viz draw,
    then settles the axes measured against the chart area as it stood before,
    `height` tall: the margins the chrome claimed (the paint phase shrinks
    the axes' ranges by them; a small-multiples panel arrives with its
    margins set and claims nothing more), and the x labels the plot keeps in
    the room left (see `endLabelsInRoom`).
*/
function drawChrome(
  viz: VizInstance,
  callback: (() => void) | undefined,
  measured: AxisMeasureResult,
  xTest: Axis,
  height: number,
): XLabelClaim & {horizontalMargin: number; verticalMargin: number} {
  const pre = {...viz._margin};
  superDraw(viz, callback);
  const horizontalMargin =
    viz._margin.left + viz._margin.right - pre.left - pre.right;
  const verticalMargin =
    viz._margin.top + viz._margin.bottom - pre.top - pre.bottom;
  const {topOffset, x2Height} = measured;
  const xLabels = endLabelsInRoom(
    measured,
    () => measureEndLabels(xTest),
    height - verticalMargin - topOffset - x2Height,
  );
  viz._padding.bottom += xLabels.xHeight - measured.xHeight;
  return {horizontalMargin, verticalMargin, ...xLabels};
}

export function drawPlot(viz: VizInstance, callback?: () => void) {
  // The axis hover's positions belong to the previous layout.
  viz._axisHoverState = null;
  viz._plotMarginals = null;
  viz._plotBrackets = null;
  // Reference lines collect the rows they highlight as they paint (each
  // small-multiples panel its own).
  if (viz._facetStep !== "panel") viz._referenceHighlight = null;
  // A small-multiples chrome pass lays out the chrome only.
  if (
    viz._facetStep === "chrome" ||
    (!viz._filteredData.length && !viz._annotations?.length)
  ) {
    // Empty data: still run super._draw so the chart shell (title /
    // legend / total / timeline / colorScale) refreshes — features
    // tear down their DOM via .data([]) in their layout body, and
    // vizDraw resets _chartScene/_featurePanels. Without
    // this, the previous render's chart shell (incl. aria-labels)
    // lingers in the DOM and toScene() emits stale nodes.
    superDraw(viz, callback);
    return viz;
  }

  // Throwaway measure-only axes. Allocated per draw, configured + measured
  // below, then garbage-collected when the function returns. Plot no longer
  // owns long-lived Axis instances just to compute layout. gridSize(0)
  // signals "labels-only" measure: the production axes (`_xAxis`,
  // `_yAxis`, …) handle grid rendering with their default gridSize.
  const testAxes: TestAxes = {
    xTest: new AxisBottom().align("end").gridSize(0),
    x2Test: new AxisTop().align("start").gridSize(0),
    yTest: new AxisLeft().align("start").gridSize(0),
    y2Test: new AxisLeft().align("end").gridSize(0),
  };

  // Plot's data-format + time-axis + sizeScale prep extracted to the
  // `formatPlotData` TransformStage, and per-axis values extracted to
  // `computePlotAxisValues`. Both run here; downstream paint code reads
  // their outputs from the returned context.
  const dataStages = runPlotDataStages(viz);
  const {data, axisData, x2Exists, y2Exists, xData, x2Data, yData, y2Data} =
    dataStages;

  const height = viz.schema.height - viz._margin.top - viz._margin.bottom,
    opp = vizDiscrete(viz) ? (vizDiscrete(viz) === "x" ? "y" : "x") : undefined,
    width = chartWidth(viz) - viz._margin.left - viz._margin.right;

  const layoutCtx = runPlotLayoutStages(
    viz,
    data,
    axisData,
    dataStages.stackGroup,
    {xData, x2Data, yData, y2Data},
  );
  const {x, y, x2, y2, xScale, yScale} = layoutCtx.plotScales;
  // The marginal strips claim their room before the axes measure the rest.
  viz._plotMarginals = plotMarginalLayout(
    viz,
    {width, height},
    {...layoutCtx.plotScales, ...layoutCtx.plotConfigScales},
  );

  const shapeData = groups(data, (d: Row) => d.shape as string).sort(
    ([a], [b]) => viz.schema.shapeSort(a, b),
  );

  const scales = runPlotExtendScales(viz, data, axisData, layoutCtx, {
    x,
    y,
    x2,
    y2,
  });

  // The brackets claim their rows outside the plot before the axes measure.
  viz._plotBrackets = planBrackets(viz, scales, {width, height});

  const prep = runPlotAxisPrep(
    viz,
    axisData,
    layoutCtx,
    scales,
    {x2Exists, y2Exists},
    {x2Data, y2Data, yData},
  );

  // Test axes use `.measure()` instead of `.select(testGroup).render()` —
  // pure layout pass, zero DOM creation. The coupled four-axis margin
  // solve lives in `measureAxes` (charts/axesMeasure.ts); the line-label
  // width measure (Plot-pipeline-specific) interleaves mid-solve via the
  // injected callback. `showLineLabels` is read by the shape-emission
  // block downstream.
  const showLineLabels = viz.schema.lineLabels && !y2Exists;
  const measureLineLabels = makePlotLineLabelMeasure(
    viz,
    data,
    layoutCtx,
    y2Exists,
    testAxes,
  );

  const measured = measureAxes(
    viz,
    plotAxisMeasureInputs(testAxes, prep, layoutCtx.plotConfigScales, {
      x2Exists,
      y2Exists,
      height,
      width,
      xData,
      x: scales.x,
    }),
    measureLineLabels,
  );

  const chrome = drawChrome(viz, callback, measured, testAxes.xTest, height);
  // The local layout types (DomainValue domains, D3Scale scales, dynamically-
  // keyed rows) are broader than PlotPaintContext's; the emit reads each field
  // as the concrete type its producer guaranteed, so bridge at this boundary.
  const pCtx = {
    ...dataStages,
    domains: layoutCtx.plotDomains,
    shapeData,
    discreteKeys: layoutCtx.plotDiscreteKeys,
    stackData: layoutCtx.plotStackData,
    stackKeys: layoutCtx.plotStackKeys,
    ...scales,
    xScale,
    yScale,
    ...layoutCtx.plotConfigScales,
    ...prep,
    ...measured,
    ...testAxes,
    height,
    width,
    opp,
    showLineLabels,
    ...chrome,
  } as unknown as PlotPaintContext;
  return viz._paint!(pCtx);
}
