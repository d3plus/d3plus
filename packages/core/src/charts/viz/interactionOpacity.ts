/**
    `applyInteractionOpacity` — recomputes node alpha for hover/active state.

    v4 expresses hover/active dimming as `paint.opacity` on the scene node
    (see the `Paint` docs in @d3plus/render), not via DOM surgery. When a
    hover or active predicate is set, this walks the chart-cell nodes and
    returns clones of the non-matching ones with a reduced opacity, leaving
    the originals (and the un-dimmed nodes) untouched. With no predicate set
    it returns the input array unchanged, so normal renders pay nothing.
*/

import {color} from "d3-color";

import {colorGrayscale} from "@d3plus/color";
import type {DataPoint} from "@d3plus/data";
import {gradientToken, parseGradient} from "@d3plus/render";
import type {InteractionPoint, SceneNode} from "@d3plus/render";

import {activeBucketColors} from "../features/colorScaleBucket.js";
import {hoveredSwatch} from "../features/colorScaleHover.js";
import {SWATCH_OUTLINE} from "../features/swatchPaint.js";
import {datumValues} from "../features/hoverTicks.js";
import {forcedColorsOn} from "./forcedColors.js";
import {referenceHighlightPredicate} from "./referenceHighlightPredicate.js";
import {STROKE_EMPHASIS} from "./emphasis.js";
import type {EmphasisKind} from "./emphasis.js";
import {sharesGroup} from "./groupRow.js";
import {liftRaised, RAISE_Z} from "./liftRaised.js";
import {MARK_TYPES} from "./sceneRows.js";
import type {VizInstance} from "./vizTypes.js";

type Predicate = (d: DataPoint, i: number) => boolean;

/**
    Emphasizes a matched mark's stroke on hover/active — the v3 `hoverStyle` /
    `activeStyle` look (a thicker, darker outline). v4 paints from the scene
    graph, so this reapplies it here: darken the fill by the kind's `darken`
    for the stroke and multiply the stroke width by its `width` (treating a
    0/absent width as 1, matching the shape defaults; see `STROKE_EMPHASIS`).
    A path with an `emphasis` takes its `d` for the kind, and a filled glyph
    (an arrowhead) darkens its fill instead, so it stays the color of its
    edge's stroke. A legend swatch (`swatch`) keeps its 1px outline width and
    takes only the darker color. Non-mark nodes (labels, groups) are
    untouched.
*/
function emphasizeStroke(
  node: SceneNode,
  kind: EmphasisKind,
  swatch = false,
): SceneNode {
  const {darken, width} = STROKE_EMPHASIS[kind];
  const paint = {...((node.paint ?? {}) as Record<string, unknown>)};
  const emphasis = node.type === "path" ? node.emphasis : undefined;
  const d = emphasis?.d?.[kind];
  const shaped = d ? {...node, d} : node;
  if (emphasis?.fill) {
    const c = typeof paint.fill === "string" ? color(paint.fill) : null;
    if (c) paint.fill = c.darker(darken).formatHex();
    return {...shaped, paint} as SceneNode;
  }
  let base = typeof paint.fill === "string" ? paint.fill : undefined;
  if (!base || base === "transparent" || base === "none")
    base = typeof paint.stroke === "string" ? paint.stroke : undefined;
  // No visible paint to emphasize (e.g. an invisible hit-area node): leave it
  // untouched — darkening `transparent`/`none` would format to opaque black.
  if (!base || base === "transparent" || base === "none") return node;
  const c = color(base);
  if (c) paint.stroke = c.darker(darken).formatHex();
  const w =
    typeof paint.strokeWidth === "number" && paint.strokeWidth
      ? paint.strokeWidth
      : 1;
  paint.strokeWidth = swatch ? SWATCH_OUTLINE : w * width;
  return {...shaped, paint} as SceneNode;
}

/** A paint in gray: a color, or each stop of a `gradient:<json>` token. */
export function grayPaint(paint: string): string {
  const g = parseGradient(paint);
  return g
    ? gradientToken({
        ...g,
        stops: g.stops.map(s => ({...s, color: colorGrayscale(s.color)})),
      })
    : colorGrayscale(paint);
}

/**
    A node with a `hoverPaint` (a bar's hit area), with it laid over its
    paint while the pointer or keyboard rests on its row (`_hoverBandRow`):
    the bar under the pointer, not every row a hover lights (a series, a
    stacked column, a legend entry). Never dimmed or raised, the band stays
    behind the marks.
*/
function hoverBand(node: SceneNode, viz: VizInstance): SceneNode {
  const row = viz._hoverBandRow;
  return row !== undefined && nodeMatches(node, d => d === row)
    ? ({...node, paint: {...node.paint, ...node.hoverPaint}} as SceneNode)
    : node;
}

