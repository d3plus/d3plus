/**
    Small multiples: each panel's title — its text, style, the band every
    panel reserves for it, and where it goes.

    @module
*/
import type {DataPoint} from "@d3plus/data";

import {backgroundInk} from "../viz/backgroundInk.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type {
  FacetCell,
  FacetValue,
  ResolvedFacetConfig,
} from "./facetConfig.js";
import {formatFacetValue} from "./facetData.js";
import type {FacetArea} from "./facetGrid.js";
import {measureFacetTitles} from "./facetScene.js";
import type {FacetTitle} from "./facetScene.js";

/** The panel titles' style: `titleConfig`, defaulting its color to contrast with the chart's background. */
export function facetTitleStyle(
  viz: Pick<VizInstance, "schema" | "_select">,
  config: ResolvedFacetConfig,
): Record<string, unknown> {
  if (config.titleConfig.fontColor !== undefined) return config.titleConfig;
  return {...config.titleConfig, fontColor: backgroundInk(viz)};
}

/**
    Each panel's title text (empty when titles are off), with dates written
    in UTC with `utc`.
*/
export function facetTitleTexts(
  config: Pick<ResolvedFacetConfig, "title">,
  panels: {value: FacetValue; data: DataPoint[]}[],
  utc = false,
): string[] {
  const {title} = config;
  const values = panels.map(p => p.value);
  return panels.map(p =>
    title === false
      ? ""
      : title
        ? `${title(p.value, p.data)}`
        : formatFacetValue(p.value, values, utc),
  );
}

/** The height every panel reserves for its title: the tallest title at its cell's width. */
export function facetTitleBand(
  viz: Pick<VizInstance, "schema">,
  texts: string[],
  cells: FacetCell[],
  style: Record<string, unknown>,
): number {
  const titles: FacetTitle[] = texts
    .map((text, i) => ({
      text,
      x: 0,
      y: 0,
      width: cells[i] ? cells[i].width : 0,
    }))
    .filter(t => t.text && t.width > 0);
  return measureFacetTitles(titles, style, viz.schema.locale);
}

/** Where a panel's title goes: above its cell, across its base area. */
export function panelTitle(
  text: string,
  cell: FacetCell,
  base: FacetArea,
  tooltip?: string,
): FacetTitle {
  return {
    text,
    x: base.x,
    y: cell.y,
    width: base.width,
    ...(tooltip ? {tooltip} : {}),
  };
}
