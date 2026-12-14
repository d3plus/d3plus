import {merge} from "d3-array";
import type {DataPoint} from "@d3plus/data";
import {legendSnapshot, recordLegendChange} from "../viz/history.js";
import {broadcastLegend} from "../viz/linkGroup.js";
import {legendEntryIds} from "../glyph/glyphData.js";
import {setCursor} from "../viz/setCursor.js";
import {tooltipEnabled} from "../viz/tooltipEnabled.js";
import type Viz from "../viz/Viz.js";
import type {VizInstance} from "../viz/vizTypes.js";

/**
    @module clickLegend
    On click event for all legend shapes in a Viz. A click that changes what
    is hidden or solo'd goes on the chart's Back history (see `legendHistory`).
    @private
*/
export default function (
  this: Viz,
  d: DataPoint,
  i: number,
  x: DataPoint,
  event: MouseEvent,
): void {
  setCursor(this, "auto");
  if (tooltipEnabled(this, d, i, true)) this._tooltipClass.data([]).render();

  const viz = this as unknown as VizInstance;
  // A chart drawing glyphs hides and solos wedge values (see `legendEntryIds`).
  const id = legendEntryIds(viz, d, i) as (string | number)[];
  const hiddenIndex = this._hidden.indexOf(id[0]);
  const soloIndex = this._solo.indexOf(id[0]);
  const dataLength = merge(
    this._legendClass
      .data()
      .map((d: DataPoint, i: number) => legendEntryIds(viz, d, i)),
  ).length;

  const inverted = this.schema.legendFilterInvert.bind(this)(this);

  const before = legendSnapshot(viz);
  const rerender = (): void => {
    recordLegendChange(viz, before);
    broadcastLegend(viz);
    this.render();
  };

  if (inverted) {
    if (event.shiftKey) {
      if (hiddenIndex < 0 && !this._solo.length) {
        this._hidden = this._hidden.concat(id);
        if (soloIndex >= 0) this._solo = [];
        if (this._hidden.length === dataLength) this._hidden = [];
        rerender();
      } else if (soloIndex >= 0) {
        this._solo = [];
        this._hidden = [];
        rerender();
      }
    } else {
      if (soloIndex < 0 && this._hidden.length < dataLength - 1) {
        this._solo = id;
        this._hidden = [];
      } else {
        this._solo = [];
        this._hidden = [];
      }
      rerender();
    }
  } else {
    if (event.shiftKey && soloIndex < 0) {
      this._solo = id;
      this._hidden = [];
      rerender();
    } else if (!event.shiftKey) {
      if (hiddenIndex >= 0) {
        this._hidden = this._hidden.filter(
          (h: string | number) => !id.includes(h),
        );
      } else if (soloIndex >= 0) {
        this._solo = [];
        this._hidden = [];
      } else if (this._solo.length && soloIndex < 0) {
        this._solo = this._solo.concat(id);
        if (this._solo.length === dataLength) this._solo = [];
      } else {
        this._hidden = this._hidden.concat(id);
        if (this._hidden.length === dataLength) this._hidden = [];
      }
      rerender();
    }
  }
}