/** Shows the hover bands under a node, with no other interaction set. */
function bandsIn(viz: VizInstance): (node: SceneNode) => SceneNode {
  const walk = (node: SceneNode): SceneNode => {
    if (node.hoverPaint) return hoverBand(node, viz);
    const kids = (node as {children?: SceneNode[]}).children;
    return kids && kids.length
      ? ({...node, children: kids.map(walk)} as SceneNode)
      : node;
  };
  return walk;
}

/**
    Reads the interaction predicate + treatment off a viz, or null when nothing
    is set. Precedence: transient `hover`, then `active`, then the standing
    `highlight`. `hover`/`active` dim non-matching marks by opacity; `highlight`
    grays them (the emphasis form), signalled by `gray`.
*/
export function dimSettings(viz: VizInstance): {
  predicate: Predicate;
  dimOpacity: number;
  gray: boolean;
  kind: "hover" | "active" | "highlight" | "select";
  activePredicate: Predicate | null;
  hoverPredicate?: Predicate | null;
} | null {
  const hover =
    typeof viz._hover === "function" ? (viz._hover as Predicate) : null;
  const active =
    typeof viz._active === "function" ? (viz._active as Predicate) : null;
  const highlight =
    typeof viz._highlight === "function"
      ? (viz._highlight as Predicate)
      : referenceHighlightPredicate(viz);
  const selection =
    typeof viz._selection === "function" ? (viz._selection as Predicate) : null;
  if (!hover && !active && !highlight && !selection) return null;
  const sc = (viz.schema.shapeConfig ?? {}) as Record<string, unknown>;
  let hoverOpacity =
    typeof sc.hoverOpacity === "number" ? sc.hoverOpacity : 0.5;
  const activeOpacity =
    typeof sc.activeOpacity === "number" ? sc.activeOpacity : 0.25;
  // A selection holds its marks lit while the pointer moves over the chart:
  // a hovered mark only takes the hover outline. `active` still wins.
  if (selection && !active)
    return {
      predicate: selection,
      dimOpacity: activeOpacity,
      gray: false,
      kind: "select",
      activePredicate: null,
      hoverPredicate: hover,
    };
  // Forced colors paint the highlighted marks in Highlight and keep the
  // rest, whose textures follow their colors, as they are.
  const gray = !hover && !active && !forcedColorsOn(viz);
  // A colorScale bucket hover must dim the non-matching marks to read as a
  // highlight, even on charts (Geomap) that set hoverOpacity:1 to keep a plain
  // shape hover from dimming the map. Fall back to the default dim there.
  if (hover && viz._hoverBucket && hoverOpacity >= 1) hoverOpacity = 0.5;
  return {
    predicate: (hover ?? active ?? highlight) as Predicate,
    dimOpacity: hover ? hoverOpacity : active ? activeOpacity : 1,
    gray,
    kind: hover ? "hover" : active ? "active" : "highlight",
    // The active predicate is exposed even when hover wins the dim pass, so a
    // node that is BOTH active and hovered keeps its (stronger) active stroke
    // instead of dropping to the thinner hover stroke.
    activePredicate: active,
  };
}

/**
    `applyColorScaleBucketOpacity` — dims the colorScale's sibling swatches on
    hover, the way `applyInteractionOpacity` dims chart marks and legend
    swatches. A swatch (and its label) is a `_isColorScaleBucket` node matched
    by its bucket COLOR, not by id/value — so this only touches those nodes and
    leaves the colorScale title/axis/gradient at full opacity. A swatch stays
    bright when its color is "active" (its range contains a datum matching the
    current hover); every other swatch dims. A chart without a hover
    predicate of its own (shape hover off) lights the swatch of the value
    its colorScale marks (see `hoveredSwatch`). No-op when nothing is hovered.
*/
export function applyColorScaleBucketOpacity(
  nodes: SceneNode[],
  viz: VizInstance,
): SceneNode[] {
  const swatch = hoveredSwatch(viz);
  let activeColors: Set<unknown> | null;
  let dimOpacity: number;
  if (swatch) {
    activeColors = new Set([swatch.color]);
    dimOpacity = swatch.dimOpacity;
  } else {
    const settings = dimSettings(viz);
    if (!settings) return nodes;
    activeColors = activeBucketColors(viz, settings.predicate);
    dimOpacity = settings.dimOpacity;
  }
  if (!activeColors) return nodes;

  const walk = (node: SceneNode): SceneNode => {
    let next = node;
    // Unwrap the node's datum to the source row: the swatch label is a
    // double-wrapped TextBox node (label → shape-row → bucket).
    let src = node.datum as
      | (DataPoint & {
          __d3plus__?: boolean;
          data?: DataPoint;
          _isColorScaleBucket?: boolean;
          color?: unknown;
        })
      | undefined;
    while (src && src.__d3plus__ && src.data) src = src.data as typeof src;
    if (src && src._isColorScaleBucket && !activeColors.has(src.color)) {
      const base =
        node.paint && typeof node.paint.opacity === "number"
          ? node.paint.opacity
          : 1;
      next = {
        ...node,
        paint: {...(node.paint ?? {}), opacity: base * dimOpacity},
      };
    }
    const kids = (next as {children?: SceneNode[]}).children;
    if (kids && kids.length)
      next = {...next, children: kids.map(walk)} as SceneNode;
    return next;
  };
  return nodes.map(walk);
}

