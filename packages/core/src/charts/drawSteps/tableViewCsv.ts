/**
    The data table's CSV download: its full (sorted, unpaginated) rows, one
    column per data key or per `tableViewColumns` column.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import type Viz from "../viz/Viz.js";
import {viewCsvTable} from "./tableViewColumns.js";
import {sortedTableViewRows} from "./tableViewMarkup.js";

/**
    Renders one cell's value for CSV export: raw and machine-readable rather
    than display-formatted — a plain (ungrouped) number and an ISO date
    string, so the exported file round-trips through a spreadsheet without
    locale-specific grouping/decimal separators getting misread as multiple
    columns or the wrong magnitude.
*/
function csvCellValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

/** Quotes a CSV field per RFC 4046 whenever it contains a comma, quote, or line break (`\n` or a lone `\r`); doubles any interior quotes. */
function csvField(value: unknown): string {
  const str = csvCellValue(value);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

/** Serializes a header and rows of values into a CSV string (header row first, `\r\n` line endings per RFC 4046). */
export function csvLines(header: string[], rows: unknown[][]): string {
  return [header, ...rows]
    .map(values => values.map(csvField).join(","))
    .join("\r\n");
}

/** Serializes columns + rows into a CSV string (header row first, `\r\n` line endings per RFC 4046). */
export function toCsv(columns: string[], rows: DataPoint[]): string {
  return csvLines(
    columns,
    rows.map(row => columns.map(c => (row as Record<string, unknown>)[c])),
  );
}

/** Builds the CSV and triggers a browser download of the chart's full (sorted, unpaginated) data-table rows. */
export function downloadTableViewCsv(viz: Viz): void {
  const {rows, columns, view} = sortedTableViewRows(viz);
  const table = view && viewCsvTable(view, rows);
  const csv = table ? csvLines(table.header, table.rows) : toCsv(columns, rows);
  const blob = new Blob([csv], {type: "text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "table-view.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
