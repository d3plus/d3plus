import {rtl as detectRTL} from "@d3plus/dom";

import {constant} from "../../utils/index.js";
import {inkAxis, inkGrid} from "../../utils/themeInk.js";
import {rotatedTextAnchor} from "./axisLabelAngle.js";
import type Axis from "./Axis.js";
import {insideLabels} from "./axisInside.js";
import {textEllipsis} from "../textEllipsis.js";

/** The axis color of the axis's chart theme, or one that contrasts with the background behind it. */
function contrastInk(axis: Axis): () => string {
  return () => inkAxis(axis);
}

/** The default `barConfig` (the domain line). */
export function axisBarConfig(axis: Axis): Record<string, unknown> {
  return {
    stroke: contrastInk(axis),
    "stroke-width": 1,
  };
}

/** The default `baselineBreakConfig` / `breakConfig`. */
export function axisBreakConfig(axis: Axis): Record<string, unknown> {
  return {
    angle: 30,
    gap: 5,
    lineConfig: {},
    lines: true,
    mask: true,
    size: 10,
    space: 36,
    stroke: contrastInk(axis),
    "stroke-width": 1,
  };
}

/** The default `gridConfig`. */
export function axisGridConfig(axis: Axis): Record<string, unknown> {
  return {
    stroke: () => inkGrid(axis),
    "stroke-width": 1,
  };
}

/** The default `minorGridConfig`: the grid's color, fainter. */
export function axisMinorGridConfig(axis: Axis): Record<string, unknown> {
  return {
    stroke: () => inkGrid(axis),
    "stroke-opacity": 0.5,
    "stroke-width": 1,
  };
}

/** How a cut tick label ends: as a TextBox line does, or nothing when no text fits. */
export const axisLabelEllipsis = (d: unknown): string =>
  d && (d as string).length ? textEllipsis(`${d}`) : "";

/**
    The ellipsis a cut tick label is measured and painted with: the label
    config's `ellipsis` (a string standing in for the cut line, as TextBox
    reads one), else `axisLabelEllipsis`.
*/
export function labelEllipsis(shapeConfig?: {
  labelConfig?: {ellipsis?: unknown};
}): (text: string, line: number) => string {
  const ellipsis = shapeConfig?.labelConfig?.ellipsis;
  if (typeof ellipsis === "function")
    return ellipsis as (text: string, line: number) => string;
  return typeof ellipsis === "string" ? () => ellipsis : axisLabelEllipsis;
}

/** The default `shapeConfig` (tick marks and their labels). */
export function axisShapeConfig(axis: Axis): Record<string, unknown> {
  return {
    fill: contrastInk(axis),
    height: (d: Record<string, unknown>) => (d.tick ? 8 : 0),
    label: (d: Record<string, unknown>) => d.text,
    labelBounds: (d: Record<string, unknown>) => d.labelBounds,
    labelConfig: {
      fontColor: contrastInk(axis),
      fontResize: false,
      fontSize: constant(12),
      padding: 5,
      textAnchor: () => {
        if (axis._labelRotation && axis._labelSlant)
          return rotatedTextAnchor(axis.schema.orient, axis._labelAngle);
        const rtl = detectRTL();
        // Inline labels line up with the axis line, inside the plot.
        if (insideLabels(axis))
          return (axis.schema.orient === "left") === !rtl ? "start" : "end";
        return axis.schema.orient === "left"
          ? rtl
            ? "start"
            : "end"
          : axis.schema.orient === "right"
            ? rtl
              ? "end"
              : "start"
            : axis._labelRotation
              ? rotatedTextAnchor(axis.schema.orient, axis._labelAngle)
              : "middle";
      },
      verticalAlign: () =>
        insideLabels(axis)
          ? "bottom"
          : axis.schema.orient === "bottom"
            ? "top"
            : axis.schema.orient === "top"
              ? axis._labelRotation
                ? "top"
                : "bottom"
              : "middle",
    },
    r: (d: Record<string, unknown>) => (d.tick ? 4 : 0),
    stroke: contrastInk(axis),
    strokeWidth: 1,
    width: (d: Record<string, unknown>) => (d.tick ? 8 : 0),
  };
}

/** The default `titleConfig`. */
export function axisTitleConfig(axis: Axis): Record<string, unknown> {
  return {
    fontColor: contrastInk(axis),
    fontSize: 12,
    textAnchor: "middle",
  };
}
