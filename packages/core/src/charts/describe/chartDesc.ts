/**
    Which description a chart shows: the `svgDesc` it was given, the one it
    wrote from its data, or none.

    @module
*/

import type {VizInstance} from "../viz/vizTypes.js";

/** Whether a chart writes its own description: `svgDesc` unset (or `""`). */
export function describesItself(viz: Pick<VizInstance, "schema">): boolean {
  const desc = viz.schema.svgDesc;
  return desc !== false && (typeof desc !== "string" || desc === "");
}

/**
    The description the chart shows: its `svgDesc` string, the one it wrote
    from its data, or `""` with `svgDesc: false`.
*/
export function chartDesc(
  viz: Pick<VizInstance, "schema" | "_description">,
): string {
  const desc = viz.schema.svgDesc;
  if (desc === false) return "";
  if (typeof desc === "string" && desc) return desc;
  return viz._description ?? "";
}
