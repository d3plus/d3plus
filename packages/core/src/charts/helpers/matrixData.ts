import {unique} from "@d3plus/data";
import type {DataPoint} from "@d3plus/data";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {matrixOrder} from "../Matrix/seriation.js";
import type {MatrixOrder} from "../Matrix/seriation.js";

const cartesian = (
  a: DataPoint[keyof DataPoint][],
  b: DataPoint[keyof DataPoint][],
): [DataPoint[keyof DataPoint], DataPoint[keyof DataPoint]][] =>
  ([] as [DataPoint[keyof DataPoint], DataPoint[keyof DataPoint]][]).concat(
    ...a.map(d =>
      b.map(
        e => [d, e] as [DataPoint[keyof DataPoint], DataPoint[keyof DataPoint]],
      ),
    ),
  );

/**
    @module matrixData
    @private
 */
export default function (
  this: Viz,
  _data?: DataPoint[],
): {
  rowValues: DataPoint[keyof DataPoint][];
  columnValues: DataPoint[keyof DataPoint][];
  shapeData: Record<string, unknown>[];
  rowOrder?: MatrixOrder;
  columnOrder?: MatrixOrder;
} {
  const data = this._filteredData;
  const rows: DataPoint[keyof DataPoint][] =
    this.schema.rowList || unique(data.map(this.schema.row));
  const columns: DataPoint[keyof DataPoint][] =
    this.schema.columnList || unique(data.map(this.schema.column));
  const viz = this as unknown as VizInstance;
  const rowOrder = matrixOrder(
    viz,
    data,
    "row",
    rows,
    columns,
    this.schema.rowSort,
  );
  const columnOrder = matrixOrder(
    viz,
    data,
    "column",
    columns,
    rows,
    this.schema.columnSort,
  );
  const rowValues = rowOrder.values;
  const columnValues = columnOrder.values;

  if (!rowValues.length || !columnValues.length)
    return {rowValues: [], columnValues: [], shapeData: []};

  const shapeData = cartesian(rowValues, columnValues).map(
    ([rowValue, columnValue]) => {
      const dataObj: Record<string, unknown> = {
        __d3plusTooltip__: true,
        __d3plus__: true,
        column: columnValue,
        row: rowValue,
      };
      const dataIndex = data.findIndex(
        (d: DataPoint, i: number) =>
          this.schema.row(d, i) === rowValue &&
          this.schema.column(d, i) === columnValue,
      );
      if (dataIndex >= 0) {
        dataObj.i = dataIndex;
        dataObj.data = data[dataIndex];
      } else {
        dataObj.data = {row: rowValue, column: columnValue};
      }
      return dataObj;
    },
  );

  return {rowValues, columnValues, shapeData, rowOrder, columnOrder};
}
