import {assign} from "@d3plus/dom";

import {inkBackground, inkText} from "../../utils/themeInk.js";
import {signalColor, themed} from "../../utils/theme.js";
import TextBox from "../TextBox.js";
import type Timeline from "./Timeline.js";

const colorMid = "#bbb";
const accentDefault = "#228be6";

/** A button's fill: white, or the theme's background once it is forced or dark. */
function buttonFill(tl: Timeline): string {
  return tl._theme?.painted || tl._theme?.dark ? inkBackground(tl) : "#fff";
}

/** The selection and handle color: the theme's `accent`. */
const accent = (tl: Timeline) => () =>
  themed(tl._theme, t => t.accent, accentDefault);

/**
    A copy of `values` (dates, years or pixel positions) in ascending order.
    A `reverse` timeline lays its ticks out from latest to earliest, but its
    selections, defaults and playback run from earliest to latest.
*/
export function byValue<T>(values: T[]): T[] {
  return values.slice().sort((a, b) => Number(a) - Number(b));
}

/**
    The brush overlay's cursor: `brushCursor`, or what it returns when given
    the presentation drawn (`"ticks"` or `"buttons"`).
*/
export function brushOverlayCursor(tl: Timeline): string | null {
  const cursor = tl.schema.brushCursor as
    string | ((mode: string) => string) | null | undefined;
  return typeof cursor === "function"
    ? cursor(tl._buttonBehaviorCurrent)
    : (cursor ?? null);
}

/**
    Builds the play/pause TextBox. The button's visual is composed into the
    scene in compute mode; its click is wired to `Timeline._togglePlay` via a
    DOM hit target in `renderPlayButton` (the scene path mounts no per-node
    listeners, so a handler on the TextBox itself would never fire).
*/
function buildPlayButton(): TextBox {
  return new TextBox();
}

/** Assembles the per-tick shapeConfig overrides (button vs. tick mode). */
function timelineShapeConfig(tl: Timeline): Record<string, unknown> {
  return {
    labelBounds: (d: Record<string, unknown>) =>
      tl._buttonBehaviorCurrent === "buttons"
        ? {
            x: (d.labelBounds as Record<string, unknown>).x,
            y: -tl.schema.buttonHeight / 2 + 1,
            width: (d.labelBounds as Record<string, unknown>).width,
            height: tl.schema.buttonHeight,
          }
        : d.labelBounds,
    labelConfig: {
      fontColor: () => inkText(tl),
      fontSize: () => 12,
      verticalAlign: () =>
        tl._buttonBehaviorCurrent === "buttons" ? "middle" : "top",
    },
    fill: () =>
      tl._buttonBehaviorCurrent === "buttons" ? buttonFill(tl) : colorMid,
    stroke: () =>
      tl._buttonBehaviorCurrent === "buttons" ? colorMid : "transparent",
    height: (d: Record<string, unknown>) =>
      tl._buttonBehaviorCurrent === "buttons"
        ? tl.schema.buttonHeight
        : d.tick
          ? tl.schema.handleSize
          : 0,
    width: (d: Record<string, unknown>) =>
      tl._buttonBehaviorCurrent === "buttons"
        ? tl._ticksWidth / tl._availableTicks.length
        : d.tick
          ? tl.schema.domain.map(Number).includes(d.id as number)
            ? 2
            : 1
          : 0,
    y: (d: Record<string, unknown>) =>
      tl._buttonBehaviorCurrent === "buttons"
        ? tl.schema.align === "middle"
          ? tl.schema.height / 2
          : tl.schema.align === "start"
            ? tl._margin.top + tl.schema.buttonHeight / 2
            : tl.schema.height - tl.schema.buttonHeight / 2 - tl._margin.bottom
        : d.y,
    rx: (d: Record<string, unknown>) =>
      tl._buttonBehaviorCurrent === "buttons"
        ? 0
        : tl.schema.domain.map(Number).includes(d.id as number)
          ? 1
          : 0,
    ry: (d: Record<string, unknown>) =>
      tl._buttonBehaviorCurrent === "buttons"
        ? 0
        : tl.schema.domain.map(Number).includes(d.id as number)
          ? 1
          : 0,
  };
}

/**
    Sets the Timeline-specific defaults that override the inherited Axis config,
    mirroring the original constructor body exactly.
*/
export function initTimelineDefaults(tl: Timeline): void {
  tl.schema.brushFilter = (event: unknown) => {
    const e = event as Record<string, unknown>;
    return !e.button && (e.detail as number) < 2;
  };
  tl.schema.domain = [2001, 2010];
  tl.schema.gridSize = 0;
  // A timeline labels its ticks on one tier.
  tl.schema.timeLevels = false;
  tl.schema.handleConfig = {
    fill: () => signalColor(tl, "neutral"),
    stroke: accent(tl),
    "stroke-width": 2,
    rx: 2,
    ry: 2,
  };
  tl.schema.height = 100;
  tl.schema.labelOffset = false;
  tl._labelRotationSetting = false;
  tl.schema.on = {};
  tl.orient("bottom");
  tl._playButtonClass = buildPlayButton();
  tl.schema.playButtonConfig = {
    fontColor: () => inkText(tl),
    fontSize: 15,
    text: () => (tl._playTimer ? "\u23F8" : "\u23F5"),
    textAnchor: "middle",
    verticalAlign: "middle",
  };
  tl.schema.selectionConfig = {
    fill: accent(tl),
    "fill-opacity": () => (tl._buttonBehaviorCurrent === "buttons" ? 0.3 : 1),
    "stroke-width": 0,
  };
  tl.schema.shape = "Rect";
  tl.schema.barConfig = assign({}, tl.schema.barConfig, {
    stroke: () =>
      tl._buttonBehaviorCurrent === "buttons" ? "transparent" : colorMid,
    "stroke-width": () => (tl._buttonBehaviorCurrent === "buttons" ? 0 : 1),
  });
  tl.schema.shapeConfig = assign(
    {},
    tl.schema.shapeConfig,
    timelineShapeConfig(tl),
  );
  tl._buttonBehaviorCurrent = "auto";
  tl._hiddenHandles = false;
  tl._paddingLeft = 0;
  tl._ticksWidth = 0;
}
