import {merge} from "d3-array";
import type {DataPoint} from "@d3plus/data";
import {keyTooltipAnchor} from "../features/keyTooltip.js";
import {legendLabel} from "../features/legendLabel.js";
import {legendEntryIds} from "../glyph/glyphData.js";
import {appendThresholdMembers} from "../features/thresholdMembers.js";
import {
  leadTitleWithSwatch,
  pickColor,
  pickSwatch,
} from "../features/tooltipSwatch.js";
import {ownTbody} from "../features/tooltipRows.js";
import {hoverLegendChart} from "../nested/tooltipDefaultCharts.js";
import {setMarkCursor} from "../viz/setCursor.js";
import {tooltipEnabled} from "../viz/tooltipEnabled.js";
import {hasOwnClick, hasUserClick} from "../viz/userClick.js";
import {configPrep} from "../../utils/index.js";
import type {ConfigPrepHost} from "../../utils/configPrep.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";

/**
    @module mouseMoveLegend
    Tooltip logic for a specified data point.
    @param config Optional configuration methods for the Tooltip class.
    @private
*/
export default function (
  this: Viz,
  d: DataPoint,
  i: number,
  x: DataPoint,
  event: MouseEvent & TouchEvent,
): void {
  // The entry's tooltip opens beside the legend (an entry missing from the
  // painted scene puts it at the pointer).
  const position =
    keyTooltipAnchor(
      this as unknown as VizInstance,
      this._lastScenePick?.node,
    ) ??
    (event.touches
      ? [event.touches[0].clientX, event.touches[0].clientY]
      : [event.clientX, event.clientY]);
  const viz = this as unknown as VizInstance;
  const dataLength = merge(
    this._legendClass
      .data()
      .map((d: DataPoint, i: number) => legendEntryIds(viz, d, i)),
  ).length;

  if (!d) return;
  const id = legendEntryIds(viz, d, i)[0] as string | number;

  const t = this.schema.translate;
  // does the legend have any user-defined click events?
  const userClick = hasUserClick(this, "click.legend");

  // does the legend still have our default "click.legend" event?
  // (if the user only sets "click", both functions will fire)
  const hasDefaultClick = hasOwnClick(this, "click.legend");

  // can the viz show deeper data?
  const hasDeeperLevel = this._drawDepth < this.schema.groupBy.length - 1;

  // only show the hand cursor when the entry has a click event, whether or
  // not it shows a tooltip
  setMarkCursor(this, userClick || (hasDefaultClick && hasDeeperLevel));

  if (!tooltipEnabled(this, d, i, true)) return;

  const invertedBehavior = this.schema.legendFilterInvert.bind(this)(this);

  const solo = this._solo.includes(id);
  const hidden = this._hidden.includes(id);

  // An entry lists none of the rows a hovered mark added.
  this._tooltipClass
    .data([x || d])
    .tbody(ownTbody(this._tooltipClass.tbody()))
    .footer(
      hasDefaultClick
        ? invertedBehavior
          ? (this._solo.length && !solo) || hidden
            ? t("Click to Highlight")
            : (this._solo.length === 1 && solo) ||
                this._hidden.length === dataLength - 1
              ? t("Click to Show All")
              : `${t("Click to Highlight")}<br />${t("Shift+Click to Hide")}`
          : (this._solo.length && !solo) || hidden
            ? `${t("Click to Show")}<br />${t("Shift+Click to Highlight")}`
            : (this._solo.length === 1 && solo) ||
                this._hidden.length === dataLength - 1
              ? t("Click to Show All")
              : `${t("Click to Hide")}<br />${t("Shift+Click to Highlight")}`
        : false,
    )
    .title(
      this.schema.legendConfig.label
        ? this._legendClass.label()
        : legendLabel.bind(this),
    )
    .titleSwatch(true)
    .position(position)
    .config(
      configPrep.bind(this as unknown as ConfigPrepHost)(
        this.schema.tooltipConfig,
      ),
    )
    .config(
      configPrep.bind(this as unknown as ConfigPrepHost)(
        this.schema.legendTooltip,
      ),
    );
  // A threshold bucket's entry lists what it holds.
  appendThresholdMembers(this._tooltipClass, this as unknown as VizInstance, d);
  // A tooltip chart draws in the hovered entry's color.
  this._tooltipClass._chartColors = {
    color: pickColor(this as unknown as VizInstance, this._lastScenePick),
  };
  // Unless `tooltipConfig.chart` is set, the entry's history may give it one.
  this._tooltipClass._chartDefault = hoverLegendChart(
    this as unknown as VizInstance,
    d,
    i,
  );
  // The title leads with the hovered entry's swatch, as on the chart.
  leadTitleWithSwatch(
    this._tooltipClass,
    pickSwatch(this as unknown as VizInstance, this._lastScenePick),
  ).render();
}
