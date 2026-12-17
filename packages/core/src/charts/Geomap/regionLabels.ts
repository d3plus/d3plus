/**
    Geomap's `regionLabels`: each region's name, written straight inside the
    largest rectangle its main landmass holds when it fits there, else along
    its centerline when the region is long and thin enough to carry it (see
    `regionLabelGeometry.ts`), else hidden, as is a name that would sit
    under the chrome drawn inside the map (an inset legend or colorScale).
    They are laid out over the map's view (see `ChartDefinition.overlay`),
    so they keep their size and fit again as the map zooms: a zoom in
    reveals the names of smaller regions. Each carries its region's datum,
    so it fades with its region on hover.
*/
import {colorContrast} from "@d3plus/color";
import type {DataPoint} from "@d3plus/data";
import {pathBounds} from "@d3plus/math";
import type {PathNode, SceneNode} from "@d3plus/render";

import {
  annotationTextNode,
  annotationTextStyle,
  wrapAnnotationText,
  type AnnotationText,
  type TextBlock,
} from "../features/annotationText.js";
import {
  holdsBends,
  PATH_LABEL_INNER_RADIUS,
} from "../features/pathLabelBends.js";
import {
  offsetPolyline,
  polylineD,
  polylineLength,
  trimPolyline,
  uprightPoints,
  type Pt,
} from "../features/pathLabelGeometry.js";
import {pathLabelNodes} from "../features/pathLabels.js";
import type {ChartView} from "../features/sceneAnnotations.js";
import {mapper} from "../features/sceneBounds.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {bareFeature} from "./emit.js";
import {
  mainRing,
  ringCenterline,
  ringLabelRect,
  type CenterRect,
  type Centerline,
} from "./regionLabelGeometry.js";

/** The `regionLabelConfig` defaults. */
export const REGION_LABEL_DEFAULTS = {
  curved: true,
  fontSize: 11,
  fontWeight: 600,
  padding: 2,
};

/** A region's label geometry in the map's own space, for one text shape. */
interface RegionPlan {
  rect: CenterRect | null;
  line?: Centerline | null;
}

/** The plans worked out so far, by path and text shape; dropped when it grows past `PLAN_LIMIT`. */
const plans = new Map<string, RegionPlan>();
const PLAN_LIMIT = 2000;

/** The ring and centerline of each path, by its `d`. */
const lines = new Map<string, Centerline | null>();

const num = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** One way to set a name: its wrapped lines and the box they fill with padding. */
interface TextShape {
  block: TextBlock;
  width: number;
  height: number;
}

/**
    The ways a name can be set: on one line, and for a name of more than
    one word, wrapped to about half its width.
    @param text The name.
    @param style Its text style.
    @param padding Room around it, in pixels.
*/
export function regionTextShapes(
  text: string,
  style: AnnotationText,
  padding: number,
): TextShape[] {
  const shape = (maxWidth: number): TextShape => {
    const block = wrapAnnotationText(text, {...style, maxWidth});
    return {
      block,
      width: block.width + 2 * padding,
      height: block.height + 2 * padding,
    };
  };
  const one = shape(Number.MAX_SAFE_INTEGER);
  if (!/\s/.test(text.trim())) return [one];
  const two = shape(Math.ceil(one.block.width / 2) + 1);
  return two.block.lines.length > 1 ? [one, two] : [one];
}

/** Each path's ring, worked out once per path. */
function centerlineOf(d: string): Centerline | null {
  if (!lines.has(d)) {
    const ring = mainRing(d);
    lines.set(d, ring ? ringCenterline(ring) : null);
  }
  return lines.get(d)!;
}

/** The largest rectangle a path's main ring holds for a text shape, worked out once per path and shape. */
function rectOf(d: string, aspect: number): CenterRect | null {
  const key = `${aspect.toFixed(2)}|${d}`;
  const cached = plans.get(key);
  if (cached) return cached.rect;
  if (plans.size > PLAN_LIMIT) plans.clear();
  const ring = mainRing(d);
  const rect = ring ? ringLabelRect(ring, aspect) : null;
  plans.set(key, {rect});
  return rect;
}

