/**
    The facts a network chart's description states: its nodes, its links,
    and its most connected node.

    @module
*/

import type {DataPoint} from "@d3plus/data";

import type {VizInstance} from "../viz/vizTypes.js";
import type {DescriptionFacts} from "./describeFacts.js";

/** One end of a link: a node id, an index into the nodes, or the node itself. */
type LinkEnd = unknown;

/** The chart's nodes: its `nodes` when given, else its drawn rows. */
function nodesOf(viz: VizInstance): DataPoint[] {
  const nodes = viz.schema.nodes;
  if (Array.isArray(nodes) && nodes.length) return nodes as DataPoint[];
  return Array.isArray(viz._filteredData) ? viz._filteredData : [];
}

/** A node's id, as the chart reads it, else its `id` field. */
function nodeId(viz: VizInstance, d: DataPoint, i: number): string {
  try {
    const id = viz._id(d, i);
    if (id !== undefined && id !== null) return String(id);
  } catch {
    // A node the chart's id accessor can't read falls back to its `id`.
  }
  return String(d.id ?? i);
}

/** The field a link names its `source` or `target` by (Chord's can differ). */
function endKey(viz: VizInstance, end: "source" | "target"): string {
  const key =
    end === "source" ? viz.schema.linksSource : viz.schema.linksTarget;
  return typeof key === "string" ? key : end;
}

/**
    The id of the node a link end refers to: a node object's id, a number
    that is an index into `nodes` (unless a node has it as its id), or the
    id itself.
*/
export function linkEndId(
  end: LinkEnd,
  nodes: DataPoint[],
  ids: string[],
  idOf: (d: DataPoint, i: number) => string,
): string | undefined {
  if (end === undefined || end === null) return undefined;
  if (typeof end === "object") {
    const at = nodes.indexOf(end as DataPoint);
    return idOf(end as DataPoint, at < 0 ? 0 : at);
  }
  const key = String(end);
  if (typeof end === "number" && !ids.includes(key) && ids[end] !== undefined)
    return ids[end];
  return key;
}

/**
    A network chart's facts: how many nodes and links it draws, and which
    node the most links touch (with how many).
*/
export function networkFacts(viz: VizInstance, type: string): DescriptionFacts {
  const nodes = nodesOf(viz);
  const links = Array.isArray(viz.schema.links)
    ? (viz.schema.links as DataPoint[])
    : [];
  const idOf = (d: DataPoint, i: number): string => nodeId(viz, d, i);
  const ids = nodes.map(idOf);
  const source = endKey(viz, "source");
  const target = endKey(viz, "target");
  const degree = new Map<string, number>();
  for (const link of links)
    for (const end of [link[source], link[target]]) {
      const id = linkEndId(end, nodes, ids, idOf);
      if (id !== undefined) degree.set(id, (degree.get(id) ?? 0) + 1);
    }
  const facts: DescriptionFacts = {
    type,
    count: nodes.length || degree.size,
    unit: "nodes",
    links: links.length,
  };
  let hub: string | undefined;
  let most = 0;
  let tied = false;
  for (const [id, n] of degree) {
    if (n > most) [hub, most, tied] = [id, n, false];
    else if (n === most) tied = true;
  }
  if (hub !== undefined && !tied && most > 1) {
    const at = ids.indexOf(hub);
    const label = at < 0 ? hub : String(viz._drawLabel(nodes[at], at) ?? hub);
    facts.hub = {label, links: most};
  }
  return facts;
}
