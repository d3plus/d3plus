/**
    The loops a Network draws for each link from a node to itself, fanned
    out beside the node.
*/

import {
  awayFromAngle,
  isSelfLoop,
  layoutSelfLoops,
  selfLoopReach,
  widestGapAngle,
} from "../features/selfLoops.js";
import type {LoopNode, SelfLoopGeometry} from "../features/selfLoops.js";
import type {GraphLink, GraphNode} from "./graph.js";

type NetworkNode = GraphNode;
type NetworkLink = GraphLink;

/**
    The loops for each link from a node to itself, pointing into the widest
    gap between the node's other links, or away from the middle of the
    network when it has none (or always away from `center`, when given). A
    node's loops fan out side by side.
    @param at A node's position and radius.
    @param strokeWidth A loop's stroke width.
    @param center The point every loop points away from, instead.
*/
export function networkLoops(
  nodes: NetworkNode[],
  links: NetworkLink[],
  at: (n: NetworkNode) => LoopNode & {id: string},
  strokeWidth: (l: NetworkLink) => number,
  center?: [number, number],
): Map<NetworkLink, SelfLoopGeometry> {
  const loops = links.filter(l => l.datum && isSelfLoop(l));
  if (!loops.length) return new Map();
  const neighbors = new Map<string, [number, number][]>();
  for (const l of links) {
    if (!l.source || !l.target || isSelfLoop(l)) continue;
    for (const [a, b] of [
      [l.source, l.target],
      [l.target, l.source],
    ]) {
      if (!neighbors.has(a.id)) neighbors.set(a.id, []);
      const p = at(b);
      neighbors.get(a.id)!.push([p.x, p.y]);
    }
  }
  const points = nodes.map(at);
  const middle: [number, number] = [
    points.reduce((sum, n) => sum + n.x, 0) / points.length,
    points.reduce((sum, n) => sum + n.y, 0) / points.length,
  ];
  return layoutSelfLoops(loops, {
    node: l => at(l.source),
    angle: n =>
      center
        ? awayFromAngle([n.x, n.y], center)
        : widestGapAngle(
            [n.x, n.y],
            neighbors.get(n.id) ?? [],
            awayFromAngle([n.x, n.y], middle),
          ),
    reach: l => selfLoopReach(at(l.source).r),
    strokeWidth,
  });
}

/**
    Shapes each link from a node to itself as a loop (see `networkLoops`),
    pointing away from `center` when given.
*/
export function placeNetworkLoops(
  nodes: NetworkNode[],
  links: NetworkLink[],
  center?: [number, number],
): void {
  const placed = networkLoops(
    nodes,
    links,
    n => ({
      id: n.id,
      x: n.x ?? NaN,
      y: n.y ?? NaN,
      r: n.r ?? 0,
      shape: n.shape,
      width: n.width,
      height: n.height,
    }),
    l => l.size as number,
    center,
  );
  for (const [link, loop] of placed) link.loop = loop;
}
