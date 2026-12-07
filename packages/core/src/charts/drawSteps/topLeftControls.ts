/**
    @name topLeftControlsFeature
    Shared top-left corner control panel — mirrors the top-right
    zoom-controls panel's "N buttons, one flex-row `htmlOverlay` panel"
    composition (`zoomControls.ts`/`zoomControlsMarkup.ts`), except fed by
    independent contributor functions (`backContribution`,
    `tableViewContribution`, `saveContribution`, `searchContribution`,
    `controlsContribution`)
    rather than one feature's
    own fixed button set. A downstream branch adding a new top-left control
    appends its own contributor function to `TOP_LEFT_CONTRIBUTORS` — a
    one-line diff, not a dynamic registry.

    Runs as a post-draw `FeatureModule` (see `runVizPipeline`), the same
    slot as `zoomFeature`/`attributionFeature`: it claims zero margin and
    floats over whatever the chart already rendered. Content that needs to
    avoid it (title/subtitle/total/legend) insets around the whole panel via
    `topLeftControlsInset` (`topLeftControlsMarkup.ts`), the same way they
    already inset around the zoom panel via `zoomControlsInset`.

    @module
*/
import type {FeatureModule} from "../features/features.js";
import type Viz from "../viz/Viz.js";
import {backContribution} from "./backControl.js";
import {showsNoData} from "../viz/noData.js";
import {tableViewContribution} from "./tableViewControl.js";
import {saveContribution} from "./saveControl.js";
import {searchContribution} from "./searchControls.js";
import {controlsContribution} from "./controlsEvents.js";
import {
  buildTopLeftPanel,
  topLeftControlsBox,
  type Contribution,
} from "./topLeftControlsMarkup.js";
import {reserveZoomControlsLeft} from "./zoomControlsMarkup.js";

export type {Contribution};

/**
    Ordered list of contributors to the shared top-left panel. Order is
    visual order (left to right).
*/
export const TOP_LEFT_CONTRIBUTORS: Array<(viz: Viz) => Contribution | null> = [
  backContribution,
  tableViewContribution,
  saveContribution,
  searchContribution,
  controlsContribution,
];

/** The current, non-null contributions for a chart — computed once per layout/measurement. */
export function getTopLeftContributions(viz: Viz): Contribution[] {
  const contributions: Contribution[] = [];
  // With nothing to draw, only the back button and the controls stay (a
  // control's filter may be what left nothing to draw).
  const empty = showsNoData(viz);
  for (const fn of TOP_LEFT_CONTRIBUTORS) {
    if (empty && fn !== backContribution && fn !== controlsContribution)
      continue;
    const c = fn(viz);
    if (c) contributions.push(c);
  }
  return contributions;
}

// On a narrow chart, the zoom buttons that would reach these controls move into a menu.
reserveZoomControlsLeft(
  viz => topLeftControlsBox(viz, getTopLeftContributions(viz))?.width ?? 0,
);

export const topLeftControlsFeature: FeatureModule = {
  name: "topLeftControls",
  layout: ({viz}) => {
    const contributions = getTopLeftContributions(viz);
    if (!contributions.length) return {panel: null, margin: {}};
    return {panel: buildTopLeftPanel(viz, contributions), margin: {}};
  },
};
