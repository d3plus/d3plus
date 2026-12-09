/**
    Small multiples: keeping every panel's plot area the same size when only
    some panels label their axes. Pure layout math over measured insets.

    A panel that labels an axis needs room for those labels (and for tick
    labels that overhang the plot's ends) that a bare panel doesn't. The grid
    reserves that room on its outer edges (the gutter), every panel gets the
    same base area, and a panel drawing labels takes a chart area grown past
    its base by exactly the room its labels need, so its plot area lands on
    the base area's plot area.

    @module
*/
import type {FacetCell} from "./facetConfig.js";
import type {FacetArea} from "./facetGrid.js";

/** A pixel amount for each side of a box. */
export interface FacetSides {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Which axes a panel labels. */
export interface FacetLabels {
  x: boolean;
  y: boolean;
}

/** No room on any side. */
export const NO_SIDES: FacetSides = {top: 0, right: 0, bottom: 0, left: 0};

/** Room a chart takes only on the grid's top edge and in its last column (see `FacetHooks.edgeRoom`). */
export interface EdgeRoom {
  top: number;
  right: number;
}

/** No edge room. */
export const NO_EDGE: EdgeRoom = {top: 0, right: 0};

/**
    Whether a panel draws the chart's edge room (see
    `FacetPanelContext.edgeRoom`): above its plot on the grid's top edge,
    and right of it in the last column, when that axis (x above, y to the
    right) is labeled only on the outer edges; on every panel otherwise.
*/
export function panelEdgeRoom(
  cell: FacetCell,
  columns: number,
  outer: FacetLabels,
): {top: boolean; right: boolean} {
  return {
    top: !outer.x || cell.edges.top,
    right: !outer.y || cell.column === columns - 1,
  };
}

/** How far a panel's area grows for the edge room (`edge`, for its labels) it draws and inner panels don't. */
export function edgeGrowth(
  cell: FacetCell,
  columns: number,
  outer: FacetLabels,
  edge: EdgeRoom,
): FacetSides {
  return {
    ...NO_SIDES,
    top: outer.x && cell.edges.top ? edge.top : 0,
    right: outer.y && cell.column === columns - 1 ? edge.right : 0,
  };
}

/**
    The room the grid keeps on its top edge and in its last column beyond
    its label gutter: what the most any label combination's labels
    (`expansions`) and edge room (`edges`) take there together exceeds the
    gutter by.
*/
export function edgeReserve(
  expansions: Record<string, FacetSides>,
  edges: Record<string, EdgeRoom>,
  gutter: FacetSides,
): EdgeRoom {
  const most = (side: "top" | "right"): number =>
    Math.max(
      0,
      ...Object.entries(edges).map(
        ([key, e]) => (expansions[key]?.[side] ?? 0) + e[side] - gutter[side],
      ),
    );
  return {top: most("top"), right: most("right")};
}

/** Two sides' amounts added. */
export function addSides(a: FacetSides, b: FacetSides): FacetSides {
  return {
    top: a.top + b.top,
    right: a.right + b.right,
    bottom: a.bottom + b.bottom,
    left: a.left + b.left,
  };
}

/** Every combination of labeled axes a panel can draw. */
export const LABEL_COMBOS: FacetLabels[] = [
  {x: true, y: true},
  {x: true, y: false},
  {x: false, y: true},
  {x: false, y: false},
];

/** A label combination as a lookup key. */
export function labelKey(labels: FacetLabels): string {
  return `${labels.x ? "x" : ""}${labels.y ? "y" : ""}`;
}

/**
    How far each label combination's plot insets (measured from probe panels,
    keyed by `labelKey`) exceed the `baseline` panel's (or `bareInsets`, when
    given), per side, never negative. The baseline is the bare panel, or,
    when an axis is labeled on every panel, the panel labeling that axis
    alone.
*/
export function labelExpansions(
  insets: Record<string, FacetSides>,
  baseline: FacetLabels = {x: false, y: false},
  bareInsets?: FacetSides,
): Record<string, FacetSides> {
  const bare = bareInsets ?? insets[labelKey(baseline)] ?? NO_SIDES;
  const out: Record<string, FacetSides> = {};
  for (const [key, sides] of Object.entries(insets)) {
    out[key] = {
      top: Math.max(0, sides.top - bare.top),
      right: Math.max(0, sides.right - bare.right),
      bottom: Math.max(0, sides.bottom - bare.bottom),
      left: Math.max(0, sides.left - bare.left),
    };
  }
  return out;
}

/** The most two sides' amounts differ by, on any side. */
export const sidesApart = (a: FacetSides, b: FacetSides): number =>
  Math.max(
    Math.abs(a.top - b.top),
    Math.abs(a.right - b.right),
    Math.abs(a.bottom - b.bottom),
    Math.abs(a.left - b.left),
  );

/**
    The room a label combination takes once its panel draws in the area
    that room grows it to: starting from `room` (measured in the base
    area), measures the panel's insets in the area grown by it (`measure`)
    and takes how far they exceed a bare panel's (`bare`) as the new room,
    until it moves less than half a pixel, or after `passes` measures.
    @param room The room measured in the base area.
    @param bare A bare panel's insets.
    @param measure The panel's insets in its base area grown by some room.
    @param passes The most measures to take.
*/
export function settleExpansion(
  room: FacetSides,
  bare: FacetSides,
  measure: (grown: FacetSides) => FacetSides,
  passes = 3,
): FacetSides {
  let current = room;
  for (let pass = 0; pass < passes; pass++) {
    if (sidesApart(current, NO_SIDES) === 0) return current;
    const [next] = Object.values(
      labelExpansions({k: measure(current)}, {x: false, y: false}, bare),
    );
    const settled = sidesApart(next, current) < 0.5;
    current = next;
    if (settled) break;
  }
  return current;
}

/**
    The room the grid reserves on its outer edges: the y-labeled panels'
    extra room on the left, the x-labeled panels' on the bottom, and the most
    any panel needs above and to the right (tick labels overhanging the
    plot's top and right ends).
*/
export function labelGutter(
  expansions: Record<string, FacetSides>,
): FacetSides {
  const all = Object.values(expansions);
  const pick = (
    side: keyof FacetSides,
    test: (labels: FacetLabels) => boolean,
  ): number =>
    Math.max(
      0,
      ...LABEL_COMBOS.filter(test).map(
        l => expansions[labelKey(l)]?.[side] ?? 0,
      ),
    );
  return {
    top: Math.max(0, ...all.map(s => s.top)),
    right: Math.max(0, ...all.map(s => s.right)),
    bottom: pick("bottom", l => l.x),
    left: pick("left", l => l.y),
  };
}

/**
    A panel's base area, the same size for every panel: its cell below the
    title band, less the gutter the grid added to the cell's outer edges
    (its left and bottom edges, and the grid's last column), and less
    `edge.top` on the grid's top edge and `edge.right` in its last column
    (see `FacetHooks.edgeRoom`).
*/
export function panelBase(
  cell: FacetCell,
  titleHeight: number,
  gutter: FacetSides,
  columns: number,
  edge: EdgeRoom = NO_EDGE,
): FacetArea {
  const left = cell.edges.left ? gutter.left : 0;
  const right = cell.column === columns - 1 ? gutter.right + edge.right : 0;
  const top = titleHeight + gutter.top + (cell.edges.top ? edge.top : 0);
  const bottom = cell.edges.bottom ? gutter.bottom : 0;
  return {
    x: cell.x + left,
    y: cell.y + top,
    width: Math.max(0, cell.width - left - right),
    height: Math.max(0, cell.height - top - bottom),
  };
}

/**
    Per-panel room that lines up the panels' plot areas when each panel
    labels an axis of its own (see `FacetConfig.axes`): from how far each
    panel's plot sits in from its base area on each side (`insets`), how far
    each panel's chart area must grow (never positive) for every plot to sit
    as far in as the furthest.
*/
export function alignInsets(insets: FacetSides[]): FacetSides[] {
  const sides = ["top", "right", "bottom", "left"] as const;
  const most = Object.fromEntries(
    sides.map(s => [s, Math.max(...insets.map(i => i[s]))]),
  ) as unknown as FacetSides;
  return insets.map(i => ({
    top: i.top - most.top,
    right: i.right - most.right,
    bottom: i.bottom - most.bottom,
    left: i.left - most.left,
  }));
}

/**
    How far a panel's plot area sits in from its base area on each side,
    for a panel drawn in chart area `area` whose plot is inset from it by
    `insets` (see `FacetHooks.insets`).
*/
export function plotOffsets(
  area: FacetArea,
  base: FacetArea,
  insets: FacetSides,
): FacetSides {
  return {
    top: area.y + insets.top - base.y,
    right: base.x + base.width - (area.x + area.width - insets.right),
    bottom: base.y + base.height - (area.y + area.height - insets.bottom),
    left: area.x + insets.left - base.x,
  };
}

/** `area` grown by `sides`. */
export function expandArea(area: FacetArea, sides: FacetSides): FacetArea {
  return {
    x: area.x - sides.left,
    y: area.y - sides.top,
    width: area.width + sides.left + sides.right,
    height: area.height + sides.top + sides.bottom,
  };
}

/**
    The extra space between columns that keeps x-axis labels overhanging a
    panel's left and right ends (a point scale's first and last labels) clear
    of the next panel's: the most any x-labeled panel overhangs on each side.
*/
export function labelOverhang(expansions: Record<string, FacetSides>): number {
  const most = (
    side: "left" | "right",
    test: (l: FacetLabels) => boolean,
  ): number =>
    Math.max(
      0,
      ...LABEL_COMBOS.filter(test).map(
        l => expansions[labelKey(l)]?.[side] ?? 0,
      ),
    );
  // A y-labeled panel's left room is the y axis, already in the left gutter.
  return most("left", l => l.x && !l.y) + most("right", l => l.x);
}
