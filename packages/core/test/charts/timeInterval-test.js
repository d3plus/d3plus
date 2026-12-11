import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {LinePlot, Treemap} from "../../index.ts";
import {
  applyTimeInterval,
  chartWeekStart,
  floorRows,
  flooredKey,
  isTimeInterval,
  offeredIntervals,
  periodCount,
  settleTimeInterval,
  TIME_INTERVALS,
  timeIntervalFields,
  timeIntervalOf,
  timeIntervalSource,
  wrapAccessor,
} from "../../src/charts/viz/timeInterval.ts";
import {
  isTimeIntervalControl,
  TIME_INTERVAL_LABELS,
  timeIntervalControl,
} from "../../src/charts/drawSteps/timeIntervalControl.ts";
import {
  mapTimeSelection,
  pickedPeriods,
} from "../../src/charts/viz/timeIntervalRange.ts";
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
  const out = floorRows(
    rows,
    [{slots: ["time"], key: "date", utc: true}],
    "month",
  );
  assert.deepStrictEqual(out[0], {
    date: new Date(Date.UTC(2024, 4, 1)),
    sales: 1,
  });
  assert.notStrictEqual(out[0], rows[0], "a copy");
  assert.strictEqual(rows[0].date, "2024-05-15", "the row itself is untouched");
  assert.strictEqual(out[1], rows[1]);
  assert.strictEqual(out[2], rows[2]);
  assert.strictEqual(floorRows(rows, [], "month"), rows, "nothing to floor");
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

/** A field's shape, without its accessor. */
const shape = fields =>
  fields.map(({slots, key, read, utc}) => ({
    slots,
    ...(key ? {key} : {read: typeof read}),
    utc,
  }));

it("timeIntervalFields: the time key, and the Plot axes that plot dates", () => {
  const viz = line(daily(2));
  assert.deepStrictEqual(shape(timeIntervalFields(viz)), [
    {slots: ["time", "x"], key: "date", utc: false},
  ]);
  viz.xConfig({scale: "utc"});
  assert.deepStrictEqual(
    shape(timeIntervalFields(viz)),
    [{slots: ["time", "x"], key: "date", utc: true}],
    "a UTC axis",
  );
  const own = new LinePlot()
    .data([{d: new Date(0), v: 1}])
    .x("d")
    .y("v");
  own._data = [{d: new Date(0), v: 1}];
  assert.deepStrictEqual(
    shape(timeIntervalFields(own)),
    [{slots: ["x"], key: "d", utc: false}],
    "an axis of Dates",
  );
  const tree = new Treemap().time("date");
  tree._data = daily(1);
  assert.deepStrictEqual(shape(timeIntervalFields(tree)), [
    {slots: ["time"], key: "date", utc: false},
  ]);
});

it("timeIntervalFields: accessors, one field for an accessor two share", () => {
  const read = d => new Date(d.year, d.month - 1, 15);
  const viz = new LinePlot().time(read).x(read).y("v");
  viz._data = [{year: 2024, month: 5, v: 1}];
  const fields = timeIntervalFields(viz);
  assert.deepStrictEqual(shape(fields), [
    {slots: ["time", "x"], read: "function", utc: false},
  ]);
  assert.strictEqual(fields[0].read, read);
});

it("flooredKey names an internal key per accessor", () => {
  assert.strictEqual(flooredKey("x"), "__d3plusInterval_x");
  assert.strictEqual(flooredKey("time"), "__d3plusInterval_time");
});

it("wrapAccessor reads a copy's floored Date, and floors other rows", () => {
  const read = d => d.when;
  const floored = new Date(2024, 0, 1);
  const wrapped = wrapAccessor(
    read,
    "__k",
    d => new Date(d.getFullYear(), 0, 1),
  );
  assert.strictEqual(wrapped({when: "2024-06-01", __k: floored}, 0), floored);
  assert.deepStrictEqual(
    wrapped({when: new Date(2023, 5, 3)}, 0),
    new Date(2023, 0, 1),
  );
  assert.strictEqual(wrapped({when: "n/a"}, 0), "n/a", "not a date");
});

