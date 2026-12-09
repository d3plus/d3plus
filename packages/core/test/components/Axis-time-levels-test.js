import {afterAll, beforeAll, it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {AxisBottom, AxisLeft, ColorScale, Timeline} from "../../index.ts";
import {
  axisTimeTier,
  layoutTimeLevels,
  outerLevels,
  planTimeLevels,
  timeLevelsAllowed,
  timePeriods,
  timeTierFor,
  timeTierFormat,
  timeTierSpecifier,
  timeTierUnit,
} from "../../src/components/Axis/axisTimeLevels.ts";
import {
  levelColumnFits,
  levelTextWidths,
  measureLevelRow,
} from "../../src/components/Axis/axisLevels.ts";

/**
    Two-tier time axes (`timeLevels`, on by default): a time axis labels
    its ticks with their unit alone and names the periods around them in a
    row past the labels (a column beside them on a vertical axis), leaving
    out the names that don't fit and falling back to one tier when none
    does. The file runs in
    Los Angeles time.
*/

useJsdom();

let zone;
beforeAll(() => {
  zone = process.env.TZ;
  process.env.TZ = "America/Los_Angeles";
});
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

const days = (n, start = new Date(2024, 0, 10)) =>
  Array.from({length: n}, (_, i) => new Date(2024, 0, start.getDate() + i));

/** Renders a standalone time axis over `domain`, `width` wide. */
function timeAxis(domain, config = {}, width = 800, Axis = AxisBottom) {
  const axis = new Axis()
    .scale("time")
    .domain(domain)
    .width(width)
    .height(120)
    .duration(0)
    .config(config);
  axis.render();
  const labels = axis._tickShape._data.filter(d => d.text).map(d => d.text);
  return {axis, labels: [...new Set(labels)]};
}

it("timeTierUnit reads the unit labels step by", () => {
  assert.strictEqual(timeTierUnit([new Date(2024, 0, 1)]), undefined);
  assert.strictEqual(timeTierUnit(days(5)), "day");
  assert.strictEqual(
    timeTierUnit([new Date(2024, 0, 1), new Date(2024, 1, 1)]),
    "month",
  );
  assert.strictEqual(
    timeTierUnit([new Date(2024, 0, 1), new Date(2024, 3, 1)]),
    "quarter",
  );
  assert.strictEqual(
    timeTierUnit([new Date(2024, 0, 1, 3), new Date(2024, 0, 1, 9)]),
    "hour",
  );
  assert.strictEqual(
    timeTierUnit([new Date(2024, 0, 1, 3, 15), new Date(2024, 0, 1, 3, 30)]),
    "minute",
  );
  assert.strictEqual(
    timeTierUnit([
      new Date(2024, 0, 1, 3, 15, 10),
      new Date(2024, 0, 1, 3, 15, 20),
    ]),
    undefined,
  );
  assert.strictEqual(
    timeTierUnit(
      [new Date(Date.UTC(2024, 0, 1)), new Date(Date.UTC(2024, 1, 1))],
      true,
    ),
    "month",
  );
});

it("timeTierFor pairs a unit with the period holding it", () => {
  assert.deepStrictEqual(timeTierFor("day"), {inner: "day", outer: "month"});
  assert.deepStrictEqual(timeTierFor("month"), {inner: "month", outer: "year"});
  assert.deepStrictEqual(timeTierFor("quarter"), {
    inner: "quarter",
    outer: "year",
  });
  assert.deepStrictEqual(timeTierFor("hour"), {inner: "hour", outer: "day"});
  assert.deepStrictEqual(timeTierFor("minute"), {
    inner: "minute",
    outer: "day",
  });
  assert.strictEqual(timeTierFor("year"), undefined);
  assert.strictEqual(timeTierFor(undefined), undefined);
});

it("timeTierSpecifier writes the unit alone inside, the period in full outside", () => {
  assert.strictEqual(timeTierSpecifier("month", "inner"), "%b");
  assert.strictEqual(timeTierSpecifier("day", "inner"), "%-d");
  assert.strictEqual(timeTierSpecifier("quarter", "inner"), "Q%q");
  assert.strictEqual(timeTierSpecifier("hour", "inner"), "%-I %p");
  assert.strictEqual(timeTierSpecifier("hour", "inner", true), "%H:%M");
  assert.strictEqual(timeTierSpecifier("minute", "inner"), "%-I:%M %p");
  assert.strictEqual(timeTierSpecifier("year", "outer"), "%Y");
  assert.strictEqual(timeTierSpecifier("month", "outer"), "%B %Y");
  assert.strictEqual(timeTierSpecifier("day", "outer"), "%b %-d, %Y");
});

it("timePeriods lists the periods a domain shows, cut to it", () => {
  const periods = timePeriods(
    [new Date(2024, 0, 10), new Date(2024, 2, 5)],
    "month",
  );
  assert.deepStrictEqual(
    periods.map(p => [p.start, p.lo, p.hi].map(d => +d)),
    [
      [+new Date(2024, 0, 1), +new Date(2024, 0, 10), +new Date(2024, 1, 1)],
      [+new Date(2024, 1, 1), +new Date(2024, 1, 1), +new Date(2024, 2, 1)],
      [+new Date(2024, 2, 1), +new Date(2024, 2, 1), +new Date(2024, 2, 5)],
    ],
  );
  const utc = timePeriods(
    [new Date(Date.UTC(2023, 5, 1)), new Date(Date.UTC(2024, 5, 1))],
    "year",
    true,
  );
  assert.deepStrictEqual(
    utc.map(p => p.start.getUTCFullYear()),
    [2023, 2024],
  );
  assert.deepStrictEqual(timePeriods([new Date(), new Date()], "quarter"), []);
});

it("timeLevelsAllowed: time or Date-category axes, on by default", () => {
  const allowed = (config, Axis = AxisBottom) =>
    timeLevelsAllowed(new Axis().scale("time").config(config));
  assert.strictEqual(allowed({}), true);
  assert.strictEqual(allowed({timeLevels: false}), false);
  assert.strictEqual(allowed({tickFormat: d => `${d}`}), false);
  assert.strictEqual(allowed({}, AxisLeft), true);
  assert.strictEqual(allowed({scale: "linear"}), false);
  assert.strictEqual(allowed({scale: "point"}), true);
  // A timeline and a color scale label one tier.
  assert.strictEqual(new Timeline().timeLevels(), false);
  assert.strictEqual(new ColorScale()._axisClass.timeLevels(), false);
});

it("days over months: day numbers, and each month named once", () => {
  const {axis, labels} = timeAxis([
    new Date(2024, 0, 10),
    new Date(2024, 2, 20),
  ]);
  assert.ok(
    labels.every(t => /^\d+$/.test(t)),
    labels.join(", "),
  );
  const layout = axis._levelLayout;
  assert.ok(layout, "an outer row");
  assert.strictEqual(layout.rows.length, 1);
  assert.deepStrictEqual(
    layout.rows[0].boxes.map(b => b.text),
    ["January 2024", "February 2024", "March 2024"],
  );
  assert.strictEqual(layout.dividers.length, 2);
  assert.ok(layout.dividers.every(d => d.clear && d.row === 0));
  assert.ok(layout.room > 0);
  assert.deepStrictEqual(axisTimeTier(axis, axis._getLabels()), {
    inner: "day",
    outer: "month",
  });
});

it("months over years, and hours over days", () => {
  const months = timeAxis([new Date(2022, 6, 1), new Date(2024, 11, 1)]);
  assert.ok(
    months.labels.every(t => /^[A-Z][a-z]{2}$/.test(t)),
    months.labels.join(", "),
  );
  assert.deepStrictEqual(
    months.axis._levelLayout.rows[0].boxes.map(b => b.text),
    ["2022", "2023", "2024"],
  );
  const hours = timeAxis([new Date(2024, 2, 3, 18), new Date(2024, 2, 5, 6)]);
  assert.ok(
    hours.labels.every(t => /(AM|PM)$/.test(t)),
    hours.labels.join(", "),
  );
  assert.ok(
    hours.axis._levelLayout.rows[0].boxes.some(b => b.text === "Mar 4, 2024"),
  );
});

it("Date categories: month names over years, divided between December and January", () => {
  const domain = Array.from({length: 30}, (_, i) => new Date(2023, i, 1));
  const axis = new AxisBottom()
    .scale("point")
    .domain(domain)
    .width(800)
    .height(120)
    .duration(0);
  axis.render();
  const painted = axis._visibleTicks.map(axis._labelFormat);
  assert.ok(
    painted.every(t => /^[A-Z][a-z]{2}$/.test(t)),
    painted.join(", "),
  );
  const layout = axis._levelLayout;
  assert.deepStrictEqual(
    layout.rows[0].boxes.map(b => b.text),
    ["2023", "2024", "2025"],
  );
  // Each divider sits halfway between December and January.
  const at = d => axis._getPosition(d);
  assert.deepStrictEqual(
    layout.dividers.map(d => d.at),
    [
      (at(domain[11]) + at(domain[12])) / 2,
      (at(domain[23]) + at(domain[24])) / 2,
    ],
  );
});

it("years, timeLevels: false, and a tickFormat draw one tier", () => {
  const years = timeAxis([new Date(2000, 0, 1), new Date(2024, 0, 1)]);
  assert.strictEqual(years.axis._levelLayout, undefined);
  const off = timeAxis([new Date(2024, 0, 10), new Date(2024, 2, 20)], {
    timeLevels: false,
  });
  assert.strictEqual(off.axis._levelLayout, undefined);
  assert.ok(
    off.labels.some(t => /2024/.test(t)),
    off.labels.join(", "),
  );
});

it("an axis leaves out the period names that don't fit, keeping two tiers", () => {
  // February and March are whole, but only April's and May's names fit.
  const {axis, labels} = timeAxis(
    [new Date(2024, 1, 1), new Date(2024, 4, 31)],
    {},
    280,
  );
  assert.ok(
    labels.every(t => /^\d+$/.test(t)),
    labels.join(", "),
  );
  const {rows, dividers} = axis._levelLayout;
  assert.deepStrictEqual(
    rows[0].boxes.map(b => b.text),
    ["", "", "April 2024", "May 2024"],
  );
  assert.strictEqual(dividers.length, 3);
});

it("a narrow axis that fits no period's name falls back to one tier", () => {
  const {axis, labels} = timeAxis(
    [new Date(2024, 0, 10), new Date(2024, 2, 20)],
    {},
    120,
  );
  assert.strictEqual(axis._levelLayout, undefined);
  assert.ok(
    labels.some(t => /Mar/.test(t)),
    labels.join(", "),
  );
  // Wide enough for the month, hours give way to days under it.
  const daily = timeAxis(
    [new Date(2024, 2, 3, 18), new Date(2024, 2, 5, 6)],
    {},
    160,
  );
  assert.deepStrictEqual(daily.labels, ["4", "5"]);
  assert.deepStrictEqual(
    daily.axis._levelLayout.rows[0].boxes.map(b => b.text),
    ["March 2024"],
  );
  assert.strictEqual(planTimeLevels(axis, axis._getLabels()), undefined);
});

it("a partial period drops a name that doesn't fit, keeping the rest", () => {
  // Two days of January, then all of February.
  const {axis} = timeAxis([new Date(2024, 0, 30), new Date(2024, 1, 29)]);
  const texts = axis._levelLayout.rows[0].boxes.map(b => b.text);
  assert.deepStrictEqual(texts, ["", "February 2024"]);
});

it("UTC axes read their periods in UTC", () => {
  const {axis} = timeAxis(
    [new Date(Date.UTC(2024, 0, 10)), new Date(Date.UTC(2024, 2, 20))],
    {utc: true},
  );
  assert.deepStrictEqual(
    axis._levelLayout.rows[0].boxes.map(b => b.text),
    ["January 2024", "February 2024", "March 2024"],
  );
});

it("layoutTimeLevels, outerLevels, timeTierFormat and the level measures", () => {
  const {axis} = timeAxis([new Date(2024, 0, 10), new Date(2024, 2, 20)]);
  const labels = axis._getLabels();
  const layout = layoutTimeLevels(axis, labels, 8);
  assert.strictEqual(layout.start, 8);
  assert.deepStrictEqual(outerLevels(axis, labels, 8), layout);
  assert.strictEqual(
    timeTierFormat(axis, "month", "outer")(new Date(2024, 1, 3)),
    "February 2024",
  );
  assert.strictEqual(
    timeTierFormat(axis, "quarter", "inner")(new Date(2024, 3, 3)),
    "Q2",
  );
  const [short, long] = levelTextWidths(axis, ["Jan", "January 2024"]);
  assert.ok(short > 0 && long > short, `${short} ${long}`);
  const row = measureLevelRow(axis, layout.rows[0].boxes, true);
  assert.ok(row.text > 0 && row.depth > row.text);
});

/** Renders a standalone vertical time axis over `domain`. */
function verticalAxis(domain, width = 500, height = 600) {
  const axis = new AxisLeft()
    .scale("time")
    .domain(domain)
    .width(width)
    .height(height)
    .duration(0);
  axis.render();
  const labels = axis._tickShape._data.filter(d => d.text).map(d => d.text);
  return {axis, labels: [...new Set(labels)]};
}

it("a vertical axis names its periods in a column beside its ticks", () => {
  const {axis, labels} = verticalAxis([
    new Date(2022, 6, 1),
    new Date(2024, 11, 1),
  ]);
  assert.ok(
    labels.every(t => /^[A-Z][a-z]{2}$/.test(t)),
    labels.join(", "),
  );
  const layout = axis._levelLayout;
  assert.deepStrictEqual(
    layout.rows[0].boxes.map(b => b.text),
    ["2022", "2023", "2024"],
  );
  // The column is as wide as its widest name, and each box spans its year.
  const [width] = levelTextWidths(axis, ["2024"]);
  assert.ok(Math.abs(layout.rows[0].text - width) <= 1);
  assert.strictEqual(layout.room, layout.rows[0].depth);
  // A divider at the start of each year, across the column.
  const starts = [2023, 2024].map(y => axis._getPosition(new Date(y, 0, 1)));
  assert.deepStrictEqual(
    layout.dividers.map(d => Math.round(d.at)).sort((a, b) => a - b),
    starts.map(Math.round).sort((a, b) => a - b),
  );
  assert.ok(layout.dividers.every(d => d.clear));
});

it("a vertical axis too short or narrow for any name falls back to one tier", () => {
  const domain = [new Date(2024, 0, 10), new Date(2024, 2, 20)];
  assert.ok(verticalAxis(domain).axis._levelLayout, "two tiers at full size");
  // Too short: no month's name has twice its height.
  const short = verticalAxis(domain, 500, 70);
  assert.strictEqual(short.axis._levelLayout, undefined);
  // Too narrow: neither "November" nor "December" fits a column a fifth
  // of 150px wide.
  const narrow = verticalAxis(
    [new Date(2024, 10, 10), new Date(2024, 11, 20)],
    150,
  );
  assert.strictEqual(narrow.axis._levelLayout, undefined);
  assert.ok(
    narrow.labels.some(t => /[A-Z][a-z]{2} \d+/.test(t)),
    narrow.labels.join(", "),
  );
});

it("levelColumnFits: wrapped within the column, within the span", () => {
  const {axis} = verticalAxis([new Date(2024, 0, 10), new Date(2024, 2, 20)]);
  assert.deepStrictEqual(
    levelColumnFits(axis, ["2024", "January 2024"], [100, 100]),
    [true, true],
  );
  assert.deepStrictEqual(levelColumnFits(axis, ["2024"], [4]), [false]);
  const thin = verticalAxis(
    [new Date(2024, 0, 10), new Date(2024, 2, 20)],
    150,
  ).axis;
  // A long word wider than the column can't wrap to fit.
  assert.deepStrictEqual(
    levelColumnFits(thin, ["2024", "September 2024"], [200, 200]),
    [true, false],
  );
});

it("a vertical axis leaves out the names its column can't hold", () => {
  // A column a fifth of 150px wide holds "March 2024" wrapped, but neither
  // "January" nor "February" fits it.
  const {axis} = verticalAxis(
    [new Date(2024, 0, 10), new Date(2024, 2, 20)],
    150,
  );
  const texts = axis._levelLayout.rows[0].boxes.map(b => b.text);
  assert.deepStrictEqual(texts, ["", "", "March 2024"]);
  assert.strictEqual(axis._levelLayout.dividers.length, 2);
});
