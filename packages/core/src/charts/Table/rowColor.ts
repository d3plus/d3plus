/**
    The color a Table's row (or a table view's row) draws its marks in: its
    column's own `color`, else the row's color as a Rect of the chart.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {paintFromShapeConfig, shapeConfigFor} from "../features/emitHelpers.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {TableColumn} from "./columns.js";

/**
    The color of row `d`'s marks: `column`'s own color for it, else the
    row's fill (undefined for a texture, or none).
*/
export function tableRowColor(
  viz: VizInstance,
  d: DataPoint,
  i: number,
  column?: Pick<TableColumn, "color">,
): string | undefined {
  const own = column?.color?.(d, i);
  if (typeof own === "string") return own;
  const fill = paintFromShapeConfig(shapeConfigFor(viz, "Rect"), d, i).fill;
  return fill && !fill.startsWith("pattern:") ? fill : undefined;
}
