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

import {createD3plusComponent} from "./src/createComponent.js";

export {createD3plusComponent, D3plusConfigKey} from "./src/createComponent.js";

/** Vue component for rendering a d3plus Alluvial visualization. */
export const Alluvial = createD3plusComponent(AlluvialClass, "chart");
/** Vue component for rendering a d3plus ArcDiagram visualization. */
export const ArcDiagram = createD3plusComponent(ArcDiagramClass, "chart");
/** Vue component for rendering a d3plus AreaPlot visualization. */
export const AreaPlot = createD3plusComponent(AreaPlotClass, "chart");
/** Vue component for rendering a d3plus BarChart visualization. */
export const BarChart = createD3plusComponent(BarChartClass, "chart");
/** Vue component for rendering a d3plus Beeswarm visualization. */
export const Beeswarm = createD3plusComponent(BeeswarmClass, "chart");
/** Vue component for rendering a d3plus BoxWhisker visualization. */
export const BoxWhisker = createD3plusComponent(BoxWhiskerClass, "chart");
/** Vue component for rendering a d3plus BubbleChart visualization. */
export const BubbleChart = createD3plusComponent(BubbleChartClass, "chart");
/** Vue component for rendering a d3plus BubbleMatrix visualization. */
export const BubbleMatrix = createD3plusComponent(BubbleMatrixClass, "chart");
/** Vue component for rendering a d3plus Bullet visualization. */
export const Bullet = createD3plusComponent(BulletClass, "chart");
/** Vue component for rendering a d3plus BumpChart visualization. */
export const BumpChart = createD3plusComponent(BumpChartClass, "chart");
/** Vue component for rendering a d3plus Calendar visualization. */
export const Calendar = createD3plusComponent(CalendarClass, "chart");
/** Vue component for rendering a d3plus Candlestick visualization. */
export const Candlestick = createD3plusComponent(CandlestickClass, "chart");
/** Vue component for rendering a d3plus Chord visualization. */
export const Chord = createD3plusComponent(ChordClass, "chart");
/** Vue component for rendering a d3plus ConnectedScatter visualization. */
export const ConnectedScatter = createD3plusComponent(
  ConnectedScatterClass,
  "chart",
);
/** Vue component for rendering a d3plus CyclePlot visualization. */
export const CyclePlot = createD3plusComponent(CyclePlotClass, "chart");
/** Vue component for rendering a d3plus DensityPlot visualization. */
export const DensityPlot = createD3plusComponent(DensityPlotClass, "chart");
/** Vue component for rendering a d3plus Donut visualization. */
export const Donut = createD3plusComponent(DonutClass, "chart");
/** Vue component for rendering a d3plus DotPlot visualization. */
export const DotPlot = createD3plusComponent(DotPlotClass, "chart");
/** Vue component for rendering a d3plus Dumbbell visualization. */
export const Dumbbell = createD3plusComponent(DumbbellClass, "chart");
/** Vue component for rendering a d3plus FanChart visualization. */
export const FanChart = createD3plusComponent(FanChartClass, "chart");
/** Vue component for rendering a d3plus Funnel visualization. */
export const Funnel = createD3plusComponent(FunnelClass, "chart");
/** Vue component for rendering a d3plus Gantt visualization. */
export const Gantt = createD3plusComponent(GanttClass, "chart");
/** Vue component for rendering a d3plus Gauge visualization. */
export const Gauge = createD3plusComponent(GaugeClass, "chart");
/** Vue component for rendering a d3plus Geomap visualization. */
export const Geomap = createD3plusComponent(GeomapClass, "chart");
/** Vue component for rendering a d3plus Hexbin visualization. */
export const Hexbin = createD3plusComponent(HexbinClass, "chart");
/** Vue component for rendering a d3plus Histogram visualization. */
export const Histogram = createD3plusComponent(HistogramClass, "chart");
/** Vue component for rendering a d3plus HorizonChart visualization. */
export const HorizonChart = createD3plusComponent(HorizonChartClass, "chart");
/** Vue component for rendering a d3plus Icicle visualization. */
export const Icicle = createD3plusComponent(IcicleClass, "chart");
/** Vue component for rendering a d3plus KPI visualization. */
export const KPI = createD3plusComponent(KPIClass, "chart");
/** Vue component for rendering a d3plus LinePlot visualization. */
export const LinePlot = createD3plusComponent(LinePlotClass, "chart");
/** Vue component for rendering a d3plus Lollipop visualization. */
export const Lollipop = createD3plusComponent(LollipopClass, "chart");
/** Vue component for rendering a d3plus Marimekko visualization. */
export const Marimekko = createD3plusComponent(MarimekkoClass, "chart");
/** Vue component for rendering a d3plus Matrix visualization. */
export const Matrix = createD3plusComponent(MatrixClass, "chart");
/** Vue component for rendering a d3plus Network visualization. */
export const Network = createD3plusComponent(NetworkClass, "chart");
/** Vue component for rendering a d3plus Pack visualization. */
export const Pack = createD3plusComponent(PackClass, "chart");
/** Vue component for rendering a d3plus ParallelCoordinates visualization. */
export const ParallelCoordinates = createD3plusComponent(
  ParallelCoordinatesClass,
  "chart",
);
/** Vue component for rendering a d3plus Pareto visualization. */
export const Pareto = createD3plusComponent(ParetoClass, "chart");
/** Vue component for rendering a d3plus Parliament visualization. */
export const Parliament = createD3plusComponent(ParliamentClass, "chart");
/** Vue component for rendering a d3plus Pie visualization. */
export const Pie = createD3plusComponent(PieClass, "chart");
/** Vue component for rendering a d3plus Plot visualization. */
export const Plot = createD3plusComponent(PlotClass, "chart");
/** Vue component for rendering a d3plus PolarArea visualization. */
export const PolarArea = createD3plusComponent(PolarAreaClass, "chart");
/** Vue component for rendering a d3plus Priestley visualization. */
export const Priestley = createD3plusComponent(PriestleyClass, "chart");
/** Vue component for rendering a d3plus Pyramid visualization. */
export const Pyramid = createD3plusComponent(PyramidClass, "chart");
/** Vue component for rendering a d3plus Radar visualization. */
export const Radar = createD3plusComponent(RadarClass, "chart");
/** Vue component for rendering a d3plus RadialArea visualization. */
export const RadialArea = createD3plusComponent(RadialAreaClass, "chart");
/** Vue component for rendering a d3plus RadialBar visualization. */
export const RadialBar = createD3plusComponent(RadialBarClass, "chart");
/** Vue component for rendering a d3plus RadialLine visualization. */
export const RadialLine = createD3plusComponent(RadialLineClass, "chart");
/** Vue component for rendering a d3plus RadialMatrix visualization. */
export const RadialMatrix = createD3plusComponent(RadialMatrixClass, "chart");
/** Vue component for rendering a d3plus RadialTree visualization. */
export const RadialTree = createD3plusComponent(RadialTreeClass, "chart");
/** Vue component for rendering a d3plus Ridgeline visualization. */
export const Ridgeline = createD3plusComponent(RidgelineClass, "chart");
/** Vue component for rendering a d3plus Rings visualization. */
export const Rings = createD3plusComponent(RingsClass, "chart");
/** Vue component for rendering a d3plus Sankey visualization. */
export const Sankey = createD3plusComponent(SankeyClass, "chart");
/** Vue component for rendering a d3plus Scatter visualization. */
export const Scatter = createD3plusComponent(ScatterClass, "chart");
/** Vue component for rendering a d3plus ScatterMatrix visualization. */
export const ScatterMatrix = createD3plusComponent(ScatterMatrixClass, "chart");
/** Vue component for rendering a d3plus SlopeChart visualization. */
export const SlopeChart = createD3plusComponent(SlopeChartClass, "chart");
/** Vue component for rendering a d3plus StackedArea visualization. */
export const StackedArea = createD3plusComponent(StackedAreaClass, "chart");
/** Vue component for rendering a d3plus Streamgraph visualization. */
export const Streamgraph = createD3plusComponent(StreamgraphClass, "chart");

