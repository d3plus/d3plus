/**
    What a generated chart description calls each chart, and how it reads its
    data: as an x/y plot, as parts of a whole, as a network, or as a map.

    @module
*/

/** How a chart's description reads its data. */
export type DescribeFamily = "plot" | "parts" | "network" | "map" | "generic";

/** The schema accessor a chart sizes or colors its marks by. */
export type DescribeMeasure = "sum" | "value" | "colorScale";

/** A chart's entry: its kind in words, its family, and its measure. */
export interface ChartKind {
  /** The chart's kind in words (an English translation key). */
  type?: string;
  family?: DescribeFamily;
  measure?: DescribeMeasure;
}

/**
    Each chart's entry, by class name. A chart without its own `type` is
    called a "Chart"; one without its own `family` takes the family and
    measure of the chart it extends.
*/
export const CHART_KINDS: Readonly<Record<string, ChartKind>> = {
  Plot: {family: "plot"},
  BarChart: {type: "Bar chart"},
  LinePlot: {type: "Line chart"},
  AreaPlot: {type: "Area chart"},
  StackedArea: {type: "Stacked area chart"},
  Scatter: {type: "Scatter plot"},
  BubbleChart: {type: "Bubble chart"},
  BoxWhisker: {type: "Box plot"},
  BumpChart: {type: "Bump chart"},
  Treemap: {type: "Treemap", family: "parts", measure: "sum"},
  Pack: {type: "Circle packing chart", family: "parts", measure: "sum"},
  Sunburst: {type: "Sunburst chart", family: "parts", measure: "sum"},
  Icicle: {type: "Icicle chart", family: "parts", measure: "sum"},
  Waffle: {type: "Waffle chart", family: "parts", measure: "sum"},
  Pie: {type: "Pie chart", family: "parts", measure: "value"},
  Donut: {type: "Donut chart"},
  Funnel: {type: "Funnel chart", family: "parts", measure: "value"},
  Tree: {type: "Tree diagram", family: "parts"},
  Network: {type: "Network diagram", family: "network"},
  Rings: {type: "Rings diagram", family: "network"},
  Sankey: {type: "Sankey diagram", family: "network"},
  Chord: {type: "Chord diagram", family: "network"},
  ArcDiagram: {type: "Arc diagram", family: "network"},
  Geomap: {type: "Map", family: "map", measure: "colorScale"},
  TileGridMap: {type: "Map"},
  Radar: {type: "Radar chart"},
};

/** A chart class, as far as its kind is concerned. */
interface KindClass {
  _displayName?: string;
}

/** A chart's resolved entry (see `chartKind`). */
export interface ResolvedKind {
  type: string;
  family: DescribeFamily;
  measure?: DescribeMeasure;
}

/**
    A chart's resolved entry: its own `type` (else "Chart"), and the
    `family` and `measure` of the nearest class along the ones it extends
    that names a family (else "generic", with no measure).
    @param viz The chart.
*/
export function chartKind(viz: object): ResolvedKind {
  let Cls = (viz as {constructor?: KindClass}).constructor;
  const type =
    (Cls?._displayName && CHART_KINDS[Cls._displayName]?.type) || "Chart";
  while (Cls) {
    const kind = Cls._displayName ? CHART_KINDS[Cls._displayName] : undefined;
    if (kind?.family) return {type, family: kind.family, measure: kind.measure};
    Cls = Object.getPrototypeOf(Cls) as KindClass | undefined;
  }
  return {type, family: "generic"};
}
