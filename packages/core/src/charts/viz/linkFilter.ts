/**
    Linked charts' filter mode (`link: {group, filter: true}`): the rows a
    chart picks, by its `active` marks or else its box or lasso selection,
    filter the rows of the group's other charts in filter mode,
    crossfilter-style. The picking chart collects its picked rows' `by` keys
    (see `linkValues`) and each other chart keeps them under the picking
    chart's name; a chart then draws only the rows whose `by` keys meet
    every other chart's keys. A chart is never filtered by its own pick, and
    clearing a pick clears its filter.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {chartBounds} from "../features/chartGeometry.js";
import {linkKeys, linkMembers, linkValues, resolveLink} from "./linkGroup.js";
import type {VizInstance} from "./vizTypes.js";

type Predicate = (d: DataPoint, i: number) => boolean;

/** The predicate a chart filters its link group by: its `active` marks, else its selection, else none. */
export function linkFilterSource(
  viz: Pick<VizInstance, "_active" | "_selection">,
): Predicate | null {
  if (typeof viz._active === "function") return viz._active as Predicate;
  if (typeof viz._selection === "function") return viz._selection as Predicate;
  return null;
}

/** Whether two key sets hold the same keys. */
function sameKeys(a: Set<string> | undefined, b: Set<string> | null): boolean {
  if (!a || !b) return !a && !b;
  if (a.size !== b.size) return false;
  for (const k of a) if (!b.has(k)) return false;
  return true;
}

/**
    Stores the keys `source` filters `target` to, or clears them for
    `null`. Returns whether that changed anything.
    @param target The chart filtered.
    @param source The chart whose pick filters it.
    @param keys The `by` keys of the picked rows, or `null` for no pick.
*/
export function setLinkFilter(
  target: Pick<VizInstance, "_linkFilters">,
  source: VizInstance,
  keys: Set<string> | null,
): boolean {
  const filters = target._linkFilters;
  if (sameKeys(filters?.get(source), keys)) return false;
  if (keys) (target._linkFilters ??= new Map()).set(source, keys);
  else filters?.delete(source);
  return true;
}

/** The other charts of `viz`'s link group in filter mode, when `viz` is in it too. */
function filterPeers(viz: VizInstance): VizInstance[] {
  const link = resolveLink(viz);
  if (!link?.filter) return [];
  return linkMembers(link.group).filter(
    member => member !== viz && resolveLink(member)?.filter,
  );
}

/** The `by` keys of the rows `viz` picks, or `null` when it picks none. */
function pickedKeys(viz: VizInstance): Set<string> | null {
  const link = resolveLink(viz);
  const predicate = linkFilterSource(viz);
  return link && predicate ? linkValues(viz, link.by, predicate) : null;
}

/**
    Filters the rest of `viz`'s link group to the rows `viz` picks now (see
    `linkFilterSource`), and redraws each chart whose filter changed. Does
    nothing unless `viz` is in filter mode.
    @param viz The chart whose pick changed.
*/
export function broadcastLinkFilter(viz: VizInstance): void {
  const peers = filterPeers(viz);
  if (!peers.length) return;
  const keys = pickedKeys(viz);
  for (const peer of peers)
    if (setLinkFilter(peer, viz, keys) && peer._select) peer.render?.();
}

/**
    Takes in the filters of the charts already in `viz`'s link group, for a
    chart that has just joined it in filter mode.
    @param viz The chart that joined.
*/
export function joinLinkFilters(viz: VizInstance): void {
  for (const peer of filterPeers(viz)) {
    const keys = pickedKeys(peer);
    if (keys) setLinkFilter(viz, peer, keys);
  }
}

