import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {LinePlot, Treemap} from "../../index.ts";
import {
  applyTimeInterval,
  chartWeekStart,
  floorRows,
  isTimeInterval,
  offeredIntervals,
  periodCount,
  settleTimeInterval,
  TIME_INTERVALS,
  timeIntervalFields,
  timeIntervalOf,
  timeIntervalSource,
} from "../../src/charts/viz/timeInterval.ts";
import {
  isTimeIntervalControl,
  TIME_INTERVAL_LABELS,
  timeIntervalControl,
} from "../../src/charts/drawSteps/timeIntervalControl.ts";
import {
  chartControls,
  currentControlValue,
  setControlValue,
  syncControls,
} from "../../src/charts/drawSteps/controlsState.ts";

useJsdom();

/**
    `timeInterval`: floors a chart's dates to a calendar period before its
    rows aggregate, and adds an "Interval" switcher to its controls.
*/

const local = (y, m, d) => new Date(y, m, d);
const iso = d => d.toISOString().slice(0, 10);

/** Daily rows from `from` for `days` days, one per store. */
function daily(days, from = Date.UTC(2023, 0, 1)) {
  const rows = [];
  for (let day = 0; day < days; day++)
    for (const store of ["A", "B"])
      rows.push({store, date: iso(new Date(from + day * 864e5)), sales: 1});
  return rows;
}

/** A LinePlot of `rows` by store over `date`, before any draw. */
function line(rows, interval) {
  const viz = new LinePlot()
    .data(rows)
    .groupBy("store")
    .time("date")
    .x("date")
    .y("sales");
  viz._data = rows;
  if (interval) viz.timeInterval(interval);
  return viz;
}

it("isTimeInterval names the five periods", () => {
  assert.deepStrictEqual(TIME_INTERVALS, [
    "day",
    "week",
    "month",
    "quarter",
    "year",
  ]);
  for (const name of TIME_INTERVALS) assert.ok(isTimeInterval(name));
  assert.strictEqual(isTimeInterval("hour"), false);
  assert.strictEqual(isTimeInterval(false), false);
});

it("timeIntervalOf floors to each period, weeks from the given day", () => {
  const d = local(2024, 4, 15, 13); // Wednesday, May 15 2024
  assert.deepStrictEqual(timeIntervalOf("day").floor(d), local(2024, 4, 15));
  assert.deepStrictEqual(
    timeIntervalOf("week").floor(d),
    local(2024, 4, 12),
    "Sunday",
  );
  assert.deepStrictEqual(
    timeIntervalOf("week", false, 1).floor(d),
    local(2024, 4, 13),
    "Monday",
  );
  assert.deepStrictEqual(
    timeIntervalOf("week", false, 8).floor(d),
    local(2024, 4, 13),
    "wraps",
  );
  assert.deepStrictEqual(timeIntervalOf("month").floor(d), local(2024, 4, 1));
  assert.deepStrictEqual(timeIntervalOf("quarter").floor(d), local(2024, 3, 1));
  assert.deepStrictEqual(timeIntervalOf("year").floor(d), local(2024, 0, 1));
  const utc = new Date(Date.UTC(2024, 4, 15, 13));
  assert.deepStrictEqual(
    timeIntervalOf("quarter", true).floor(utc),
    new Date(Date.UTC(2024, 3, 1)),
  );
  assert.deepStrictEqual(
    timeIntervalOf("week", true, 1).floor(utc),
    new Date(Date.UTC(2024, 4, 13)),
  );
});

it("floorRows copies the rows it floors and leaves the rest", () => {
  const rows = [
    {date: "2024-05-15", sales: 1},
    {date: null, sales: 2},
    {date: "not a date", sales: 3},
  ];
  const out = floorRows(rows, new Map([["date", true]]), "month");
  assert.deepStrictEqual(out[0], {
    date: new Date(Date.UTC(2024, 4, 1)),
    sales: 1,
  });
  assert.notStrictEqual(out[0], rows[0], "a copy");
  assert.strictEqual(rows[0].date, "2024-05-15", "the row itself is untouched");
  assert.strictEqual(out[1], rows[1]);
  assert.strictEqual(out[2], rows[2]);
  assert.strictEqual(
    floorRows(rows, new Map(), "month"),
    rows,
    "nothing to floor",
  );
});

it("periodCount counts the periods holding a date", () => {
  const dates = [local(2024, 0, 1), local(2024, 0, 20), local(2024, 3, 2)];
  assert.strictEqual(periodCount(dates, "day"), 3);
  assert.strictEqual(periodCount(dates, "month"), 2);
  assert.strictEqual(periodCount(dates, "quarter"), 2);
  assert.strictEqual(periodCount(dates, "year"), 1);
});

it("chartWeekStart reads the locale's first day of the week", () => {
  assert.strictEqual(chartWeekStart({schema: {locale: "en-US"}}), 0);
  assert.strictEqual(chartWeekStart({schema: {locale: "es-ES"}}), 1);
});

it("timeIntervalFields: the time key, and the Plot axes that plot dates", () => {
  const viz = line(daily(2));
  assert.deepStrictEqual([...timeIntervalFields(viz)], [["date", false]]);
  viz.xConfig({scale: "utc"});
  assert.deepStrictEqual(
    [...timeIntervalFields(viz)],
    [["date", true]],
    "a UTC axis",
  );
  const own = new LinePlot()
    .data([{d: new Date(0), v: 1}])
    .x("d")
    .y("v");
  own._data = [{d: new Date(0), v: 1}];
  assert.deepStrictEqual(
    [...timeIntervalFields(own)],
    [["d", false]],
    "an axis of Dates",
  );
  const tree = new Treemap().time("date");
  tree._data = daily(1);
  assert.deepStrictEqual([...timeIntervalFields(tree)], [["date", false]]);
});

