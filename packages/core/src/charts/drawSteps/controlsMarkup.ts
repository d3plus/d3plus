/**
    The markup of a chart's `controls`: in a panel (the top-left controls, or
    the zoom panel at the top-right), a small label beside native form
    elements and buttons styled like the range buttons; in the "More
    Controls" menu, a small label over menu items (a row of buttons as
    `menuitemradio`s, checkboxes as `menuitemcheckbox`es) or the native
    form element. The markup never holds a control's value: the panel sets
    each one from the chart on every paint (see `syncControlsDom`), so a
    change never rewrites it, keeping focus and an open menu as they are.

    @module
*/

import {fontFamily, fontFamilyStringify} from "@d3plus/text";

import type Viz from "../viz/Viz.js";
import {escapeHtml} from "./controlButtonStyle.js";
import {formatSlider} from "./controlsAnnounce.js";
import {
  chartControls,
  currentControlValue,
  optionKey,
  sliderRange,
} from "./controlsState.js";
import type {ChartControl, ControlValue} from "./controlsTypes.js";
import {paintRangeButton, RANGE_BUTTON_GAP} from "./zoomRangeRow.js";
import {
  paintZoomMenuItem,
  styleText,
  zoomMenuItemStyle,
} from "./zoomMenuStyle.js";

const FONT = fontFamilyStringify(fontFamily);

/** A control in a panel: its label beside its buttons or form element, taking the pointer back from the panel. */
export const CONTROL_PANEL_STYLE: Record<string, string> = {
  display: "inline-flex",
  "align-items": "center",
  gap: "4px",
  "pointer-events": "auto",
  "white-space": "nowrap",
};

/** A control's label in a panel: small and muted, in the page's text color. */
export const CONTROL_LABEL_STYLE: Record<string, string> = {
  color: "CanvasText",
  font: `600 11px/1 ${FONT}`,
  opacity: "0.7",
};

/** A dropdown or text input, as tall as the zoom buttons. */
export const CONTROL_FIELD_STYLE: Record<string, string> = {
  "box-sizing": "border-box",
  font: `11px/1.2 ${FONT}`,
  height: "20px",
  margin: "0",
  "max-width": "160px",
};

/** A slider. */
export const CONTROL_SLIDER_STYLE: Record<string, string> = {
  height: "20px",
  margin: "0",
  width: "96px",
};

/** A checkbox's text beside its box. */
const CHECK_LABEL_STYLE: Record<string, string> = {
  "align-items": "center",
  color: "CanvasText",
  cursor: "pointer",
  display: "inline-flex",
  font: `11px/1 ${FONT}`,
  gap: "3px",
};

/** A control's label in the menu, over its items. */
const MENU_LABEL_STYLE: Record<string, string> = {
  display: "block",
  font: `11px/1.2 ${FONT}`,
  opacity: "0.8",
  padding: "4px 10px 2px",
  "white-space": "nowrap",
};

/** A form element in the menu, inset like the items' text. */
const MENU_FIELD_ROW_STYLE: Record<string, string> = {
  "align-items": "center",
  display: "flex",
  gap: "6px",
  padding: "0 10px 4px",
};

/** A slider's value readout. */
function outputHtml(control: ChartControl, index: number): string {
  const {min, max} = sliderRange(control);
  const chars = Math.max(
    formatSlider(control, min).length,
    formatSlider(control, max).length,
  );
  return `<output class="d3plus-control-output" data-control="${index}" aria-hidden="true" style="${styleText(CONTROL_LABEL_STYLE, {opacity: "1", "font-weight": "400", "min-width": `${chars}ch`, "font-variant-numeric": "tabular-nums"})}"></output>`;
}

/** The attributes shared by every form element of control `index`. */
function fieldAttrs(index: number, cls: string, style: string): string {
  return `class="${cls}" data-control="${index}" style="${style}"`;
}

/** A slider's `<input type="range">`. */
function sliderHtml(
  control: ChartControl,
  index: number,
  extra: string,
): string {
  const {min, max, step} = sliderRange(control);
  return `<input type="range" ${fieldAttrs(index, `${extra}d3plus-control-slider`, styleText(CONTROL_SLIDER_STYLE))} min="${min}" max="${max}" step="${step}"`;
}

/** A text input. */
function textHtml(control: ChartControl, index: number, extra: string): string {
  const hint =
    control.type === "text" && control.placeholder
      ? ` placeholder="${escapeHtml(control.placeholder)}"`
      : "";
  return `<input type="text" autocomplete="off" spellcheck="false" ${fieldAttrs(index, `${extra}d3plus-control-text`, styleText(CONTROL_FIELD_STYLE, {width: "96px", padding: "0 4px"}))}${hint}`;
}