/**
    Where a name follows a centerline at zoom `k`: the middle stretch of
    the centerline, mapped by `map`, as long as the text, offset so the
    text's middle runs along it. Null when the centerline is too short, too
    narrow anywhere along that stretch, or bends too tightly.
    @param line The centerline, in the map's space.
    @param map Maps it onto the chart.
    @param k The zoom's scale.
    @param size The text's length and font size.
*/
export function centerlineFit(
  line: Centerline,
  map: (p: Pt) => Pt,
  k: number,
  size: {length: number; fontSize: number},
): Pt[] | null {
  const points = line.points.map(map);
  const total = polylineLength(points);
  const {length, fontSize} = size;
  if (length > total * 0.9) return null;
  const from = (total - length) / 2,
    to = from + length;
  // Each point's clearance covers the stretch that ends at it.
  let walked = 0,
    before = 0;
  for (let j = 0; j < points.length; j++) {
    if (j)
      walked += Math.hypot(
        points[j][0] - points[j - 1][0],
        points[j][1] - points[j - 1][1],
      );
    if (walked >= from && before <= to && line.radii[j] * k < fontSize * 0.6)
      return null;
    before = walked;
  }
  const stretch = uprightPoints(trimPolyline(points, from, to));
  if (!holdsBends(stretch, PATH_LABEL_INNER_RADIUS * fontSize, fontSize))
    return null;
  return offsetPolyline(stretch, -fontSize * 0.35);
}

/** The text color on a region: `fontColor`, else the one that reads on its fill. */
function textColor(
  viz: VizInstance,
  node: PathNode,
  config: Record<string, unknown>,
  row: [DataPoint, number],
): string {
  const own = config.fontColor;
  if (typeof own === "function") return own(...row) as string;
  if (typeof own === "string") return own;
  const fill = node.paint?.fill;
  return colorContrast(
    typeof fill === "string" && fill !== "none" ? fill : "rgb(255, 255, 255)",
    viz.schema.colorDefaults,
  );
}

/** The name properties a feature without data is read by, in order. */
export const FEATURE_NAME_KEYS = ["name", "NAME", "Name"];

/**
    A region's name: `regionLabelConfig.label` when set (for a feature
    without data, called with `{id, feature, properties}` in place of a
    row, and no name when it throws), else the chart's label for a region
    with data and the first `FEATURE_NAME_KEYS` property for a feature
    without. Null when it has none.
    @param viz The Geomap.
    @param node The region's path.
    @param label The `regionLabelConfig.label` accessor, if any.
*/
export function regionName(
  viz: VizInstance,
  node: PathNode,
  label: unknown,
): string | null {
  const datum = node.datum as DataPoint;
  const i = num(node.index, 0);
  let raw: unknown;
  if (bareFeature(node)) {
    const feature = datum.feature as {properties?: Record<string, unknown>};
    const properties = feature.properties ?? {};
    if (typeof label === "function") {
      try {
        raw = label({id: datum.id, feature, properties}, i);
      } catch {
        raw = null;
      }
    } else
      raw = FEATURE_NAME_KEYS.map(k => properties[k]).find(
        v => typeof v === "string" && v.trim(),
      );
  } else
    raw =
      typeof label === "function" ? label(datum, i) : viz._drawLabel(datum, i);
  if (raw === undefined || raw === null || raw === false) return null;
  const text = `${raw}`.trim();
  return text ? text : null;
}

type Box = {x: number; y: number; width: number; height: number};

/** Whether two boxes overlap. */
const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/**
    The boxes a region label keeps clear of: the chrome drawn inside the
    map (an inset size legend, legend or colorScale), in chart pixels.
    @param viz The Geomap.
*/
export function regionLabelObstacles(viz: VizInstance): Box[] {
  const inset = viz._insetPlacement;
  return inset
    ? [{x: inset.x, y: inset.y, width: inset.width, height: inset.height}]
    : [];
}

/** Whether a box lies inside an area. */
const within = (
  box: {x: number; y: number; width: number; height: number},
  area: ChartView["area"],
): boolean =>
  box.x >= area.x &&
  box.y >= area.y &&
  box.x + box.width <= area.x + area.width &&
  box.y + box.height <= area.y + area.height;

