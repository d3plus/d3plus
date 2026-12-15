/**
    RadialMatrix — radial-arc layout of a row × column matrix.

    Implementation files in this folder:
      - `applyLayout.ts` — polar geometry + column-label TextBox absorb.
      - `emit.ts` — Path arc cells.
*/

import type {DataPoint} from "@d3plus/data";

import accessor from "../../utils/accessor.js";
import {fieldAccessor} from "../../utils/fieldAccessor.js";
import constant from "../../utils/constant.js";
import {TextBox} from "../../components/index.js";
import {centerChartTransform} from "../features/chartGeometry.js";
import {colorScaleBucketOf} from "../features/colorScaleBucket.js";
import type {ChartDefinition} from "../definition/ChartDefinition.js";
import {getProp} from "../../utils/index.js";
import {makeChart} from "../definition/makeChart.js";
import type {VizInstance} from "../viz/vizTypes.js";

import {applyRadialMatrixLayout} from "./applyLayout.js";
import {radialMatrixEmit} from "./emit.js";
import {backgroundInk} from "../viz/backgroundInk.js";

const localeCompare = (
  a: DataPoint[keyof DataPoint],
  b: DataPoint[keyof DataPoint],
) => `${a}`.localeCompare(`${b}`);

interface LabelDatum {
  angle: number;
  quadrant: number;
}

export const radialMatrixDef: ChartDefinition = {
  name: "RadialMatrix",

  layoutStage: applyRadialMatrixLayout,
  emit: radialMatrixEmit,

  chartTransform: (viz: VizInstance) =>
    centerChartTransform(
      viz,
      viz.ctx.radialMatrixWidth as number,
      viz.ctx.radialMatrixHeight as number,
    ),

  // RadialMatrix's chartTransform centers the origin — arc cells are drawn
  // in [-radialMatrixWidth/2, radialMatrixWidth/2] × [-radialMatrixHeight/2,
  // radialMatrixHeight/2], not the top-left-origin box the default
  // chartBodyRect assumes (see Pie/index.ts, which documents/fixes the
  // identical issue for its own centered layout).
  chartBodyRect: (viz: VizInstance) => {
    const w = (viz.ctx.radialMatrixWidth as number) ?? 0;
    const h = (viz.ctx.radialMatrixHeight as number) ?? 0;
    return {x: -w / 2, y: -h / 2, width: w, height: h};
  },

  setup: (viz: VizInstance) => {
    const baseMouseMoveShape = viz.schema.on["mousemove.shape"];
    viz.schema.on["mousemove.shape"] = (
      d: DataPoint,
      i: number,
      x: unknown,
      event: unknown,
    ) => {
      baseMouseMoveShape(d, i, x, event);
      // A colorScale swatch routes through the shape path but has no row/column,
      // so its row/column hover would match nothing and wipe out the bucket
      // highlight `mouseenter` already set. Leave that highlight in place.
      if (colorScaleBucketOf(x) || colorScaleBucketOf(d)) return;
      const row = getProp.bind(viz)("row", d, i);
      const column = getProp.bind(viz)("column", d, i);
      type HoverFn = (fn: (h: DataPoint, ii: number) => boolean) => unknown;
      const hover = (h: DataPoint, ii: number) =>
        getProp.bind(viz)("row", h, ii) === row ||
        getProp.bind(viz)("column", h, ii) === column;
      // The crosshair lights the whole row and column; only the hovered
      // cell's column label stays bright.
      viz._hoverFocus = {hover, rows: [{row, column} as DataPoint]};
      (viz as VizInstance & {hover: HoverFn}).hover(hover);
    };
  },

  // Small-multiple panels as close to square as the grid allows.
  facet: {aspect: 1},

  ctx: {
    columnLabels: new TextBox(),
  },

  fields: [
    /** The pixel padding between neighboring cells. */
    {key: "cellPadding", default: 2},
    /**
        The column each data point falls in (one slice of the circle): a key
        present in every data point, or an accessor function that receives a
        data point and its index and returns its column value.
        @type {string | function}
    */
    {
      key: "column",
      default: accessor("column"),
      coerce: v => (typeof v === "function" ? v : fieldAccessor(v as string)),
    },
    /**
        The row each data point falls in (one ring): a key present in every
        data point, or an accessor function that receives a data point and its
        index and returns its row value.
        @type {string | function}
    */
    {
      key: "row",
      default: accessor("row"),
      coerce: v => (typeof v === "function" ? v : fieldAccessor(v as string)),
    },
    /**
        A manual list of column values to draw, in place of the unique
        `column` values found in the data. Sorted by `columnSort`.
        @type {(string | number | boolean)[]}
    */
    {key: "columnList"},
    /**
        A manual list of row values to draw, in place of the unique `row`
        values found in the data. Sorted by `rowSort`.
        @type {(string | number | boolean)[]}
    */
    {key: "rowList"},
    /** A sort comparator run on the unique column values, `"total"` (the largest sum of cell values first), or `"cluster"` (the leaf order of an average-linkage clustering of each column's cell values; see Matrix). */
    {key: "columnSort", default: localeCompare},
    /** A sort comparator run on the unique row values, `"total"` (the largest sum of cell values first), or `"cluster"` (the leaf order of an average-linkage clustering of each row's cell values; see Matrix). */
    {key: "rowSort", default: localeCompare},
    /**
        The pixel radius of the empty center: a number, or a function that
        receives the outer radius and returns one. Defaults to a fifth of the
        outer radius.
        @type {number | function}
    */
    {
      key: "innerRadius",
      default: (r: number) => r / 5,
      coerce: v => (typeof v === "function" ? v : constant(v as number)),
    },
    /**
        Config for the column labels drawn around the circle, curved just
        outside it when they all fit (see `labelPosition`):
        `shapeConfig.labelConfig` styles them (a `TextBox` config), and
        `labels`, an array of column values, limits which ones are drawn.
    */
    {
      key: "columnConfig",
      merge: true,
      factory: (viz: VizInstance) => ({
        shapeConfig: {
          labelConfig: {
            fontColor: () => backgroundInk(viz),
            padding: 5,
            textAnchor: (d: LabelDatum) =>
              [0, 180].includes(d.angle)
                ? "middle"
                : [2, 3].includes(d.quadrant)
                  ? "end"
                  : "start",
            verticalAlign: (d: LabelDatum) =>
              [90, 270].includes(d.angle)
                ? "middle"
                : [2, 1].includes(d.quadrant)
                  ? "bottom"
                  : "top",
          },
        },
      }),
    },
    {
      key: "label",
      coerce: "const",
      factory: (viz: VizInstance) => (d: DataPoint, i: number) =>
        `${getProp.bind(viz)("row", d, i)} / ${getProp.bind(viz)("column", d, i)}`,
    },
  ],
};

/**
    Creates a radial layout of a rows/columns Matrix of any dataset.
*/
export default makeChart(radialMatrixDef);