/** A dropdown, with one `<option>` per option. */
function selectHtml(
  control: ChartControl,
  index: number,
  extra: string,
): string {
  const options = (control.type === "select" ? control.options : []).map(
    o =>
      `<option value="${escapeHtml(optionKey(o))}">${escapeHtml(o.label)}</option>`,
  );
  return `<select ${fieldAttrs(index, `${extra}d3plus-control-select`, styleText(CONTROL_FIELD_STYLE))}`.concat(
    `>${options.join("")}</select>`,
  );
}

/** The `zoomControlClassName` a chart layers onto its buttons, with a leading space. */
function extraClass(viz: Viz): string {
  return viz.schema.zoomControlClassName
    ? ` ${escapeHtml(viz.schema.zoomControlClassName)}`
    : "";
}

/**
    One control's markup for a panel (see the module doc): a group of
    buttons or checkboxes labeled by the control's label, or a `<label>`
    around the label and its dropdown, slider (with its readout beside it),
    or text input.
    @param viz The chart.
    @param control The control.
    @param index Its index in `controls`.
*/
export function controlPanelHtml(
  viz: Viz,
  control: ChartControl,
  index: number,
): string {
  const name = escapeHtml(control.label);
  const label = (hidden: boolean) =>
    `<span class="d3plus-control-label"${hidden ? ' aria-hidden="true"' : ""} style="${styleText(CONTROL_LABEL_STYLE)}">${name}</span>`;
  const style = styleText(CONTROL_PANEL_STYLE);
  const open = (tag: string, attrs = "") =>
    `<${tag} class="d3plus-control d3plus-control-${control.type}-group" data-control="${index}"${attrs} style="${style}">`;
  if (control.type === "buttons" || control.type === "checkbox") {
    const items = control.options.map(o => {
      const key = escapeHtml(optionKey(o));
      const text = escapeHtml(o.label);
      return control.type === "buttons"
        ? `<button type="button" class="d3plus-control-option${extraClass(viz)}" data-control="${index}" data-option="${key}" aria-pressed="false">${text}</button>`
        : `<label style="${styleText(CHECK_LABEL_STYLE)}"><input type="checkbox" class="d3plus-control-check" data-control="${index}" data-option="${key}" style="margin:0">${text}</label>`;
    });
    const gap = control.type === "buttons" ? RANGE_BUTTON_GAP : 6;
    return `${open("div", ` role="group" aria-label="${name}"`)}${label(true)}<span style="display:inline-flex;align-items:center;gap:${gap}px">${items.join("")}</span></div>`;
  }
  if (control.type === "slider")
    return `${open("span")}<label style="${style}">${label(false)}${sliderHtml(control, index, "")}></label>${outputHtml(control, index)}</span>`;
  const field =
    control.type === "text"
      ? `${textHtml(control, index, "")}>`
      : selectHtml(control, index, "");
  return `${open("label")}${label(false)}${field}</label>`;
}

/** A blank the size of a menu item's icon, so control items line up with the items beside icons. */
const ICON_SPACE = `<span class="zoom-menu-icon-space" aria-hidden="true" style="display:inline-block;width:12px;height:12px;flex-shrink:0"></span>`;

/**
    One control's markup for the "More Controls" menu (see the module doc):
    its label, then a `menuitemradio` per option of a row of buttons, a
    `menuitemcheckbox` per checkbox, or its form element (named by the
    control's label), which the menu's arrow keys reach like an item.
    @param control The control.
    @param index Its index in `controls`.
*/
export function controlMenuHtml(control: ChartControl, index: number): string {
  const name = escapeHtml(control.label);
  const label = `<span class="zoom-menu-control-label" aria-hidden="true" style="${styleText(MENU_LABEL_STYLE)}">${name}</span>`;
  if (control.type === "buttons" || control.type === "checkbox") {
    const role =
      control.type === "buttons" ? "menuitemradio" : "menuitemcheckbox";
    const items = control.options.map(
      o =>
        `<button type="button" role="${role}" tabindex="-1" class="zoom-menu-item d3plus-control-option" data-control="${index}" data-option="${escapeHtml(optionKey(o))}" aria-checked="false" style="${zoomMenuItemStyle(false)}">${ICON_SPACE}<span class="zoom-menu-label">${escapeHtml(o.label)}</span></button>`,
    );
    return `<span role="group" class="zoom-menu-control" data-control="${index}" aria-label="${name}" style="display:flex;flex-direction:column">${label}${items.join("")}</span>`;
  }
  const extra = "zoom-menu-field ";
  const attrs = ` tabindex="-1" aria-label="${name}"`;
  const field =
    control.type === "slider"
      ? `${sliderHtml(control, index, extra)}${attrs}>${outputHtml(control, index)}`
      : control.type === "text"
        ? `${textHtml(control, index, extra)}${attrs}>`
        : selectHtml(control, index, extra).replace(">", `${attrs}>`);
  return `<span class="zoom-menu-control" data-control="${index}" style="display:flex;flex-direction:column">${label}<span style="${styleText(MENU_FIELD_ROW_STYLE)}">${field}</span></span>`;
}

