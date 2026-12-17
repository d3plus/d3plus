"use client";

import {
  Alluvial as AlluvialClass,
  ArcDiagram as ArcDiagramClass,
  AreaPlot as AreaPlotClass,
  BarChart as BarChartClass,
  Beeswarm as BeeswarmClass,
  BoxWhisker as BoxWhiskerClass,
  BubbleChart as BubbleChartClass,
  BubbleMatrix as BubbleMatrixClass,
  Bullet as BulletClass,
  BumpChart as BumpChartClass,
  Calendar as CalendarClass,
  Candlestick as CandlestickClass,
  Chord as ChordClass,
  ConnectedScatter as ConnectedScatterClass,
  CyclePlot as CyclePlotClass,
  Dashboard as DashboardClass,
  DensityPlot as DensityPlotClass,
  Donut as DonutClass,
  DotPlot as DotPlotClass,
  Dumbbell as DumbbellClass,
  FanChart as FanChartClass,
  Funnel as FunnelClass,
  Gantt as GanttClass,
  Gauge as GaugeClass,
  Geomap as GeomapClass,
  Hexbin as HexbinClass,
  Histogram as HistogramClass,
  HorizonChart as HorizonChartClass,
  Icicle as IcicleClass,
  KPI as KPIClass,
  LinePlot as LinePlotClass,
  Lollipop as LollipopClass,
  Marimekko as MarimekkoClass,
  Matrix as MatrixClass,
  Network as NetworkClass,
  Pack as PackClass,
  ParallelCoordinates as ParallelCoordinatesClass,
  Pareto as ParetoClass,
  Parliament as ParliamentClass,
  Pie as PieClass,
  Plot as PlotClass,
  PolarArea as PolarAreaClass,
  Priestley as PriestleyClass,
  Pyramid as PyramidClass,
  Radar as RadarClass,
  RadialArea as RadialAreaClass,
  RadialBar as RadialBarClass,
  RadialLine as RadialLineClass,
  RadialMatrix as RadialMatrixClass,
  RadialTree as RadialTreeClass,
  Ridgeline as RidgelineClass,
  Rings as RingsClass,
  Sankey as SankeyClass,
  Scatter as ScatterClass,
  ScatterMatrix as ScatterMatrixClass,
  SlopeChart as SlopeChartClass,
  StackedArea as StackedAreaClass,
  Streamgraph as StreamgraphClass,
  StripPlot as StripPlotClass,
  Sunburst as SunburstClass,
  Table as TableClass,
  TileGridMap as TileGridMapClass,
  Tree as TreeClass,
  Treemap as TreemapClass,
  Venn as VennClass,
  Violin as ViolinClass,
  Waterfall as WaterfallClass,
  WordCloud as WordCloudClass,
  Viz as VizClass,
  Waffle as WaffleClass,
  Axis as AxisClass,
  AxisBottom as AxisBottomClass,
  AxisLeft as AxisLeftClass,
  AxisRight as AxisRightClass,
  AxisTop as AxisTopClass,
  ColorScale as ColorScaleClass,
  Legend as LegendClass,
  Message as MessageClass,
  SizeLegend as SizeLegendClass,
  TextBox as TextBoxClass,
  Timeline as TimelineClass,
  Tooltip as TooltipClass,
  Area as AreaClass,
  Bar as BarClass,
  Box as BoxClass,
  Circle as CircleClass,
  Image as ImageClass,
  Line as LineClass,
  Path as PathClass,
  Rect as RectClass,
  Shape as ShapeClass,
  Tick as TickClass,
  Whisker as WhiskerClass,
  BaseClass as BaseClassClass,
} from "@d3plus/core";

import Renderer from "./src/Renderer.jsx";
import type {RendererProps} from "./src/Renderer.jsx";

/** Props for d3plus React wrapper components (omits the internal constructor prop). */
export type D3plusComponentProps = Omit<RendererProps, "constructor">;

