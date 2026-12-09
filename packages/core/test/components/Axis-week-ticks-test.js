import {it} from "vitest";
import assert from "assert";
import {AxisBottom} from "../../index.ts";
import {
  isWeekTicks,
  ticksOnData,
  weekTickOffset,
} from "../../src/components/Axis/timeValues.ts";
import {useJsdom} from "~test/jsdom.js";

useJsdom();

/**
    d3's week ticks fall on Sundays. A time axis moves its week ticks
    together onto the weekday its data's weeks start on, and keeps a tick
    within a day of its data (for data stored at another time zone's
    midnight). Other ticks stay put.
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

it("ticks Wednesday weeks on their Wednesdays", () => {
  const wednesdays = weeks(30, 10); // Sep 30, 2026 is a Wednesday.
  const times = new Set(wednesdays.map(Number));
  const {ticks, labels} = ticked(wednesdays);
  assert.ok(labels.length > 2, "labels weeks between the ends");
  for (const t of [...ticks, ...labels])
    assert.ok(times.has(t), `${new Date(t).toDateString()} is a data date`);
});

it("leaves month ticks on the first of the month over weekly data", () => {
  const wednesdays = weeks(30, 60);
  const {labels} = ticked(wednesdays, 400);
  assert.ok(labels.length > 2 && labels.length < 60, "thins the labels");
  for (const t of labels.slice(1, -1))
    assert.strictEqual(new Date(t).getDate(), 1, `${new Date(t)} is a 1st`);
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

/** Local midnights `n` days after Sep 27, 2026 (a Sunday). */
const day = n => new Date(2026, 8, 27 + n);
const sundays = n => Array.from({length: n}, (_, i) => +day(7 * i));

it("isWeekTicks: a week apart, give or take a daylight-saving hour", () => {
  assert.ok(isWeekTicks(sundays(6)), "Sundays across the November change");
  assert.ok(!isWeekTicks([+day(0)]), "one tick");
  assert.ok(!isWeekTicks([+day(0), +day(1), +day(2)]), "days");
  assert.ok(!isWeekTicks([+day(0), +day(14)]), "two weeks");
});

it("weekTickOffset: the move that lands the most ticks on the data", () => {
  const ticks = sundays(6);
  const onDay = d => ticks.map(t => new Date(+t + d * 864e5));
  assert.strictEqual(weekTickOffset(sundays(6), ticks, false), 0, "Sundays");
  const mondays = Array.from({length: 6}, (_, i) => day(1 + 7 * i));
  assert.strictEqual(weekTickOffset(mondays, ticks, false), 1, "Mondays");
  const thursdays = Array.from({length: 6}, (_, i) => day(-3 + 7 * i));
  assert.strictEqual(weekTickOffset(thursdays, ticks, false), -3);
  assert.strictEqual(
    weekTickOffset(onDay(5 / 24), ticks, false),
    0,
    "hours from the ticks",
  );
});

it("weekTickOffset: a tie goes to the smaller move, then the later day", () => {
  // Mon-Sat days: Saturday and Monday both hold every tick.
  const days = [];
  for (let i = -7; i < 49; i++) if (day(i).getDay() !== 0) days.push(day(i));
  assert.strictEqual(weekTickOffset(days, sundays(6), false), 1);
  // Every day: the ticks already sit on the data.
  const all = Array.from({length: 56}, (_, i) => day(i - 7));
  assert.strictEqual(weekTickOffset(all, sundays(6), false), 0);
});

it("ticksOnData: Mon-Sat days tick every Monday across a daylight-saving change", () => {
  // Mar 8, 2026 is a US spring-forward Sunday.
  const start = new Date(2026, 1, 15); // a Sunday
  const days = [];
  for (let i = 0; i < 49; i++) {
    const d = new Date(2026, 1, 15 + i);
    if (d.getDay() !== 0) days.push(d);
  }
  const ticks = Array.from(
    {length: 7},
    (_, i) => new Date(2026, 1, 15 + 7 * i),
  );
  const out = ticksOnData(days, ticks, 26 * 36e5, false);
  assert.ok(out.length >= 6 && +start < +out[0]);
  for (const t of out) assert.strictEqual(new Date(t).getDay(), 1, `${t}`);
  for (let i = 1; i < out.length; i++) assert.ok(+out[i] > +out[i - 1]);
});

it("ticksOnData: other ticks stay put, in order", () => {
  // Daily data with gaps under 6-hour ticks: nothing moves a day.
  const data = [day(0), day(3), day(4)];
  const ticks = Array.from(
    {length: 17},
    (_, i) => new Date(+day(0) + i * 6 * 36e5),
  );
  const out = ticksOnData(data, ticks, 26 * 36e5, false).map(Number);
  assert.deepStrictEqual(
    out,
    ticks
      .map(Number)
      .filter(t => data.some(d => Math.abs(+d - t) <= 26 * 36e5)),
  );
  // Month ticks over business days stay on the 1st.
  const weekdays = [];
  for (let i = 0; i < 120; i++) {
    const d = new Date(2026, 0, 1 + i);
    if (d.getDay() % 6) weekdays.push(d);
  }
  const months = [0, 1, 2, 3].map(m => new Date(2026, m, 1));
  for (const t of ticksOnData(weekdays, months, 26 * 36e5, false))
    assert.strictEqual(new Date(t).getDate(), 1);
});
