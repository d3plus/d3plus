import {it} from "vitest";
import assert from "assert";
import {AxisBottom} from "../../index.ts";
import {useJsdom} from "~test/jsdom.js";

useJsdom();

/**
    d3's week ticks fall on Sundays. A time axis keeps a tick within a day
    of its data (for data stored at another time zone's midnight), so weeks
    that start on another day used to be ticked, gridlined and labeled the
    day before each week. A tick a whole number of days from its data now
    moves onto the data's date.
*/

const DAY = 864e5;

/** Renders a time axis over `dates` and returns the times it ticks. */
function ticked(dates, width = 600) {
  document.body.innerHTML = "";
  const axis = new AxisBottom()
    .scale("time")
    .width(width)
    .height(100)
    .duration(0)
    .data(dates)
    .domain([dates[0], dates[dates.length - 1]]);
  axis.render();
  return {
    ticks: axis._getTicks().map(Number),
    labels: axis._getLabels().map(Number),
  };
}

const weeks = (first, n) =>
  Array.from({length: n}, (_, i) => new Date(2026, 8, first + 7 * i));

it("ticks Monday weeks on their Mondays", () => {
  const mondays = weeks(28, 10); // Sep 28, 2026 is a Monday.
  const times = new Set(mondays.map(Number));
  const {ticks, labels} = ticked(mondays);
  assert.ok(labels.length > 2, "labels several weeks");
  for (const t of [...ticks, ...labels])
    assert.ok(times.has(t), `${new Date(t).toDateString()} is a data date`);
});

it("ticks Wednesday weeks on their Wednesdays, also when thinned", () => {
  const wednesdays = weeks(30, 60); // Sep 30, 2026 is a Wednesday.
  const times = new Set(wednesdays.map(Number));
  const {labels} = ticked(wednesdays, 400);
  assert.ok(labels.length > 2 && labels.length < 60, "thins the labels");
  for (const t of labels)
    assert.ok(times.has(t), `${new Date(t).toDateString()} is a data date`);
});

it("keeps a tick that is hours from its data, as at another time zone's midnight", () => {
  // Weekly data at 05:00, as UTC midnights read five hours behind: the
  // ticks stay on local midnights, the days the dates name.
  const shifted = weeks(27, 10).map(d => new Date(+d + 5 * 36e5));
  const {labels} = ticked(shifted);
  assert.ok(labels.length > 2);
  const inner = labels.slice(1, -1);
  for (const t of inner) {
    const d = new Date(t);
    assert.strictEqual(d.getHours(), 0, `${d} stays at midnight`);
    assert.strictEqual(d.getDay(), 0, `${d} stays on Sunday`);
  }
  assert.ok(inner.every(t => shifted.some(s => Math.abs(+s - t) < DAY)));
});
