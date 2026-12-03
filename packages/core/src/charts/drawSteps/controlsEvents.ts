/**
    What a chart's `controls` do when used, and their place in the shared
    top-left controls panel (`controlsContribution`). The zoom panel merges
    the same handlers (`controlsEvents`) for the controls it shows at the
    top-right and in its "More Controls" menu.

    @module
*/

import type Viz from "../viz/Viz.js";
import {controlPanelHtml, syncControlsDom} from "./controlsMarkup.js";
import {
  chartControls,
  currentControlValue,
  placedControls,
  setControlValue,
  toggleControlOption,
} from "./controlsState.js";
import type {Contribution} from "./topLeftControlsMarkup.js";
import {overlayHost} from "./zoomControlsMarkup.js";

/** The control element an event happened on, and the control's index. */
function target(
  e: Event,
  selector: string,
): {el: HTMLElement; index: number} | null {
  const el = (e.target as Element | null)?.closest<HTMLElement>(selector);
  if (!el) return null;
  const index = Number(el.dataset.control);
  return Number.isInteger(index) ? {el, index} : null;
}

/** Shows the new values at once in every panel, ahead of the redraw. */
function refresh(viz: Viz): void {
  const host = overlayHost(viz);
  if (host) syncControlsDom(viz, host);
}

/** A click on a button's option or a menu item: chooses it, or toggles a checkbox's. */
function onOption(viz: Viz, e: Event): void {
  const hit = target(e, ".d3plus-control-option");
  if (!hit) return;
  const key = hit.el.dataset.option ?? "";
  const control = chartControls(viz)[hit.index];
  if (control?.type === "checkbox") {
    const value = currentControlValue(viz, hit.index);
    const on = Array.isArray(value) && value.some(v => `${v}` === key);
    toggleControlOption(viz, hit.index, key, !on);
  } else setControlValue(viz, hit.index, key);
  refresh(viz);
}

/**
    The delegated handlers of every control, for a panel's `events` map:
    clicks on buttons and menu items, a checkbox or dropdown's change, and
    a slider or text input's input.
    @param viz The chart.
*/
export function controlsEvents(
  viz: Viz,
): Record<string, Record<string, (e: Event) => void>> {
  const field =
    (selector: string, read: (el: HTMLInputElement) => unknown) =>
    (e: Event) => {
      const hit = target(e, selector);
      if (!hit) return;
      setControlValue(viz, hit.index, read(hit.el as HTMLInputElement));
      refresh(viz);
    };
  return {
    ".d3plus-control-option": {click: (e: Event) => onOption(viz, e)},
    ".d3plus-control-check": {
      change: (e: Event) => {
        const hit = target(e, ".d3plus-control-check");
        if (!hit) return;
        const box = hit.el as HTMLInputElement;
        toggleControlOption(
          viz,
          hit.index,
          box.dataset.option ?? "",
          box.checked,
        );
        refresh(viz);
      },
    },
    ".d3plus-control-select": {
      change: field(".d3plus-control-select", el => el.value),
    },
    ".d3plus-control-slider": {
      input: field(".d3plus-control-slider", el => Number(el.value)),
    },
    ".d3plus-control-text": {
      input: field(".d3plus-control-text", el => el.value),
    },
  };
}

/**
    The controls placed at the top-left, as one contribution to the shared
    top-left controls panel, after the Back, table view, download, and
    search buttons.
    @param viz The chart.
*/
export function controlsContribution(viz: Viz): Contribution | null {
  const controls = chartControls(viz);
  const placed = placedControls(viz, "top-left");
  if (!placed.length) return null;
  return {
    key: "controls",
    html: `<span style="display:inline-flex;align-items:center;gap:8px">${placed
      .map(i => controlPanelHtml(viz, controls[i], i))
      .join("")}</span>`,
    styleSignature: JSON.stringify([
      viz.schema.zoomControlStyle,
      viz.schema.zoomControlClassName,
    ]),
    events: controlsEvents(viz),
    onUpdate: (host: HTMLElement) => syncControlsDom(viz, host),
  };
}