/**
    A node left out of the interaction: grayed for a highlight (`gray`), so
    the highlighted series keeps the only color on the chart, else dimmed
    to `dimOpacity`.
*/
export function fadedNode(
  node: SceneNode,
  gray: boolean,
  dimOpacity: number,
): SceneNode {
  const paint = (node.paint ?? {}) as Record<string, unknown>;
  if (gray) {
    const next: Record<string, unknown> = {...paint};
    if (typeof paint.fill === "string") next.fill = grayPaint(paint.fill);
    // A text halo's stroke is the chart's background, not the mark's color.
    const halo = node.type === "text" && node.halo;
    if (typeof paint.stroke === "string" && !halo)
      next.stroke = grayPaint(paint.stroke);
    return {...node, paint: next} as SceneNode;
  }
  const base = typeof paint.opacity === "number" ? paint.opacity : 1;
  return {...node, paint: {...paint, opacity: base * dimOpacity}};
}

/**
    Whether `predicate` matches `row` or any row it wraps. A mark's datum
    unwraps to its source row in one step, but its data label is wrapped once
    more (label → mark datum → row), so a label is only recognized as its
    mark's by following the `__d3plus__` chain down to the row.
*/
export function matchesChain(
  predicate: Predicate,
  row: DataPoint,
  i: number,
): boolean {
  let d = row as DataPoint & {__d3plus__?: boolean; data?: DataPoint};
  if (predicate(d, i)) return true;
  while (d && d.__d3plus__ && d.data) {
    d = d.data as typeof d;
    if (predicate(d, i)) return true;
  }
  return false;
}

/**
    Whether `predicate` matches a scene node: its datum's row (unwrapped one
    level, the way the renderer→handler bridge does — `rawDatum.data ??
    rawDatum` — so the predicate sees the row the hover predicate was built
    from), or, for a multi-point node with no datum of its own that is drawn
    on behalf of its points (Dumbbell's connectors), any point's row. Null
    when the node carries neither, so the walk leaves it as is.
*/
function nodeMatches(node: SceneNode, predicate: Predicate): boolean | null {
  const datum = node.datum as (DataPoint & {data?: DataPoint}) | undefined;
  if (datum) {
    const row = (datum.data ?? datum) as DataPoint & {i?: number};
    const i =
      typeof node.index === "number"
        ? node.index
        : typeof row.i === "number"
          ? row.i
          : 0;
    return matchesChain(predicate, row, i);
  }
  const points = node.interactionPoints;
  if (!points || !points.length) return null;
  return points.some((p, k) => {
    const d = p.datum as DataPoint & {i?: number};
    return matchesChain(predicate, d, typeof d.i === "number" ? d.i : k);
  });
}

/**
    A test for the marks the chart picks out: the ones the pointer rests on
    (`hover`), the user picked (`active`), a link or legend highlights
    (`highlight`), or a box or lasso selected (`selection`), or undefined
    when none is set.
    @param viz The chart.
*/
export function emphasizedMarks(
  viz: VizInstance,
): ((node: SceneNode) => boolean) | undefined {
  const picks: Predicate[] = [];
  const highlight =
    typeof viz._highlight === "function"
      ? viz._highlight
      : referenceHighlightPredicate(viz);
  for (const f of [viz._hover, viz._active, highlight, viz._selection])
    if (typeof f === "function") picks.push(f as Predicate);
  if (!picks.length) return undefined;
  return node =>
    MARK_TYPES.has(node.type) && picks.some(p => nodeMatches(node, p) === true);
}