/** Whether a control's value is, or holds, an option's key. */
function holds(value: ControlValue | undefined, key: string): boolean {
  return Array.isArray(value)
    ? value.some(v => `${v}` === key)
    : `${value}` === key;
}

/** Binds a panel button's hover style once. */
function bindHover(viz: Viz, btn: HTMLElement): void {
  if (btn.dataset.controlBound) return;
  btn.dataset.controlBound = "1";
  btn.addEventListener("mouseenter", () => {
    btn.dataset.hovered = "1";
    paintRangeButton(viz, btn, true);
  });
  btn.addEventListener("mouseleave", () => {
    delete btn.dataset.hovered;
    paintRangeButton(viz, btn, false);
  });
}

/** Reflects a control's value onto its option buttons or menu items. */
function syncOption(viz: Viz, el: HTMLElement, value: ControlValue): void {
  const on = holds(value, el.dataset.option ?? "");
  el.classList.toggle("active", on);
  if (el.classList.contains("zoom-menu-item")) {
    el.setAttribute("aria-checked", String(on));
    paintZoomMenuItem(el, el === el.ownerDocument.activeElement);
    return;
  }
  el.setAttribute("aria-pressed", String(on));
  bindHover(viz, el);
  paintRangeButton(viz, el, el.dataset.hovered === "1");
}

/** Reflects a control's value onto its form element (and a slider's readout). */
function syncField(
  control: ChartControl,
  el: HTMLInputElement | HTMLSelectElement,
  value: ControlValue,
): void {
  if (el instanceof HTMLInputElement && el.type === "checkbox") {
    el.checked = holds(value, el.dataset.option ?? "");
    return;
  }
  const text = `${value}`;
  // A text input someone is typing in, or a slider being dragged, already
  // shows the value it will apply.
  const typing =
    (el.type === "text" && el === el.ownerDocument.activeElement) ||
    el.dataset.pending === "1";
  if (typing) return;
  if (el.value !== text) el.value = text;
  if (el.type === "range") showSliderValue(control, el, Number(value));
}

/**
    Shows a slider's value in its readout and `aria-valuetext`: its applied
    value, or the one it is being dragged to.
    @param control The slider.
    @param el Its `<input type="range">`.
    @param value The value to show.
*/
export function showSliderValue(
  control: ChartControl,
  el: HTMLInputElement | HTMLSelectElement,
  value: number,
): void {
  const shown = formatSlider(control, value);
  el.setAttribute("aria-valuetext", shown);
  el.parentElement?.parentElement
    ?.querySelectorAll<HTMLElement>(
      `.d3plus-control-output[data-control="${el.dataset.control}"]`,
    )
    .forEach(out => (out.textContent = shown));
}

/**
    Shows each control's current value in `host`: presses the chosen button
    (checks the chosen menu item), checks the checked checkboxes, and sets
    each dropdown, slider (and its readout), and text input. Runs on every
    paint, so the controls follow their values however they change.
    @param viz The chart.
    @param host The element holding the controls.
*/
export function syncControlsDom(viz: Viz, host: ParentNode): void {
  const controls = chartControls(viz);
  host.querySelectorAll<HTMLElement>("[data-control]").forEach(el => {
    const index = Number(el.dataset.control);
    const control = controls[index];
    if (!control) return;
    const value = currentControlValue(viz, index);
    if (value === undefined) return;
    if (el.classList.contains("d3plus-control-option"))
      syncOption(viz, el, value);
    else if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement)
      syncField(control, el, value);
  });
}

/**
    A control's width in a panel before it has been measured, for the
    default 11px text: about 7px a character of its label and options, its
    buttons (as `estimatedRangeRowWidth` counts them), checkboxes, or form
    element, and the gaps between them.
    @param control The control.
*/
export function estimatedControlWidth(control: ChartControl): number {
  const text = (s: unknown): number => `${s ?? ""}`.length * 7;
  const label = text(control.label) + 4;
  if (control.type === "buttons")
    return (
      label +
      control.options.reduce(
        (sum, o) => sum + Math.max(20, text(o.label) + 10),
        0,
      ) +
      Math.max(0, control.options.length - 1) * RANGE_BUTTON_GAP
    );
  if (control.type === "checkbox")
    return (
      label +
      control.options.reduce((sum, o) => sum + text(o.label) + 16, 0) +
      Math.max(0, control.options.length - 1) * 6
    );
  if (control.type === "slider") {
    const {min, max} = sliderRange(control);
    const chars = Math.max(
      formatSlider(control, min).length,
      formatSlider(control, max).length,
    );
    return label + 96 + 4 + chars * 7;
  }
  if (control.type === "text") return label + 96;
  return label + 100;
}
