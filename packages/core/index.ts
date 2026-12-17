export {
  Alluvial,
  ArcDiagram,
  AreaPlot,
  BarChart,
  Beeswarm,
  BoxWhisker,
  BubbleChart,
  BubbleMatrix,
  Bullet,
  BumpChart,
  Calendar,
  Candlestick,
  Chord,
  ConnectedScatter,
  CyclePlot,
  Dashboard,
  DensityPlot,
  Donut,
  DotPlot,
  Dumbbell,
  FanChart,
  Funnel,
  Gantt,
  Gauge,
  Geomap,
  Hexbin,
  Histogram,
  HorizonChart,
  Icicle,
  KPI,
  LinePlot,
  Lollipop,
  Marimekko,
  Matrix,
  Network,
  Pack,
  ParallelCoordinates,
  Pareto,
  Parliament,
  Pie,
  Plot,
  PolarArea,
  Priestley,
  Pyramid,
  Radar,
  RadialArea,
  RadialBar,
  RadialLine,
  RadialMatrix,
  RadialTree,
  Ridgeline,
  Rings,
  Sankey,
  Scatter,
  ScatterMatrix,
  SlopeChart,
  StackedArea,
  Streamgraph,
  StripPlot,
  Sunburst,
  Table,
  TileGridMap,
  Tree,
  Treemap,
  Venn,
  Violin,
  Viz,
  Waffle,
  Waterfall,
  WordCloud,
} from "./src/charts/index.js";

export {
  Axis,
  AxisBottom,
  AxisLeft,
  AxisRight,
  AxisTop,
  ColorScale,
  Legend,
  Message,
  SizeLegend,
  TextBox,
  Timeline,
  Tooltip,
} from "./src/components/index.js";

export {
  Area,
  Bar,
  Box,
  Circle,
  Image,
  Line,
  Path,
  Rect,
  Shape,
  Tick,
  Whisker,
} from "./src/shapes/index.js";

export {
  accessor,
  BaseClass,
  configPrep,
  configWarnings,
  constant,
  RESET,
} from "./src/utils/index.js";

export type {
  D3plusConfig,
  AxisConfig,
  AxisTooltipConfig,
  ColorDefaultsConfig,
  ColorScaleConfig,
  ColorScaleField,
  ConfidenceBandSetting,
  ConfidenceBound,
  KeyboardNavConfig,
  LegendConfig,
  MarginalConfig,
  MarginalMarkDatum,
  MarginalPaintConfig,
  MarginalPaintValue,
  NestedChartArgs,
  NestedChartConfig,
  TableColumnConfig,
  OutlierConfig,
  OutlierSetting,
  PointLabelConfig,
  ResponsiveBreakpoint,
  SaveControlConfig,
  SaveFormat,
  SizeLegendConfig,
  TextBoxConfig,
  TimelineConfig,
  TooltipConfig,
  TooltipLevels,
  TrendLineConfig,
} from "./src/utils/index.js";
export type {LinkConfig, LinkOption} from "./src/charts/viz/linkGroup.js";
export type {
  Annotation,
  AnnotationRef,
  AnnotationStrokeStyle,
  AnnotationTextStyle,
  AnnotationValue,
  BracketAnnotation,
  CalloutAnnotation,
  EncloseAnnotation,
  QuadrantStyle,
  QuadrantsConfig,
  ReferenceBandConfig,
  ReferenceLineConfig,
  ReferenceStatistic,
  ReferenceStyle,
  ReferenceValue,
} from "./src/charts/features/annotationTypes.js";
export type {
  RangeBreakRule,
  RangeBreakTime,
} from "./src/components/Axis/rangeBreaks.js";
export type {
  ThemeColorScaleTokens,
  ThemeConfig,
  ThemeOverlayTokens,
  ThemeSetting,
  ThemeTableTokens,
  ThemeTokens,
  ThemeTooltipTokens,
} from "./src/utils/theme.js";
export type {ThemePresetName} from "./src/utils/themeHighContrast.js";
export type {
  ColorScaleType,
  ColorScaleTypeSetting,
} from "./src/components/ColorScale/colorScaleType.js";
export type {ColorScaleHoverMarkConfig} from "./src/components/ColorScale/colorScaleHoverMark.js";
export type {BulletBandInput} from "./src/charts/Bullet/bulletGeometry.js";
export type {
  ConnectGaps,
  ConnectGapsConfig,
} from "./src/charts/Plot/connectGaps.js";
export type {
  FunnelConversion,
  FunnelConversionOption,
} from "./src/charts/Funnel/funnelLabels.js";
export type {FunnelCurve} from "./src/charts/Funnel/funnelGeometry.js";
export type {GaugeBand} from "./src/charts/Gauge/gaugeGeometry.js";
export type {GaugeIndicator} from "./src/charts/Gauge/dialLayout.js";
export type {
  BrushRange,
  BrushSelection,
} from "./src/charts/ParallelCoordinates/brushFilter.js";
export type {DimensionOptions} from "./src/charts/ParallelCoordinates/dimensions.js";
export type {
  FacetConfig,
  FacetSort,
  FacetValue,
} from "./src/charts/facet/facetConfig.js";
export type {FacetLayout} from "./src/charts/facet/facetLayout.js";
export type {
  DashboardChart,
  DashboardChartEntry,
  DashboardLayoutConfig,
  DashboardPlacement,
} from "./src/charts/Dashboard/dashboardTypes.js";

export type {
  AnyShapeConfig,
  AreaConfig,
  BarConfig,
  BaseShapeConfig,
  BoxConfig,
  CircleConfig,
  ConstOrAccessor,
  CssColor,
  ImageConfig,
  LineConfig,
  Orient,
  PathConfig,
  RectConfig,
  SideOrient,
  StringOrAccessor,
  TickConfig,
  WhiskerConfig,
} from "./src/shapes/shapeConfig.js";

export type {D3Selection, Margin, Padding} from "./src/charts/viz/vizTypes.js";

// The v4 scene-graph pipeline (layout stages, ChartDefinitions, feature
// modules, the pure pre-draw/draw functions, fluent generation, axis
// measurement, …) is not part of the stable public API. It lives in a
// dedicated entry so it can keep evolving without semver friction:
//
//   import {runVizPipeline, treemapDef} from "@d3plus/core/internal";
//
// See ./internal.ts.