/**
    The rows of a matched multi-point mark's `points` that `predicate`
    matches. A mark with a datum of its own (a Line or Area, whose datum is
    its points' merged aggregate) matched as a whole, so it gives every
    point's row when no single point matches.
*/
export function pointRows(
  points: InteractionPoint[],
  predicate: Predicate,
  whole: boolean,
): DataPoint[] {
  const rows = points.map(p => p.datum);
  const own = rows.filter((d, k) =>
    matchesChain(predicate, d, typeof d.i === "number" ? d.i : k),
  );
  return own.length || !whole ? own : rows;
}

/** Each `field` the scene's `hoverMatch` labels ask about. */
function hoverFields(nodes: SceneNode[], out = new Set<string>()): Set<string> {
  for (const node of nodes) {
    if (node.hoverMatch) out.add(node.hoverMatch.field);
    const kids = (node as {children?: SceneNode[]}).children;
    if (kids) hoverFields(kids, out);
  }
  return out;
}

/**
    The values the marks `predicate` matches hold under each of `fields`
    (as strings), for the `hoverMatch` labels, read off a multi-point mark's
    points (see `pointRows`). Chrome is skipped: axis and timeline subtrees,
    and the labels themselves.
*/
function matchedValues(
  nodes: SceneNode[],
  predicate: Predicate,
  fields: Set<string>,
): Map<string, Set<string>> {
  const out = new Map([...fields].map(f => [f, new Set<string>()]));
  const add = (datum: DataPoint | undefined) => {
    for (const [field, values] of out)
      for (const v of datumValues(datum, field)) values.add(v);
  };
  const walk = (node: SceneNode) => {
    const group = node.interactionGroup;
    if (group === "axis" || group === "timeline" || node.hoverMatch) return;
    if (nodeMatches(node, predicate)) {
      if (node.hoverKeys) add(node.hoverKeys as DataPoint);
      const points = node.interactionPoints ?? [];
      if (points.length)
        pointRows(points, predicate, !!node.datum).forEach(add);
      else add(node.datum);
    }
    const kids = (node as {children?: SceneNode[]}).children;
    if (kids) kids.forEach(walk);
  };
  nodes.forEach(walk);
  return out;
}

/** The rows of the marks in `nodes` that `predicate` matches, chrome skipped. */
function matchedRows(nodes: SceneNode[], predicate: Predicate): DataPoint[] {
  const rows: DataPoint[] = [];
  const walk = (node: SceneNode) => {
    const group = node.interactionGroup;
    if (group === "axis" || group === "timeline" || node.hoverMatch) return;
    if (nodeMatches(node, predicate)) {
      const datum = node.datum as (DataPoint & {data?: DataPoint}) | undefined;
      if (datum) rows.push(datum.data ?? datum);
      else
        for (const p of node.interactionPoints ?? [])
          if (matchesChain(predicate, p.datum, 0)) rows.push(p.datum);
    }
    const kids = (node as {children?: SceneNode[]}).children;
    if (kids) kids.forEach(walk);
  };
  nodes.forEach(walk);
  return rows;
}

/**
    `predicate` for a legend: an entry also matches while a mark in `marks`
    that `predicate` matches belongs to it (see `sharesGroup`), so a hover on
    a chart's own rows (a nested node, a merged group row) reaches the entry
    its group falls under.
*/
function followMarks(
  viz: VizInstance,
  predicate: Predicate,
  marks: SceneNode[],
): Predicate {
  let member: Predicate | undefined;
  return (d, i) => {
    if (predicate(d, i)) return true;
    member ??= sharesGroup(
      viz.schema.groupBy,
      viz._legendDepth ?? 0,
      matchedRows(marks, predicate),
    );
    return member(d, i);
  };
}

/** The values `rows` hold under each of `fields` (see `_hoverFocus`). */
function focusValues(
  rows: DataPoint[],
  fields: Set<string>,
): Map<string, Set<string>> {
  return new Map(
    [...fields].map(f => [f, new Set(rows.flatMap(r => datumValues(r, f)))]),
  );
}

/**
    Dims a legend's entries the way `applyInteractionOpacity` dims chart
    marks, keeping an entry lit while a lit mark in the chart's scene
    belongs to it.
*/
export function applyLegendOpacity(
  legend: SceneNode,
  viz: VizInstance,
): SceneNode {
  return applyInteractionOpacity([legend], viz, viz._chartScene ?? [])[0];
}

