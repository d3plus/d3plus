/**
    Plot's default `shapeConfig` object, extracted from the constructor.

    Invoked via `plotShapeDefaults.call(this)` so the function's `this` is
    the Plot instance: arrow-function config accessors capture it lexically,
    while the method-shorthand accessors (`labelBounds`, `fontColor`, …) keep
    their dynamic call-time `this` binding — identical to when this object
    lived inline in the constructor.
*/
import {max, min, range} from "d3-array";

import {colorContrast} from "@d3plus/color";
import type {DataPoint} from "@d3plus/data";
import {rtl} from "@d3plus/dom";
import {largestRect} from "@d3plus/math";

import {isValidDate} from "../../components/Axis/timeValues.js";
import {constant} from "../../utils/index.js";
import type {VizInstance} from "../viz/vizTypes.js";
import {outsideBaselineBreak} from "./baselineBreak.js";
import {defaultSize, growsBack, outside} from "./labelPlacement.js";
import {anchorAtBase, barErrorReach} from "./barLabelConfidence.js";
import {axisValue} from "./sharedTooltip.js";
import {plotLevels} from "./plotLevels.js";
import {chartBackground} from "../viz/backgroundInk.js";
import {legibleOn} from "../../utils/themeInk.js";
import {themed} from "../../utils/theme.js";
import {vizDiscrete} from "../viz/discrete.js";
import {outlierAria} from "./outlierTooltip.js";
import {markInk} from "../../utils/markInk.js";

/** Builds the `Area` shape config; `self` is the Plot instance. */
function areaConfig(self: VizInstance) {
  return {
    label: (d: DataPoint, i: number) =>
      self.schema.stacked ? self._drawLabel(d, i) : false,
    labelBounds: (
      d: DataPoint,
      i: number,
      aes: {points: [number, number][]},
    ) => {
      // The label fits the area's plotted part, clear of any baseline break.
      const points = outsideBaselineBreak(self, aes.points);
      let r = largestRect(points, {angle: range(-20, 20, 5)});
      if (!r || r.height < 20 || r.width < 50)
        r = largestRect(points, {angle: range(-80, 80, 5)});
      if (!r) return null;
      const x = min(
        aes.points,
        (p: [number, number]) => p[0],
      ) as unknown as number;
      const y = max(
        aes.points.filter((p: [number, number]) => p[0] === x),
        (p: [number, number]) => p[1],
      ) as unknown as number;
      return {
        angle: r.angle,
        width: r.width,
        height: r.height,
        x: r.cx - r.width / 2 - x,
        y: r.cy - r.height / 2 - y,
      };
    },
    labelConfig: {
      fontMin: 6,
      fontResize: true,
      padding: 10,
    },
  };
}

/** Builds the top-level `ariaLabel` accessor; `self` is the Plot instance. */
function ariaLabelConfig(self: VizInstance) {
  // Dates and multi-level categories read as `axisValue` writes them, other
  // values as given.
  const value = (k: "x" | "y", v: unknown) =>
    isValidDate(v) || (typeof v === "string" && plotLevels(self, k))
      ? axisValue(self, k, v)
      : v;
  return (d: DataPoint, i: number) => {
    let ariaLabelStr: string;
    if (d.nested)
      ariaLabelStr = `${self._drawLabel(d.data as DataPoint, d.i as number)}`;
    else {
      ariaLabelStr = `${self._drawLabel(d, i)}`;
      if (self._x!(d, i) !== undefined)
        ariaLabelStr += `, x: ${value("x", self._x!(d, i))}`;
      if (self._y!(d, i) !== undefined)
        ariaLabelStr += `, y: ${value("y", self._y!(d, i))}`;
      if (self._x2!(d, i) !== undefined)
        ariaLabelStr += `, x2: ${value("x", self._x2!(d, i))}`;
      if (self._y2!(d, i) !== undefined)
        ariaLabelStr += `, y2: ${value("y", self._y2!(d, i))}`;
    }
    const row = (d.nested ? d.data : d) as DataPoint;
    return `${ariaLabelStr}.${outlierAria(self, row, d.nested ? (d.i as number) : i)}`;
  };
}