/** React component for rendering a d3plus Alluvial visualization. */
export const Alluvial = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={AlluvialClass} {...props} />
);
/** React component for rendering a d3plus ArcDiagram visualization. */
export const ArcDiagram = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ArcDiagramClass} {...props} />
);
/** React component for rendering a d3plus AreaPlot visualization. */
export const AreaPlot = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={AreaPlotClass} {...props} />
);
/** React component for rendering a d3plus BarChart visualization. */
export const BarChart = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={BarChartClass} {...props} />
);
/** React component for rendering a d3plus Beeswarm visualization. */
export const Beeswarm = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={BeeswarmClass} {...props} />
);
/** React component for rendering a d3plus BoxWhisker visualization. */
export const BoxWhisker = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={BoxWhiskerClass} {...props} />
);
/** React component for rendering a d3plus BubbleChart visualization. */
export const BubbleChart = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={BubbleChartClass} {...props} />
);
/** React component for rendering a d3plus BubbleMatrix visualization. */
export const BubbleMatrix = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={BubbleMatrixClass} {...props} />
);
/** React component for rendering a d3plus Bullet visualization. */
export const Bullet = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={BulletClass} {...props} />
);
/** React component for rendering a d3plus BumpChart visualization. */
export const BumpChart = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={BumpChartClass} {...props} />
);
/** React component for rendering a d3plus Calendar visualization. */
export const Calendar = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={CalendarClass} {...props} />
);
/** React component for rendering a d3plus Candlestick visualization. */
export const Candlestick = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={CandlestickClass} {...props} />
);
/** React component for rendering a d3plus Chord visualization. */
export const Chord = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ChordClass} {...props} />
);
/** React component for rendering a d3plus ConnectedScatter visualization. */
export const ConnectedScatter = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ConnectedScatterClass} {...props} />
);
/** React component for rendering a d3plus CyclePlot visualization. */
export const CyclePlot = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={CyclePlotClass} {...props} />
);
/** React component for rendering a d3plus Dashboard: several charts drawn together as one dashboard. */
export const Dashboard = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={DashboardClass} {...props} />
);
/** React component for rendering a d3plus DensityPlot visualization. */
export const DensityPlot = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={DensityPlotClass} {...props} />
);
/** React component for rendering a d3plus Donut visualization. */
export const Donut = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={DonutClass} {...props} />
);
/** React component for rendering a d3plus DotPlot visualization. */
export const DotPlot = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={DotPlotClass} {...props} />
);
/** React component for rendering a d3plus Dumbbell visualization. */
export const Dumbbell = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={DumbbellClass} {...props} />
);
/** React component for rendering a d3plus FanChart visualization. */
export const FanChart = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={FanChartClass} {...props} />
);
/** React component for rendering a d3plus Funnel visualization. */
export const Funnel = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={FunnelClass} {...props} />
);
/** React component for rendering a d3plus Gantt visualization. */
export const Gantt = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={GanttClass} {...props} />
);
/** React component for rendering a d3plus Gauge visualization. */
export const Gauge = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={GaugeClass} {...props} />
);
/** React component for rendering a d3plus Geomap visualization. */
export const Geomap = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={GeomapClass} {...props} />
);
/** React component for rendering a d3plus Hexbin visualization. */
export const Hexbin = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={HexbinClass} {...props} />
);
/** React component for rendering a d3plus Histogram visualization. */
export const Histogram = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={HistogramClass} {...props} />
);
/** React component for rendering a d3plus HorizonChart visualization. */
export const HorizonChart = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={HorizonChartClass} {...props} />
);
/** React component for rendering a d3plus Icicle visualization. */
export const Icicle = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={IcicleClass} {...props} />
);
/** React component for rendering a d3plus KPI visualization. */
export const KPI = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={KPIClass} {...props} />
);
/** React component for rendering a d3plus LinePlot visualization. */
export const LinePlot = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={LinePlotClass} {...props} />
);
/** React component for rendering a d3plus Lollipop visualization. */
export const Lollipop = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={LollipopClass} {...props} />
);
/** React component for rendering a d3plus Marimekko visualization. */
export const Marimekko = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={MarimekkoClass} {...props} />
);
/** React component for rendering a d3plus Matrix visualization. */
export const Matrix = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={MatrixClass} {...props} />
);
/** React component for rendering a d3plus Network visualization. */
export const Network = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={NetworkClass} {...props} />
);
/** React component for rendering a d3plus Pack visualization. */
export const Pack = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={PackClass} {...props} />
);
/** React component for rendering a d3plus ParallelCoordinates visualization. */
export const ParallelCoordinates = (props: D3plusComponentProps) => (
  <Renderer
    className="chart"
    constructor={ParallelCoordinatesClass}
    {...props}
  />
);
/** React component for rendering a d3plus Pareto visualization. */
export const Pareto = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ParetoClass} {...props} />
);
/** React component for rendering a d3plus Parliament visualization. */
export const Parliament = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ParliamentClass} {...props} />
);
/** React component for rendering a d3plus Pie visualization. */
export const Pie = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={PieClass} {...props} />
);
/** React component for rendering a d3plus Plot visualization. */
export const Plot = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={PlotClass} {...props} />
);
/** React component for rendering a d3plus PolarArea visualization. */
export const PolarArea = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={PolarAreaClass} {...props} />
);
/** React component for rendering a d3plus Priestley visualization. */
export const Priestley = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={PriestleyClass} {...props} />
);
/** React component for rendering a d3plus Pyramid visualization. */
export const Pyramid = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={PyramidClass} {...props} />
);
/** React component for rendering a d3plus Radar visualization. */
export const Radar = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RadarClass} {...props} />
);
/** React component for rendering a d3plus RadialArea visualization. */
export const RadialArea = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RadialAreaClass} {...props} />
);
/** React component for rendering a d3plus RadialBar visualization. */
export const RadialBar = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RadialBarClass} {...props} />
);
/** React component for rendering a d3plus RadialLine visualization. */
export const RadialLine = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RadialLineClass} {...props} />
);
/** React component for rendering a d3plus RadialMatrix visualization. */
export const RadialMatrix = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RadialMatrixClass} {...props} />
);
/** React component for rendering a d3plus RadialTree visualization. */
export const RadialTree = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RadialTreeClass} {...props} />
);
/** React component for rendering a d3plus Ridgeline visualization. */
export const Ridgeline = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RidgelineClass} {...props} />
);
/** React component for rendering a d3plus Rings visualization. */
export const Rings = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={RingsClass} {...props} />
);
/** React component for rendering a d3plus Sankey visualization. */
export const Sankey = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={SankeyClass} {...props} />
);
/** React component for rendering a d3plus Scatter visualization. */
export const Scatter = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ScatterClass} {...props} />
);
/** React component for rendering a d3plus ScatterMatrix visualization. */
export const ScatterMatrix = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ScatterMatrixClass} {...props} />
);
/** React component for rendering a d3plus SlopeChart visualization. */
export const SlopeChart = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={SlopeChartClass} {...props} />
);
/** React component for rendering a d3plus StackedArea visualization. */
export const StackedArea = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={StackedAreaClass} {...props} />
);
/** React component for rendering a d3plus Streamgraph visualization. */
export const Streamgraph = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={StreamgraphClass} {...props} />
);

