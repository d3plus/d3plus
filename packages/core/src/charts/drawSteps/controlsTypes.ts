/**
    The types of the `controls` and `controlsConfig` options. Types only, so
    `D3plusConfig` can name them without loading any chart code.

    @module
*/

/** Where a control shows: in the zoom panel's "More Controls" menu, at the chart's top-left beside the Back, table view, download, and search buttons, or at its top-right left of the zoom buttons. */
export type ControlPosition = "menu" | "top-left" | "top-right";

/** One choice of a `"buttons"`, `"select"`, or `"checkbox"` control. */
export interface ControlOption<Patch = Record<string, unknown>> {
  /** Its text. */
  label: string;
  /** What the control's `value` names it by. Defaults to its `label`. */
  value?: string | number;
  /** The config merged into the chart while the option is chosen (or, for a checkbox, checked). */
  config?: Patch;
}

/** What every kind of control has. */
interface ControlBase {
  /** Its name, shown beside it and read by screen readers. */
  label: string;
  /** Where it shows, in place of `controlsConfig.position`. */
  position?: ControlPosition;
  /** Whether its changes go on the Back history (true by default); they are announced either way. */
  history?: boolean;
}

/** A row of buttons, or a dropdown: one option is chosen at a time. */
export interface ChoiceControl<
  Patch = Record<string, unknown>,
> extends ControlBase {
  type: "buttons" | "select";
  /** The choices. */
  options: ControlOption<Patch>[];
  /** The option chosen at first (its `value` or `label`). Defaults to the first. */
  value?: string | number;
}

/** A set of checkboxes: any of the options can be checked. */
export interface CheckboxControl<
  Patch = Record<string, unknown>,
> extends ControlBase {
  type: "checkbox";
  /** The choices. */
  options: ControlOption<Patch>[];
  /** The options checked at first (their `value`s or `label`s). Defaults to none. */
  value?: string | number | (string | number)[];
}

/** A slider between `min` and `max`. */
export interface SliderControl<
  Patch = Record<string, unknown>,
> extends ControlBase {
  type: "slider";
  /** The smallest value. Defaults to `0`. */
  min?: number;
  /** The largest value. Defaults to `100`. */
  max?: number;
  /** The step between values. Defaults to `1`. */
  step?: number;
  /** The value at first. Defaults to `min`. */
  value?: number;
  /** The config merged into the chart for a value. */
  config: (value: number) => Patch;
  /** Formats a value for the slider's readout. Defaults to the number as written. */
  format?: (value: number) => string;
}

/** A text input. */
export interface TextControl<
  Patch = Record<string, unknown>,
> extends ControlBase {
  type: "text";
  /** The text at first. Defaults to `""`. */
  value?: string;
  /** The config merged into the chart for the typed text (`""` when empty). */
  config: (value: string) => Patch;
  /** The hint shown while the input is empty. */
  placeholder?: string;
}

/** One control (see `controls`). */
export type ChartControl<Patch = Record<string, unknown>> =
  | ChoiceControl<Patch>
  | CheckboxControl<Patch>
  | SliderControl<Patch>
  | TextControl<Patch>;

/** A control's current value: the chosen option's key, the checked options' keys, a slider's number, or a text input's text. */
export type ControlValue = string | number | (string | number)[];

/** The `controlsConfig` options. */
export interface ControlsConfig {
  /** Where controls show when they don't set a `position` of their own. Defaults to `"menu"`. */
  position?: ControlPosition;
}

/** A control change on the Back history (`Viz._history`): the control's value before it changed. */
export interface ControlsHistoryEntry {
  kind: "controls";
  /** The control's index in `controls`. */
  index: number;
  /** For a checkbox, the one option its change toggled (each option's changes are a run of their own). */
  option?: string;
  value: ControlValue;
}