/** Builds the `Bar.labelConfig` block (dynamic-`this` accessors preserved). */
function barLabelConfig() {
  return {
    fontMax: 16,
    fontMin: 6,
    fontResize: true,
    fontColor(this: VizInstance, d: DataPoint, i: number) {
      if (outside.bind(this)(d, i)) {
        const bg = (
          this._backgroundConfig!.fill === "transparent"
            ? chartBackground(this)
            : this._backgroundConfig!.fill
        ) as string;
        return colorContrast(bg, this.schema.colorDefaults);
      }
      // A bar colored by its value reads against that color.
      return colorContrast(
        this._datumColor?.(d) ??
          (typeof this.schema.shapeConfig.fill === "function"
            ? this.schema.shapeConfig.fill(d, i)
            : this.schema.shapeConfig.fill),
        markInk(this),
      );
    },
    fontStroke(this: VizInstance, d: DataPoint, i: number) {
      if (outside.bind(this)(d, i)) {
        const bg = (
          this._backgroundConfig!.fill === "transparent"
            ? chartBackground(this)
            : this._backgroundConfig!.fill
        ) as string;
        return colorContrast(bg, this.schema.colorDefaults);
      }
      return "transparent";
    },
    fontStrokeWidth(this: VizInstance, d: DataPoint, i: number) {
      return outside.bind(this)(d, i) ? 0.1 : 0;
    },
    padding: 3,
    textAnchor(this: VizInstance, d: DataPoint, i: number): string {
      const other = vizDiscrete(this).charAt(0) === "x" ? "y" : "x";
      const invert = other === "y";
      const nonDiscrete: string = vizDiscrete(this).replace(
        vizDiscrete(this).charAt(0),
        other,
      );
      const negative = growsBack(this, nonDiscrete, d, i);
      const out = outside.bind(this)(d, i);
      const end = invert
        ? "middle"
        : out
          ? negative
            ? "end"
            : "start"
          : negative
            ? "start"
            : "end";
      // Inside a bar with an error bar, the label keeps to the bar's base.
      const anchor =
        !out && barErrorReach(this, d, i) !== null ? anchorAtBase(end) : end;
      return rtl()
        ? anchor === "start"
          ? "end"
          : anchor === "end"
            ? "start"
            : anchor
        : anchor;
    },
    verticalAlign(this: VizInstance, d: DataPoint, i: number): string {
      const other = vizDiscrete(this).charAt(0) === "x" ? "y" : "x";
      const invert = other === "y";
      const nonDiscrete: string = vizDiscrete(this).replace(
        vizDiscrete(this).charAt(0),
        other,
      );
      const negative = growsBack(this, nonDiscrete, d, i);
      if (!invert) return "middle";
      if (outside.bind(this)(d, i)) return negative ? "top" : "bottom";
      const end = negative ? "bottom" : "top";
      // Inside a bar with an error bar, the label keeps to the bar's base.
      return barErrorReach(this, d, i) !== null ? anchorAtBase(end) : end;
    },
  };
}

/** Builds the `Bar` shape config (dynamic-`this` `labelBounds` preserved). */
function barConfig() {
  return {
    labelBounds(
      this: VizInstance,
      d: DataPoint,
      i: number,
      s: {width: number; height: number},
    ) {
      const padding = 1;

      const width = vizDiscrete(this) === "y" ? "width" : "height";
      const height = vizDiscrete(this) === "y" ? "height" : "width";

      const other = vizDiscrete(this).charAt(0) === "x" ? "y" : "x";
      const invert = other === "y";
      const nonDiscrete = vizDiscrete(this).replace(
        vizDiscrete(this).charAt(0),
        other,
      );
      const axis = nonDiscrete === "y" ? this._yAxis! : this._xAxis!;
      const range = axis._d3Scale!.range();
      const space = Math.abs(range[1] - range[0]);
      const negative = growsBack(this, nonDiscrete, d, i);

      if (outside.bind(this)(d, i)) {
        // A label outside a bar with an error bar starts past the whisker.
        const reach = barErrorReach(this, d, i) ?? 0;
        return {
          [width]: Math.max(0, space - s[width] - reach),
          [height]: s[height],
          x: invert
            ? -s.width / 2
            : negative
              ? -space
              : s.width + padding + reach,
          y: invert
            ? negative
              ? s.height + padding + reach
              : -space
            : -s.height / 2 + 1,
        };
      }
      return {
        [width]: s[width],
        [height]: s[height],
        x: invert
          ? -s.width / 2
          : negative
            ? this.schema.stacked
              ? padding - s.width
              : padding - s.width
            : -padding,
        y: invert
          ? negative
            ? this.schema.stacked
              ? padding
              : padding
            : -s.height + padding
          : -s.height / 2 + padding,
      };
    },
    labelConfig: barLabelConfig(),
  };
}

/** Builds the `Line` shape config; `self` is the Plot instance. */
function lineConfig(self: VizInstance) {
  return {
    curve: () =>
      vizDiscrete(self)
        ? `monotone${vizDiscrete(self).charAt(0).toUpperCase()}`
        : "linear",
    fill: constant("none"),
    labelConfig: {
      fontColor: (d: DataPoint, i: number) => {
        const c =
          typeof self.schema.shapeConfig.Line.stroke === "function"
            ? self.schema.shapeConfig.Line.stroke(d, i)
            : self.schema.shapeConfig.Line.stroke;
        // Without a Line stroke of its own, a label reads in the theme's text.
        if (c == null) return themed(self._theme, t => t.text, "rgb(0, 0, 0)");
        return legibleOn(c, Boolean(self._theme?.dark));
      },
      fontResize: false,
      padding: 5,
      textAnchor: "start",
      verticalAlign: "middle",
    },
    strokeWidth: constant(2),
  };
}

export function plotShapeDefaults(this: VizInstance) {
  return {
    Area: areaConfig(this),
    ariaLabel: ariaLabelConfig(this),
    Bar: barConfig(),
    Circle: {
      r: defaultSize.bind(this),
      // Scatter/bubble points leave a motion trail when they move between
      // frames (Timeline play). Only affects Circle/Rect marks, so Bar/Line/Area
      // plots are unaffected; opt out per chart with shapeConfig.Circle.trail.
      trail: true,
    },
    Line: lineConfig(this),
    Rect: {
      height: (d: DataPoint) => defaultSize.bind(this)(d) * 2,
      width: (d: DataPoint) => defaultSize.bind(this)(d) * 2,
      // Square scatter marks trail like Circle points do; the cone is sized to
      // the square's silhouette perpendicular to travel (corner-to-corner at
      // 45°). Opt out per chart with shapeConfig.Rect.trail: false.
      trail: true,
    },
  };
}