/** React component for rendering a d3plus StripPlot visualization. */
export const StripPlot = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={StripPlotClass} {...props} />
);
/** React component for rendering a d3plus Sunburst visualization. */
export const Sunburst = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={SunburstClass} {...props} />
);
/** React component for rendering a d3plus Table visualization. */
export const Table = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={TableClass} {...props} />
);
/** React component for rendering a d3plus TileGridMap visualization. */
export const TileGridMap = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={TileGridMapClass} {...props} />
);
/** React component for rendering a d3plus Tree visualization. */
export const Tree = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={TreeClass} {...props} />
);
/** React component for rendering a d3plus Treemap visualization. */
export const Treemap = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={TreemapClass} {...props} />
);
/** React component for rendering a d3plus Venn visualization. */
export const Venn = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={VennClass} {...props} />
);
/** React component for rendering a d3plus Violin visualization. */
export const Violin = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={ViolinClass} {...props} />
);
/** React component for rendering a d3plus Waterfall visualization. */
export const Waterfall = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={WaterfallClass} {...props} />
);
/** React component for rendering a d3plus WordCloud visualization. */
export const WordCloud = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={WordCloudClass} {...props} />
);
/** React component for rendering a base d3plus Viz instance. */
export const Viz = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={VizClass} {...props} />
);
/** React component for rendering a d3plus Waffle visualization. */
export const Waffle = (props: D3plusComponentProps) => (
  <Renderer className="chart" constructor={WaffleClass} {...props} />
);