it("floorRows keeps an accessor's floored Date under its key", () => {
  const rows = [{year: 2024, month: 5}, {year: 2024}];
  const read = d => (d.month ? new Date(d.year, d.month - 1, 20) : undefined);
  const out = floorRows(
    rows,
    [{slots: ["x", "time"], read, utc: false}],
    "month",
  );
  assert.deepStrictEqual(out[0], {
    year: 2024,
    month: 5,
    __d3plusInterval_x: new Date(2024, 4, 1),
  });
  assert.strictEqual(out[1], rows[1], "no date to floor");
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
    "a selection that covers every period goes back to the default",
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

it("data() returns the chart's own rows while timeInterval floors them", () => {
  const rows = daily(40);
  const viz = line(rows, "month");
  applyTimeInterval(viz);
  settleTimeInterval(viz);
  assert.notStrictEqual(viz._data, rows, "the draw reads floored copies");
  assert.strictEqual(viz.data(), rows);
  assert.strictEqual(rows[5].date, "2023-01-03", "left as given");
});

it("applyTimeInterval wraps accessor time and x keys, and puts them back", () => {
  const rows = [];
  for (let day = 1; day <= 60; day++)
    rows.push({
      y: 2024,
      m: day <= 31 ? 1 : 2,
      d: day <= 31 ? day : day - 31,
      v: 1,
    });
  const read = d => new Date(d.y, d.m - 1, d.d);
  const viz = new LinePlot().data(rows).time(read).x(read).y("v");
  viz._data = rows;
  viz.timeInterval("month");
  applyTimeInterval(viz);
  assert.notStrictEqual(viz.schema.time, read, "wrapped");
  assert.strictEqual(viz._x, viz.schema.time, "one wrapper for both");
  const months = new Set(viz._data.map((d, i) => +viz._x(d, i)));
  assert.deepStrictEqual(
    [...months],
    [+new Date(2024, 0, 1), +new Date(2024, 1, 1)],
  );
  assert.strictEqual(viz._x(viz._data[3], 3), viz.schema.time(viz._data[3], 3));
  assert.ok(
    rows.every(d => !("__d3plusInterval_time" in d)),
    "rows untouched",
  );
  viz.timeInterval(false);
  applyTimeInterval(viz);
  assert.strictEqual(viz.schema.time, read);
  assert.strictEqual(viz._x, read);
});

it("pickedPeriods: the span timeFilter keeps, to whole periods", () => {
  const viz = line(daily(90), "month");
  applyTimeInterval(viz);
  assert.strictEqual(
    pickedPeriods(viz, viz._data, "month"),
    undefined,
    "no filter",
  );
  viz.schema.timeFilter = d => +d.date === +new Date(2023, 1, 1);
  assert.deepStrictEqual(pickedPeriods(viz, viz._data, "month"), [
    new Date(2023, 1, 1),
    new Date(+new Date(2023, 2, 1) - 1),
  ]);
  viz.schema.timeFilter = () => false;
  assert.strictEqual(
    pickedPeriods(viz, viz._data, "month"),
    null,
    "keeps nothing",
  );
});

it("mapTimeSelection widens the span to the new periods, or goes back to the default", () => {
  const viz = line(daily(365), "quarter");
  applyTimeInterval(viz);
  const span = [new Date(2023, 4, 1), new Date(+new Date(2023, 5, 1) - 1)];
  mapTimeSelection(viz, viz._data, span, "quarter");
  assert.deepStrictEqual(viz._timelineSelection, [
    new Date(2023, 3, 1),
    new Date(2023, 3, 1),
  ]);
  assert.ok(viz.schema.timeFilter({date: new Date(2023, 3, 1)}, 0));
  assert.ok(!viz.schema.timeFilter({date: new Date(2023, 6, 1)}, 0));
  mapTimeSelection(
    viz,
    viz._data,
    [new Date(2022, 0, 1), new Date(2024, 0, 1)],
    "quarter",
  );
  assert.strictEqual(viz._timelineSelection, false, "every period");
  assert.strictEqual(viz.schema.timeFilter, false);
  mapTimeSelection(viz, viz._data, null, "quarter");
  assert.strictEqual(viz.schema.timeFilter, false, "nothing kept");
});

it("switching periods carries the timeline selection over", () => {
  const viz = line(daily(365), "month");
  applyTimeInterval(viz);
  viz._timelineSelection = [new Date(2023, 1, 1), new Date(2023, 2, 1)];
  viz.schema.timeFilter = d =>
    d.date >= new Date(2023, 1, 1) && d.date <= new Date(2023, 2, 1);
  viz.timeInterval("quarter");
  applyTimeInterval(viz);
  assert.deepStrictEqual(
    viz._timelineSelection,
    [new Date(2023, 0, 1), new Date(2023, 0, 1)],
    "Feb-Mar is Q1",
  );
  viz.timeInterval("week");
  applyTimeInterval(viz);
  const [from, to] = viz._timelineSelection;
  assert.deepStrictEqual(
    from,
    new Date(2023, 0, 1),
    "Q1's first week (a Sunday)",
  );
  assert.deepStrictEqual(
    to,
    new Date(2023, 2, 26),
    "the week holding March 31",
  );
  assert.strictEqual(
    viz._data.filter(viz.schema.timeFilter).length,
    13 * 7 * 2,
  );
});
