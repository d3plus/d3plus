/**
    Windows forced-colors mode (and other high-contrast system palettes):
    whether a chart paints in the system's colors, the palette it paints
    with, and the redraw when the system turns the mode on or off.

    @module
*/

import type {Scene} from "@d3plus/render";

import {emphasizedMarks} from "./interactionOpacity.js";
import {forcedColorsScene, forcedSeriesMemo} from "./forcedColorsScene.js";
import type {ForcedPalette} from "./forcedColorsScene.js";
import type {VizInstance} from "./vizTypes.js";

/** The `forcedColors` setting: follow the system (`"auto"`), or force it on or off. */
export type ForcedColorsSetting = "auto" | boolean;

/** The CSS system colors an SVG chart paints with, by name. */
export const SYSTEM_COLORS: ForcedPalette = Object.freeze({
  canvas: "Canvas",
  canvasText: "CanvasText",
  grayText: "GrayText",
  highlight: "Highlight",
});

/** The system colors' usual values, where there is no page to resolve them. */
export const SYSTEM_COLOR_FALLBACKS: ForcedPalette = Object.freeze({
  canvas: "#ffffff",
  canvasText: "#000000",
  grayText: "#6d6d6d",
  highlight: "#0078d4",
});

/**
    Whether the system paints in forced colors (`forced-colors: active`).
    False without a `window` (server renders).
*/
export function systemForcedColors(): boolean {
  if (typeof window === "undefined" || typeof matchMedia !== "function")
    return false;
  try {
    return matchMedia("(forced-colors: active)").matches;
  } catch {
    return false;
  }
}

type ForcedHost = Pick<VizInstance, "schema" | "_ssr">;

/**
    Whether a chart paints in forced colors this draw: `forcedColors` `true`
    always, `false` never, and `"auto"` (or unset) when the system is in
    forced-colors mode (never for a server render).
*/
export function forcedColorsOn(viz: ForcedHost): boolean {
  const setting = viz.schema.forcedColors as ForcedColorsSetting | undefined;
  if (setting === true) return true;
  if (setting === false) return false;
  return !viz._ssr && systemForcedColors();
}

/**
    The system colors as concrete values, for a backend that can't paint a
    CSS system color by name (Canvas): each is read back from an element
    styled with it in `doc`, falling back to its usual value.
    @param doc The document to resolve in.
*/
export function resolveSystemColors(
  doc: Document | undefined = typeof document === "undefined"
    ? undefined
    : document,
): ForcedPalette {
  const view = doc?.defaultView;
  if (!doc?.body || !view) return SYSTEM_COLOR_FALLBACKS;
  const probe = doc.createElement("span");
  probe.style.display = "none";
  doc.body.appendChild(probe);
  const out = {} as Record<keyof ForcedPalette, string>;
  for (const key of Object.keys(SYSTEM_COLORS) as (keyof ForcedPalette)[]) {
    probe.style.color = "";
    probe.style.color = SYSTEM_COLORS[key];
    const value = probe.style.color ? view.getComputedStyle(probe).color : "";
    out[key] = value || SYSTEM_COLOR_FALLBACKS[key];
  }
  probe.remove();
  return out;
}

/**
    The palette a chart paints its forced colors with: the system colors by
    name on the SVG backend, and resolved to values on Canvas and in server
    renders.
*/
export function forcedPalette(
  viz: Pick<VizInstance, "_renderer" | "_ssr" | "_select">,
): ForcedPalette {
  if (viz._ssr) return SYSTEM_COLOR_FALLBACKS;
  if (viz._renderer !== "canvas") return SYSTEM_COLORS;
  const node = viz._select?.node?.() as Element | null | undefined;
  return resolveSystemColors(node?.ownerDocument ?? undefined);
}

/**
    Keeps a chart whose `forcedColors` is `"auto"` in step with the system:
    redraws it when forced-colors mode turns on or off. Installed once per
    chart; `unwatchForcedColors` removes it.
*/
export function watchForcedColors(viz: VizInstance): void {
  if (viz._forcedColorsWatch || viz._ssr) return;
  if (typeof window === "undefined" || typeof matchMedia !== "function") return;
  const media = matchMedia("(forced-colors: active)");
  const onChange = (): void => {
    const host = viz._select?.node?.();
    if (!host || !host.isConnected) return;
    if (forcedColorsOn(viz) !== Boolean(viz._forcedColorsDrawn)) viz.render?.();
  };
  media.addEventListener?.("change", onChange);
  viz._forcedColorsWatch = () =>
    media.removeEventListener?.("change", onChange);
}

/** Stops a chart's forced-colors watcher, if it has one. */
export function unwatchForcedColors(
  viz: Pick<VizInstance, "_forcedColorsWatch">,
): void {
  viz._forcedColorsWatch?.();
  viz._forcedColorsWatch = undefined;
}

/** The legend's hidden-entry color, when it has one without a row. */
function hiddenFill(viz: VizInstance): string | undefined {
  try {
    const value: unknown = viz.schema.hiddenColor?.();
    return typeof value === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
    The scene a chart paints this draw: repainted in forced colors when they
    are on (see `forcedColorsOn`), else the scene as it is. Records whether
    they were on, and watches the system while `forcedColors` is `"auto"`.
    @param viz The chart.
    @param scene The chart's scene.
*/
export function applyForcedColors(viz: VizInstance, scene: Scene): Scene {
  if (viz.schema.forcedColors === false || viz.schema.forcedColors === true)
    unwatchForcedColors(viz);
  else watchForcedColors(viz);
  const on = forcedColorsOn(viz);
  viz._forcedColorsDrawn = on;
  if (!on) return scene;
  viz._forcedSeries ??= forcedSeriesMemo();
  return forcedColorsScene(scene, {
    palette: forcedPalette(viz),
    memo: viz._forcedSeries,
    hidden: hiddenFill(viz),
    accent: viz._theme?.accent,
    background: !viz._tileGroup,
    emphasized: emphasizedMarks(viz),
  });
}
