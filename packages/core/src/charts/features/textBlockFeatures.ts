/**
    The `note` (a units line above the chart body, under the title,
    subtitle, and total) and the `footer` (a source line under the chart),
    as FeatureModules laid out like the title.
*/
import type {DataPoint} from "@d3plus/data";

import type {VizInstance} from "../viz/vizTypes.js";
import {textBlockLayout} from "./features.js";
import type {FeatureModule} from "./features.js";

/**
    The text of a `note` or `footer` setting for the chart's rows: its
    string, or what its function returns for them, or false when it is
    unset or empty.
    @param setting The schema accessor (a constant-wrapped string or a function of the rows).
    @param data The chart's rows.
*/
export function textBlockText(
  setting: ((data: DataPoint[]) => unknown) | undefined | false,
  data: DataPoint[],
): string | false {
  if (typeof setting !== "function") return false;
  const text = setting(data);
  if (text === undefined || text === null || text === false) return false;
  const value = `${text}`;
  return value.trim() ? value : false;
}

/** The rows a text block reads: the chart's filtered data. */
const rows = (viz: VizInstance): DataPoint[] => viz._filteredData || [];

/** The note, a line of text claiming the top margin below the total. */
export const noteFeature: FeatureModule = {
  name: "note",
  configFields: ["note", "noteConfig", "notePadding"],
  layout: ctx =>
    textBlockLayout(ctx, {
      panelKey: "viz-note",
      getText: viz => textBlockText(viz.schema.note, rows(viz)),
      textClassKey: "_noteClass",
      configKey: "noteConfig",
      paddingMethod: "notePadding",
    }),
};

/** The footer, a line of text claiming the bottom margin under everything else. */
export const footerFeature: FeatureModule = {
  name: "footer",
  configFields: ["footer", "footerConfig", "footerPadding"],
  layout: ctx =>
    textBlockLayout(ctx, {
      panelKey: "viz-footer",
      getText: viz => textBlockText(viz.schema.footer, rows(viz)),
      textClassKey: "_footerClass",
      configKey: "footerConfig",
      paddingMethod: "footerPadding",
      side: "bottom",
    }),
};