/** Vue component for rendering a d3plus StripPlot visualization. */
export const StripPlot = createD3plusComponent(StripPlotClass, "chart");
/** Vue component for rendering a d3plus Sunburst visualization. */
export const Sunburst = createD3plusComponent(SunburstClass, "chart");
/** Vue component for rendering a d3plus Table visualization. */
export const Table = createD3plusComponent(TableClass, "chart");
/** Vue component for rendering a d3plus TileGridMap visualization. */
export const TileGridMap = createD3plusComponent(TileGridMapClass, "chart");
/** Vue component for rendering a d3plus Tree visualization. */
export const Tree = createD3plusComponent(TreeClass, "chart");
/** Vue component for rendering a d3plus Treemap visualization. */
export const Treemap = createD3plusComponent(TreemapClass, "chart");
/** Vue component for rendering a d3plus Venn visualization. */
export const Venn = createD3plusComponent(VennClass, "chart");
/** Vue component for rendering a d3plus Violin visualization. */
export const Violin = createD3plusComponent(ViolinClass, "chart");
/** Vue component for rendering a d3plus Waterfall visualization. */
export const Waterfall = createD3plusComponent(WaterfallClass, "chart");
/** Vue component for rendering a d3plus WordCloud visualization. */
export const WordCloud = createD3plusComponent(WordCloudClass, "chart");
/** Vue component for rendering a base d3plus Viz instance. */
export const Viz = createD3plusComponent(VizClass, "chart");
/** Vue component for rendering a d3plus Waffle visualization. */
export const Waffle = createD3plusComponent(WaffleClass, "chart");