/**
    The row filter `viz`'s link group sets on it: a row passes when its `by`
    keys meet the keys of every chart filtering it. Undefined when nothing
    filters it.
    @param viz The chart.
*/
export function linkRowFilter(viz: VizInstance): Predicate | undefined {
  const filters = viz._linkFilters;
  if (!filters?.size) return undefined;
  const link = resolveLink(viz);
  if (!link?.filter) return undefined;
  const sets = Array.from(filters.values());
  return (d, i) => {
    const keys = linkKeys(link.by(d, i));
    return sets.every(set => keys.some(k => set.has(k)));
  };
}

/** The ids each `active` predicate `clickLinkFilter` made picks. */
const clickedIds = new WeakMap<Predicate, Set<string>>();

/** The chart a viewer last picked marks in by clicking, which Escape clears. */
let lastClicked: WeakRef<VizInstance> | null = null;

/**
    A click on a mark of a chart in filter mode, when the click has nothing
    to drill into: makes the mark's group the chart's `active` one (which
    filters the rest of its link group), or with `toggle` (a Shift-click)
    adds it to the active groups or takes it out; clicking the only active
    group again clears it. Returns whether the chart is in filter mode.
    @param viz The chart.
    @param d The clicked mark's row.
    @param i Its index.
    @param toggle Add the group to the active ones, or take it out.
*/
export function clickLinkFilter(
  viz: VizInstance,
  d: DataPoint,
  i: number,
  toggle = false,
): boolean {
  if (!resolveLink(viz)?.filter || typeof viz._id !== "function") return false;
  const keys = linkKeys(viz._id(d, i));
  const current =
    typeof viz._active === "function"
      ? (clickedIds.get(viz._active as Predicate) ?? new Set<string>())
      : new Set<string>();
  const next = new Set(toggle ? current : []);
  const same = keys.every(k => current.has(k)) && current.size === keys.length;
  if (toggle) for (const k of keys) next[current.has(k) ? "delete" : "add"](k);
  else if (!same) for (const k of keys) next.add(k);
  let predicate: Predicate | false = false;
  if (next.size) {
    predicate = (h, hi) => linkKeys(viz._id(h, hi)).some(k => next.has(k));
    clickedIds.set(predicate, next);
  }
  (viz as unknown as {active(_: Predicate | false): unknown}).active(predicate);
  if (next.size) lastClicked = new WeakRef(viz);
  else if (lastClicked?.deref() === viz) lastClicked = null;
  return true;
}

/**
    Clears the `active` marks of a chart in filter mode, which clears the
    filter they set on the rest of its link group. Returns whether there
    was a pick to clear.
    @param viz The chart.
*/
export function clearLinkFilterPick(viz: VizInstance): boolean {
  if (!resolveLink(viz)?.filter || typeof viz._active !== "function")
    return false;
  if (lastClicked?.deref() === viz) lastClicked = null;
  (viz as unknown as {active(_: false): unknown}).active(false);
  return true;
}

/**
    Escape clears the marks a viewer last picked by clicking, in the chart
    they picked them in (see `clickLinkFilter`). Returns whether it cleared
    them.
    @param viz The chart.
    @param event The key press.
*/
export function escapeLinkFilter(
  viz: VizInstance,
  event: KeyboardEvent,
): boolean {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  if (lastClicked?.deref() !== viz) return false;
  return clearLinkFilterPick(viz);
}

/**
    A click on no mark within the chart area of a chart in filter mode
    clears its picked marks (see `clearLinkFilterPick`), unless Shift is
    held or a select tool is on (a click on no mark clears the selection
    then). A drag that zooms, pans, or draws a box or lasso ends in no
    click. Returns whether it cleared them.
    @param viz The chart.
    @param point The click, in the chart surface's coordinates.
    @param event The click.
*/
export function linkFilterBackgroundClick(
  viz: VizInstance,
  point: [number, number],
  event?: MouseEvent,
): boolean {
  if (event?.shiftKey || viz._selectTool || !viz._margin) return false;
  const {width, height} = chartBounds(viz);
  const {left, top} = viz._margin;
  const [x, y] = point;
  if (x < left || x > left + width || y < top || y > top + height) return false;
  return clearLinkFilterPick(viz);
}
