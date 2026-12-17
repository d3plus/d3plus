/**
    `priestleyEmit` — one rect per band + label TextNodes (drawLabel at
    the band center).
*/

import {colorContrast} from "@d3plus/color";
import type {DataPoint} from "@d3plus/data";
import type {SceneNode} from "@d3plus/render";

import constant from "../../utils/constant.js";
import {emitLabels} from "../../shapes/emitLabels.js";
import {
  userLabelConfig,
  textureFill,
  shapeConfigFor,
  resolveAccessor,
} from "../features/emitHelpers.js";
import {backgroundImageNodes} from "../features/backgroundImageEmit.js";
import type {ChartEmit} from "../definition/ChartDefinition.js";
import {bandTicks, TICK_FIELD} from "./applyLayout.js";
import type {PriestleyDatum} from "./applyLayout.js";
import {pairLabels} from "../features/labelLayering.js";
import {markInk} from "../../utils/markInk.js";

export const priestleyEmit: ChartEmit = pairLabels(({viz, shapeData}) => {
  const data = (shapeData ?? []) as PriestleyDatum[];
  if (!data.length) return [];
  const xScale = viz.ctx.xScale as (v: number | Date) => number;
  const yScale = viz.ctx.yScale as (k: string) => number;
  const bandWidth = viz.ctx.bandWidth as number;
  const ticks = (viz.ctx.ticks ?? []) as unknown[];
  const sc = shapeConfigFor(viz, "Rect");

  const rectNodes: SceneNode[] = data.map((d, k) => {
    // The row's position in the data, as the start/end accessors read it.
    const i = d.i;
    const fill = resolveAccessor<string>(sc.fill, d.data, i);
    const stroke = resolveAccessor<string>(sc.stroke, d.data, i);
    const strokeWidth = resolveAccessor<number>(sc.strokeWidth, d.data, i);
    const ariaLabel = `${viz._drawLabel(d.data, i)}, ${d.start} - ${d.end}.`;
    const w = Math.abs(xScale(d.end) - xScale(d.start));
    const width = w > 2 ? w - 2 : w;
    // Translate each band to its left edge + lane center and keep the rect's
    // left edge at local x=0 (centered vertically) — a horizontal Bar's
    // geometry. The shared collapse() then grows the band in from its start
    // edge (left→right) instead of from its center.
    const left =
      xScale(d.start) + (xScale(d.end) - xScale(d.start)) / 2 - width / 2;
    const top = (yScale(String(d.lane)) ?? 0) + bandWidth / 2;
    return {
      type: "rect",
      shapeType: "Bar",
      key: `priestley-${d.id}-${k}`,
      transform: {x: left, y: top},
      x: 0,
      y: -bandWidth / 2,
      width,
      height: bandWidth,
      datum: d.data,
      index: i,
      // Lights the labels of the ticks the band spans.
      hoverKeys: {[TICK_FIELD]: bandTicks(ticks, d)},
      paint: {
        fill: textureFill(sc, d.data, i, fill),
        stroke,
        strokeWidth,
      },
      aria: {label: ariaLabel},
    } as SceneNode;
  });

  const labelNodes = emitLabels({
    data: data as unknown as DataPoint[],
    label: (_d, i) => viz._drawLabel(data[i].data, data[i].i),
    x: (_d, i) => {
      const d = data[i];
      return xScale(d.start) + (xScale(d.end) - xScale(d.start)) / 2;
    },
    y: (_d, i) => (yScale(String(data[i].lane)) ?? 0) + bandWidth / 2,
    aes: (_d, i) => {
      const d = data[i];
      const w = Math.abs(xScale(d.end) - xScale(d.start));
      return {width: w > 2 ? w - 2 : w, height: bandWidth};
    },
    rotate: constant(0),
    id: (_d, i) => `priestley-label-${data[i].id}-${i}`,
    labelBounds: (_d, _i, aes) => {
      const {width, height} = aes as {width: number; height: number};
      return {x: -width / 2, y: -height / 2, width, height};
    },
    labelConfig: {
      fontColor: (d: {data?: PriestleyDatum}) => {
        const pd = (d.data ?? d) as PriestleyDatum;
        const fill = resolveAccessor<string>(sc.fill, pd.data, pd.i);
        return colorContrast(
          typeof fill === "string" ? fill : "rgb(255, 255, 255)",
          markInk(viz),
        );
      },
      fontResize: false,
      textAnchor: "start",
      verticalAlign: "top",
      ...userLabelConfig(viz, "Rect"),
    },
  });

  const imageNodes = backgroundImageNodes(sc, rectNodes, k => [
    data[k].data,
    k,
  ]);

  return [...rectNodes, ...imageNodes, ...labelNodes];
});