/** React component for rendering a d3plus Axis. */
export const Axis = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={AxisClass} {...props} />
);
/** React component for rendering a d3plus AxisBottom. */
export const AxisBottom = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={AxisBottomClass} {...props} />
);
/** React component for rendering a d3plus AxisLeft. */
export const AxisLeft = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={AxisLeftClass} {...props} />
);
/** React component for rendering a d3plus AxisRight. */
export const AxisRight = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={AxisRightClass} {...props} />
);
/** React component for rendering a d3plus AxisTop. */
export const AxisTop = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={AxisTopClass} {...props} />
);
/** React component for rendering a d3plus ColorScale. */
export const ColorScale = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={ColorScaleClass} {...props} />
);
/** React component for rendering a d3plus Legend. */
export const Legend = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={LegendClass} {...props} />
);
/** React component for rendering a d3plus Message. */
export const Message = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={MessageClass} {...props} />
);
/** React component for rendering a d3plus SizeLegend. */
export const SizeLegend = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={SizeLegendClass} {...props} />
);
/** React component for rendering a d3plus TextBox. */
export const TextBox = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={TextBoxClass} {...props} />
);
/** React component for rendering a d3plus Timeline. */
export const Timeline = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={TimelineClass} {...props} />
);
/** React component for rendering a d3plus Tooltip. */
export const Tooltip = (props: D3plusComponentProps) => (
  <Renderer className="component" constructor={TooltipClass} {...props} />
);

/** React component for rendering a d3plus Area shape. */
export const Area = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={AreaClass} {...props} />
);
/** React component for rendering a d3plus Bar shape. */
export const Bar = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={BarClass} {...props} />
);
/** React component for rendering a d3plus Box shape. */
export const Box = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={BoxClass} {...props} />
);
/** React component for rendering a d3plus Circle shape. */
export const Circle = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={CircleClass} {...props} />
);
/** React component for rendering a d3plus Image shape. */
export const Image = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={ImageClass} {...props} />
);
/** React component for rendering a d3plus Line shape. */
export const Line = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={LineClass} {...props} />
);
/** React component for rendering a d3plus Path shape. */
export const Path = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={PathClass} {...props} />
);
/** React component for rendering a d3plus Rect shape. */
export const Rect = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={RectClass} {...props} />
);
/** React component for rendering a d3plus Shape shape. */
export const Shape = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={ShapeClass} {...props} />
);

/** React component for rendering a d3plus Tick shape. */
export const Tick = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={TickClass} {...props} />
);
/** React component for rendering a d3plus Whisker shape. */
export const Whisker = (props: D3plusComponentProps) => (
  <Renderer className="shape" constructor={WhiskerClass} {...props} />
);

/** React component for rendering a d3plus BaseClass instance. */
export const BaseClass = (props: D3plusComponentProps) => (
  <Renderer className="util" constructor={BaseClassClass} {...props} />
);

export {default as D3plusContext} from "./src/D3plusContext.jsx";
export type {
  D3plusConfig,
  RendererProps,
  D3plusConstructor,
} from "./src/Renderer.jsx";