/**
    Dims the nodes the chart's predicate leaves out. Given `marks`, `nodes`
    are a legend's (see `applyLegendOpacity`), whose emphasized swatches keep
    their 1px outline.
*/
export function applyInteractionOpacity(
  nodes: SceneNode[],
  viz: VizInstance,
  marks?: SceneNode[],
): SceneNode[] {
  // Precedence (hover → active → highlight) and the dim-vs-gray treatment are
  // resolved once in dimSettings; picking one source avoids ambiguous
  // compounding when several are momentarily set.
  const settings = dimSettings(viz);
  if (!settings)
    return viz._hoverBandRow === undefined ? nodes : nodes.map(bandsIn(viz));
  const {dimOpacity, gray, kind, activePredicate, hoverPredicate} = settings;
  const predicate = marks
    ? followMarks(viz, settings.predicate, marks)
    : settings.predicate;
  const fields = hoverFields(nodes);
  const focus = viz._hoverFocus;
  const values = !fields.size
    ? null
    : focus && kind === "hover" && focus.hover === viz._hover
      ? focusValues(focus.rows, fields)
      : matchedValues(nodes, predicate, fields);

  const fade = (node: SceneNode): SceneNode =>
    fadedNode(node, gray, dimOpacity);

  /** A `hoverMatch` label: kept when a matched mark holds its value, else faded. */
  const label = (node: SceneNode): SceneNode => {
    const {field, value} = node.hoverMatch!;
    return values?.get(field)?.has(String(value)) ? node : fade(node);
  };

  /** A hover band shows whatever else is active, highlighted or selected. */
  const band = (node: SceneNode): SceneNode => hoverBand(node, viz);

  /** Chrome keeps full opacity, all but its `hoverMatch` labels. */
  const chrome = (node: SceneNode): SceneNode => {
    if (node.hoverMatch) return label(node);
    const kids = (node as {children?: SceneNode[]}).children;
    return values && kids && kids.length
      ? ({...node, children: kids.map(chrome)} as SceneNode)
      : node;
  };

  const walk = (node: SceneNode): SceneNode => {
    // Axes and the timeline are chrome, not data marks — they keep full
    // opacity when a shape is hovered/selected (the whole subtree is
    // tagged), all but the discrete tick labels that follow the hover.
    const group = (node as {interactionGroup?: string}).interactionGroup;
    if (group === "axis" || group === "timeline") return chrome(node);
    if (node.hoverMatch) return label(node);
    if (node.hoverPaint) return band(node);
    // An annotation fades with the marks it is about (see `annotationTies`).
    if (node.fadeWith)
      return node.fadeWith.some(({row, i}) => matchesChain(predicate, row, i))
        ? node
        : node.fadeOpacity === undefined
          ? fade(node)
          : fadedNode(node, false, node.fadeOpacity);
    let next = node;
    const matched = nodeMatches(node, predicate);
    if (matched !== null) {
      if (!matched) {
        next = fade(node);
      } else {
        // Matched (hovered / active / highlighted) mark. Restore the v3
        // hover/active emphasis — a thicker, darker stroke — on the mark shapes
        // (not labels/groups). Highlight keeps its color-vs-gray treatment and
        // adds no outline. An active node keeps the stronger active stroke even
        // while hovered, rather than dropping to the thinner hover stroke.
        if (kind === "select") {
          if (
            hoverPredicate &&
            MARK_TYPES.has(node.type) &&
            nodeMatches(node, hoverPredicate)
          )
            next = emphasizeStroke(node, "hover", !!marks);
        } else if (kind !== "highlight" && MARK_TYPES.has(node.type)) {
          const active =
            kind === "active" ||
            (activePredicate
              ? nodeMatches(node, activePredicate) === true
              : false);
          next = emphasizeStroke(node, active ? "active" : "hover", !!marks);
        }
        // Raise the matched node above its siblings. Both renderers paint by
        // ascending `z`; restore is automatic — the next repaint rebuilds the
        // scene with no `z`. A matched mark's data label matches too (see
        // `matchesChain`), so it's raised with its mark and, emitted after it,
        // still paints on top.
        next = {...next, z: RAISE_Z} as SceneNode;
      }
    }
    // A label drawn outside its shape stays over the raised marks.
    if (node.aboveRaised) next = {...next, z: RAISE_Z + 1} as SceneNode;
    const kids = (next as {children?: SceneNode[]}).children;
    if (kids && kids.length) {
      next = {...next, children: kids.map(walk)} as SceneNode;
    }
    return next;
  };

  // A raised mark inside a Plot's clip groups comes out in front of them.
  return liftRaised(nodes.map(walk));
}