it("applyTimeInterval floors the rows for a draw, and puts them back", () => {
  const rows = daily(40);
  const viz = line(rows, "month");
  applyTimeInterval(viz);
  assert.notStrictEqual(viz._data, rows);
  assert.strictEqual(viz._data.length, rows.length);
  assert.ok(
    viz._data.every(d => d.date instanceof Date && d.date.getDate() === 1),
  );
  assert.strictEqual(
    timeIntervalSource(viz),
    rows,
    "the chart's own rows are kept",
  );

  applyTimeInterval(viz);
  assert.strictEqual(
    timeIntervalSource(viz),
    rows,
    "floored again from its own rows",
  );

  viz.schema.timeFilter = () => true;
  viz._timelineSelection = [new Date(0)];
  viz.timeInterval("year");
  applyTimeInterval(viz);
  assert.strictEqual(
    viz.schema.timeFilter,
    false,
    "a new period drops timeFilter",
  );
  assert.strictEqual(viz._timelineSelection, false);

  viz.timeInterval(false);
  applyTimeInterval(viz);
  assert.strictEqual(viz._data, rows, "no period: its own rows");
  assert.strictEqual(viz.ctx.timeInterval, undefined);

  const untouched = line(rows);
  const before = untouched._data;
  applyTimeInterval(untouched);
  assert.strictEqual(untouched._data, before, "never set: left alone");
});

it("settleTimeInterval knows rows a draw derived from the floored copies", () => {
  const rows = daily(3);
  const viz = line(rows, "day");
  applyTimeInterval(viz);
  viz._data = [{derived: true}];
  settleTimeInterval(viz);
  assert.strictEqual(timeIntervalSource(viz), rows);
  viz._data = [{fresh: true}];
  assert.deepStrictEqual(
    timeIntervalSource(viz),
    [{fresh: true}],
    "new rows are the chart's own",
  );
});

it("offeredIntervals: the periods that split the dates, and the current one", () => {
  assert.deepStrictEqual(
    offeredIntervals(line(daily(800), "month")),
    TIME_INTERVALS,
  );
  assert.deepStrictEqual(
    offeredIntervals(line(daily(100), "week")),
    ["day", "week", "month", "quarter"],
    "a single year isn't offered",
  );
  const monthly = [];
  for (let m = 0; m < 24; m++)
    monthly.push({
      store: "A",
      date: iso(new Date(Date.UTC(2022, m, 1))),
      sales: 1,
    });
  assert.deepStrictEqual(
    offeredIntervals(line(monthly, "quarter")),
    ["month", "quarter", "year"],
    "monthly rows offer no day or week",
  );
  assert.deepStrictEqual(
    offeredIntervals(line(daily(5), "year")),
    ["day", "year"],
    "the current period is always offered",
  );
  const listed = line(daily(800), "month");
  listed.timeIntervalConfig({intervals: ["year", "week", "hour"]});
  assert.deepStrictEqual(offeredIntervals(listed), ["week", "month", "year"]);
  assert.deepStrictEqual(
    offeredIntervals(line([], "month")),
    TIME_INTERVALS,
    "no rows",
  );
});

it("timeIntervalControl: translated buttons that set timeInterval", () => {
  assert.strictEqual(timeIntervalControl(line(daily(5))), undefined);
  const viz = line(daily(800), "month");
  const control = timeIntervalControl(viz);
  assert.ok(isTimeIntervalControl(control));
  assert.strictEqual(control.type, "buttons");
  assert.strictEqual(control.label, "Interval");
  assert.strictEqual(control.value, "month");
  assert.deepStrictEqual(
    control.options.map(o => [o.label, o.value, o.config.timeInterval]),
    TIME_INTERVALS.map(n => [TIME_INTERVAL_LABELS[n], n, n]),
  );
  assert.strictEqual(control.position, undefined, "controlsConfig places it");
  viz.timeIntervalConfig({position: "top-left"});
  assert.strictEqual(timeIntervalControl(viz).position, "top-left");
  viz.locale("es-ES");
  assert.strictEqual(timeIntervalControl(viz).label, "Intervalo");
  assert.strictEqual(timeIntervalControl(viz).options[2].label, "Mes");
  viz.timeIntervalConfig({control: false});
  assert.strictEqual(timeIntervalControl(viz), undefined);
});

it("the switcher follows the chart's own controls and keeps to timeInterval", () => {
  const viz = line(daily(800), "month");
  viz.render = () => viz;
  const own = {type: "buttons", label: "Speed", options: [{label: "Fast"}]};
  viz.controls([own]);
  const controls = chartControls(viz);
  assert.strictEqual(controls.length, 2);
  assert.strictEqual(controls[0], own);
  assert.ok(isTimeIntervalControl(controls[1]));
  syncControls(viz);
  assert.strictEqual(currentControlValue(viz, 1), "month");
  setControlValue(viz, 1, "year");
  assert.strictEqual(viz.timeInterval(), "year", "a choice sets timeInterval");
  viz.timeInterval("week");
  syncControls(viz);
  assert.strictEqual(currentControlValue(viz, 1), "week", "and follows it");
  assert.strictEqual(currentControlValue(viz, 0), "Fast");
  viz.timeInterval(false);
  assert.strictEqual(chartControls(viz).length, 1, "gone with timeInterval");
});
