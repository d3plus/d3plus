/**
    A Table's layout math: how wide each column is and how many rows a page
    holds. Pure, no chart state.

    @module
*/

/** The space inside each side of a cell, in pixels. */
export const CELL_PADDING = 8;

/** The widest a column sized to its text grows before sharing out spare room. */
export const MAX_TEXT_WIDTH = 280;

/** The narrowest a column that fills spare room (a bar, sparkline, distribution, or chart) gets. */
export const MIN_FLEX_WIDTH = 80;

/** How a column wants to be sized. */
export interface ColumnSizing {
  /** A fixed width, in pixels. */
  width?: number;
  /** Its widest text (header or cell), in pixels, for a column sized to its text. */
  natural: number;
  /** Whether it fills spare room (a mark column) rather than fitting its text. */
  flex: boolean;
}

/**
    Each column's width across `total` pixels: a fixed width is kept, a text
    column fits its widest text (plus padding, up to `MAX_TEXT_WIDTH`), and
    the mark columns share the rest (at least `MIN_FLEX_WIDTH` each). With no
    mark columns, the text columns share the spare room by their widths.
    Columns that still overflow `total` all shrink by the same factor.
*/
export function columnWidths(columns: ColumnSizing[], total: number): number[] {
  const widths = columns.map(c =>
    c.width !== undefined
      ? c.width
      : c.flex
        ? 0
        : Math.min(MAX_TEXT_WIDTH, c.natural + CELL_PADDING * 2),
  );
  const used = widths.reduce((a, b) => a + b, 0);
  const spare = total - used;
  const flex = columns.filter(c => c.width === undefined && c.flex).length;
  if (flex)
    columns.forEach((c, k) => {
      if (c.width === undefined && c.flex)
        widths[k] = Math.max(MIN_FLEX_WIDTH, spare / flex);
    });
  else if (spare > 0) {
    const grow = columns
      .map((c, k) => (c.width === undefined ? widths[k] : 0))
      .reduce((a, b) => a + b, 0);
    if (grow > 0)
      columns.forEach((c, k) => {
        if (c.width === undefined) widths[k] += (spare * widths[k]) / grow;
      });
  }
  const sum = widths.reduce((a, b) => a + b, 0);
  return sum > total && sum > 0 ? widths.map(w => (w * total) / sum) : widths;
}

/** The x of each column's left edge, from widths laid side by side. */
export function columnOffsets(widths: number[]): number[] {
  let x = 0;
  return widths.map(w => {
    const at = x;
    x += w;
    return at;
  });
}

/** How a table's rows split into pages. */
export interface TablePaging {
  /** Rows on each page. */
  pageSize: number;
  pages: number;
  /** Whether the pager shows. */
  pager: boolean;
}

/**
    How `count` rows `rowHeight` tall split into pages under a header of
    `headerHeight` in `height` pixels: one page when they all fit, else as
    many rows a page as fit above a pager `pagerHeight` tall (at least one).
*/
export function tablePaging(
  count: number,
  height: number,
  rowHeight: number,
  headerHeight: number,
  pagerHeight: number,
): TablePaging {
  const fit = Math.floor((height - headerHeight) / rowHeight);
  if (count <= Math.max(1, fit))
    return {pageSize: Math.max(1, fit), pages: 1, pager: false};
  const pageSize = Math.max(
    1,
    Math.floor((height - headerHeight - pagerHeight) / rowHeight),
  );
  return {pageSize, pages: Math.ceil(count / pageSize), pager: true};
}