/** Vue component for rendering a d3plus Axis. */
export const Axis = createD3plusComponent(AxisClass, "component");
/** Vue component for rendering a d3plus AxisBottom. */
export const AxisBottom = createD3plusComponent(AxisBottomClass, "component");
/** Vue component for rendering a d3plus AxisLeft. */
export const AxisLeft = createD3plusComponent(AxisLeftClass, "component");
/** Vue component for rendering a d3plus AxisRight. */
export const AxisRight = createD3plusComponent(AxisRightClass, "component");
/** Vue component for rendering a d3plus AxisTop. */
export const AxisTop = createD3plusComponent(AxisTopClass, "component");
/** Vue component for rendering a d3plus ColorScale. */
export const ColorScale = createD3plusComponent(ColorScaleClass, "component");
/** Vue component for rendering a d3plus Legend. */
export const Legend = createD3plusComponent(LegendClass, "component");
/** Vue component for rendering a d3plus Message. */
export const Message = createD3plusComponent(MessageClass, "component");
/** Vue component for rendering a d3plus TextBox. */
export const TextBox = createD3plusComponent(TextBoxClass, "component");
/** Vue component for rendering a d3plus Timeline. */
export const Timeline = createD3plusComponent(TimelineClass, "component");
/** Vue component for rendering a d3plus Tooltip. */
export const Tooltip = createD3plusComponent(TooltipClass, "component");

/** Vue component for rendering a d3plus Area shape. */
export const Area = createD3plusComponent(AreaClass, "shape");
/** Vue component for rendering a d3plus Bar shape. */
export const Bar = createD3plusComponent(BarClass, "shape");
/** Vue component for rendering a d3plus Box shape. */
export const Box = createD3plusComponent(BoxClass, "shape");
/** Vue component for rendering a d3plus Circle shape. */
export const Circle = createD3plusComponent(CircleClass, "shape");
/** Vue component for rendering a d3plus Image shape. */
export const Image = createD3plusComponent(ImageClass, "shape");
/** Vue component for rendering a d3plus Line shape. */
export const Line = createD3plusComponent(LineClass, "shape");
/** Vue component for rendering a d3plus Path shape. */
export const Path = createD3plusComponent(PathClass, "shape");
/** Vue component for rendering a d3plus Rect shape. */
export const Rect = createD3plusComponent(RectClass, "shape");
/** Vue component for rendering a d3plus Shape shape. */
export const Shape = createD3plusComponent(ShapeClass, "shape");

/** Vue component for rendering a d3plus Tick shape. */
export const Tick = createD3plusComponent(TickClass, "shape");
/** Vue component for rendering a d3plus Whisker shape. */
export const Whisker = createD3plusComponent(WhiskerClass, "shape");

/** Vue component for rendering a base d3plus BaseClass instance. */
export const BaseClass = createD3plusComponent(BaseClassClass, "util");
