/**
    The marks of `microCharts.ts` as inline SVG markup, for HTML that draws
    them in place of a scene (the table view's cells).

    @module
*/
import type {Paint, SceneNode} from "@d3plus/render";

/** A number as short attribute text. */
const num = (n: number): string => `${Math.round(n * 100) / 100}`;

/** Points as an SVG `points` list. */
const pointList = (points: [number, number][]): string =>
  points.map(([x, y]) => `${num(x)},${num(y)}`).join(" ");

/** Escapes a value for a double-quoted attribute. */
const attr = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** A node's paint as SVG presentation attributes. */
export function paintAttrs(paint: Paint | undefined): string {
  if (!paint) return "";
  const out: string[] = [];
  if (paint.fill !== undefined) out.push(`fill="${attr(paint.fill)}"`);
  if (paint.fillOpacity !== undefined)
    out.push(`fill-opacity="${num(paint.fillOpacity)}"`);
  if (paint.stroke !== undefined) out.push(`stroke="${attr(paint.stroke)}"`);
  if (paint.strokeWidth !== undefined)
    out.push(`stroke-width="${num(paint.strokeWidth)}"`);
  if (paint.strokeOpacity !== undefined)
    out.push(`stroke-opacity="${num(paint.strokeOpacity)}"`);
  if (paint.opacity !== undefined) out.push(`opacity="${num(paint.opacity)}"`);
  return out.length ? ` ${out.join(" ")}` : "";
}

/**
    One node as an SVG element: rects, circles, lines (straight segments),
    and areas (a polygon of the topline then the baseline back). Other node
    types draw nothing.
*/
export function nodeMarkup(node: SceneNode): string {
  const paint = paintAttrs(node.paint);
  switch (node.type) {
    case "rect":
      return `<rect x="${num(node.x)}" y="${num(node.y)}" width="${num(Math.max(0, node.width))}" height="${num(Math.max(0, node.height))}"${paint}/>`;
    case "circle":
      return `<circle cx="${num(node.cx)}" cy="${num(node.cy)}" r="${num(node.r)}"${paint}/>`;
    case "line":
      return node.points.length > 1
        ? `<polyline points="${pointList(node.points)}" fill="none"${paint.replace(/ fill="[^"]*"/, "")} stroke-linejoin="round" stroke-linecap="round"/>`
        : "";
    case "area":
      return `<polygon points="${pointList([...node.topline, ...[...node.baseline].reverse()])}"${paint}/>`;
    default:
      return "";
  }
}

/** Nodes drawn into a `width` × `height` inline SVG, hidden from assistive technology. */
export function microSvg(
  nodes: SceneNode[],
  width: number,
  height: number,
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}" aria-hidden="true" focusable="false" style="display:block;overflow:visible;">${nodes.map(nodeMarkup).join("")}</svg>`;
}