/** The label nodes of one region over a view, or none when its name fits nowhere. */
function regionLabel(
  viz: VizInstance,
  node: PathNode,
  view: ChartView,
  ctx: {
    config: Record<string, unknown>;
    k: number;
    map: (p: Pt) => Pt;
    obstacles: Box[];
  },
): SceneNode[] {
  const {config, k, map, obstacles} = ctx;
  const datum = node.datum as DataPoint;
  const i = num(node.index, 0);
  const text = regionName(viz, node, config.label);
  if (!text) return [];
  const open = (box: Box) =>
    within(box, view.area) && !obstacles.some(o => overlaps(o, box));
  const style = annotationTextStyle(viz, key => config[key]);
  style.fontColor = textColor(viz, node, config, [datum, i]);
  const padding = Math.max(0, num(config.padding, 2));
  const shapes = regionTextShapes(text, style, padding);
  const b = pathBounds(node.d);
  const span = Math.max(b.width, b.height) * k;
  if (!(span >= Math.min(...shapes.map(s => s.width)))) return [];
  const key = `geomap-region-label-${node.key}`;
  for (const shape of shapes) {
    const rect = rectOf(node.d, shape.width / shape.height);
    if (!rect || rect.width * k < shape.width || rect.height * k < shape.height)
      continue;
    const [cx, cy] = map([rect.cx, rect.cy]);
    const box = {
      x: cx - shape.width / 2,
      y: cy - shape.height / 2,
      width: shape.width,
      height: shape.height,
    };
    if (!open(box)) return [];
    return [
      {
        ...annotationTextNode(shape.block, style, {
          key,
          x: cx,
          y: box.y + padding,
          align: "middle",
        }),
        aria: {hidden: true},
        datum,
        index: i,
      },
    ];
  }
  if (config.curved === false || shapes[0].block.lines.length !== 1) return [];
  const line = centerlineOf(node.d);
  const fit =
    line &&
    centerlineFit(line, map, k, {
      length: shapes[0].block.width + 2 * padding,
      fontSize: style.fontSize,
    });
  if (!fit) return [];
  const half = style.fontSize / 2;
  const xs = fit.map(p => p[0]),
    ys = fit.map(p => p[1]);
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys);
  const reach = {
    x: x0 - half,
    y: y0 - half,
    width: Math.max(...xs) - x0 + 2 * half,
    height: Math.max(...ys) - y0 + 2 * half,
  };
  if (
    !fit.every(p =>
      within({x: p[0], y: p[1], width: 0, height: 0}, view.area),
    ) ||
    obstacles.some(o => overlaps(o, reach))
  )
    return [];
  return pathLabelNodes(
    viz,
    [{key, text, d: polylineD(fit), color: style.fontColor, anchor: "middle"}],
    {
      fontColor: style.fontColor,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
    },
    {halo: false},
  ).map(n => ({
    ...n,
    interactive: false,
    aria: {hidden: true},
    datum,
    index: i,
  }));
}

/** The scale a chain of transforms draws at. */
const chainScale = (view: ChartView): number =>
  view.chain.reduce((k, t) => k * (t.scale ?? 1), 1);

/**
    The region labels over each view (see the module notes), for every
    region with a name (see `regionName`), when `regionLabels` is on.
    @param viz The Geomap.
    @param views The map's views.
*/
export function geomapRegionLabels(
  viz: VizInstance,
  views: ChartView[],
): SceneNode[] {
  if (!viz.schema.regionLabels) return [];
  const config = {
    ...REGION_LABEL_DEFAULTS,
    ...(viz.schema.regionLabelConfig as Record<string, unknown> | undefined),
  };
  const obstacles = regionLabelObstacles(viz);
  return views.flatMap(view => {
    const ctx = {
      config,
      k: chainScale(view),
      map: mapper(view.chain),
      obstacles,
    };
    const out: SceneNode[] = [];
    const walk = (nodes: SceneNode[]): void => {
      for (const node of nodes) {
        if (node.type === "group") walk(node.children);
        else if (
          node.type === "path" &&
          String(node.key).startsWith("geomap-path-") &&
          node.datum
        )
          out.push(...regionLabel(viz, node, view, ctx));
      }
    };
    walk(view.marks);
    return out.map(n => ({...n, key: `${view.key}${n.key}`}));
  });
}
