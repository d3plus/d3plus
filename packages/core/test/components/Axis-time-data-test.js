import {it} from "vitest";
import assert from "assert";
import {date} from "@d3plus/dom";
import {AxisBottom, AxisLeft, Timeline} from "../../index.ts";
import {
  axisDateLabel,
  axisScaleData,
  axisTimeDomain,
  axisTimeLocale,
  axisTimeReference,
  parseTime,
  parseTimeValues,
} from "../../src/components/Axis/timeValues.ts";
import {useJsdom} from "~test/jsdom.js";

useJsdom();

/**
    A time-scale Axis parses its `data` (Date objects, timestamps, or any
    string `date()` reads) before the scale uses it, so every input form draws
    the same ticks and labels, and values that do not parse are dropped.
    These axes draw one tier (`timeLevels: false`); Axis-time-levels-test
    covers two.
*/

/** Renders a standalone time-scale axis and returns its painted markup and label text. */
function draw({
  data,
  domain,
  ticks,
  labels,
  locale,
  width = 500,
  height = 100,
  Ctor = AxisBottom,
}) {
  document.body.innerHTML = "";
  const axis = new Ctor()
    .scale("time")
    .width(width)
    .height(height)
    .timeLevels(false)
    .duration(0);
  if (data) axis.data(data);
  if (domain) axis.domain(domain);
  if (ticks) axis.ticks(ticks);
  if (labels) axis.labels(labels);
  if (locale) axis.locale(locale);
  axis.render();
  const svg = document.querySelector("svg.d3plus-render-svg");
  return {
    axis,
    html: svg.outerHTML.replace(/Axis-[0-9a-f]{8}/g, "Axis-uuid"),
    labels: [...svg.querySelectorAll("text")].map(t => t.textContent),
  };
}

const ends = arr => [arr[0], arr[arr.length - 1]];

/** Asserts that string, Date, and timestamp versions of `strings` paint identically. */
function assertMatchesDates(name, strings, opts = {}) {
  const dates = strings.map(date);
  const asDates = draw({data: dates, domain: ends(dates), ...opts});
  assert.ok(!asDates.html.includes("NaN"), `${name}: Date input has no NaN`);
  assert.ok(asDates.labels.length > 0, `${name}: Date input draws labels`);

  const asStrings = draw({data: strings, domain: ends(strings), ...opts});
  assert.ok(
    !asStrings.html.includes("NaN"),
    `${name}: string input has no NaN`,
  );
  assert.deepStrictEqual(
    asStrings.labels,
    asDates.labels,
    `${name}: string labels match Dates`,
  );
  assert.strictEqual(
    asStrings.html,
    asDates.html,
    `${name}: string markup matches Dates`,
  );

  const stamps = dates.map(Number);
  const asStamps = draw({data: stamps, domain: ends(stamps), ...opts});
  assert.strictEqual(
    asStamps.html,
    asDates.html,
    `${name}: timestamp markup matches Dates`,
  );
}

const formats = {
  "ISO dates": [
    "2024-01-01",
    "2024-04-01",
    "2024-07-01",
    "2024-10-01",
    "2025-01-01",
  ],
  "ISO date-times": [
    "2024-01-01T00:00:00Z",
    "2024-02-01T00:00:00Z",
    "2024-03-01T00:00:00Z",
  ],
  "quarters (Q1 2024)": ["Q1 2024", "Q2 2024", "Q3 2024", "Q4 2024", "Q1 2025"],
  "quarters (2024Q1)": ["2024Q1", "2024Q2", "2024Q3", "2024Q4"],
  "months (2024-01)": ["2024-01", "2024-02", "2024-03", "2024-04", "2024-05"],
  "days (MM/DD/YYYY)": ["01/15/2024", "02/15/2024", "03/15/2024", "04/15/2024"],
  years: ["2018", "2019", "2020", "2021", "2022"],
};

for (const [name, strings] of Object.entries(formats)) {
  it(`time Axis: ${name} as strings draw the same as Dates and timestamps`, () => {
    assertMatchesDates(name, strings);
  });
}

it("time Axis: dense string data (scale-computed ticks) draws the same as Dates", () => {
  const strings = Array.from({length: 200}, (_, i) =>
    new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
  );
  assertMatchesDates("dense days", strings);
});

it("time Axis: a vertical axis parses string data", () => {
  assertMatchesDates("AxisLeft", formats["quarters (Q1 2024)"], {
    Ctor: AxisLeft,
    width: 100,
    height: 400,
  });
});

it("time Axis: the Quarters page's quarter strings draw the same as Dates", () => {
  const quarters = [];
  for (let y = 2019; y <= 2028; y++)
    for (let q = 1; q <= 4; q++) quarters.push(`Q${q} ${y}`);
  const strings = quarters.slice(3, -2); // Q4 2019 … Q2 2028
  assertMatchesDates("Quarters", strings, {locale: "ar-SA", height: 200});
});

it("time Axis: mixed Dates, timestamps, and strings draw the same as Dates", () => {
  const mixed = [
    date("2024-01-01"),
    "2024-04-01",
    +date("2024-07-01"),
    "Q4 2024",
  ];
  const dates = mixed.map(date);
  const asMixed = draw({data: mixed, domain: ends(mixed)});
  const asDates = draw({data: dates, domain: ends(dates)});
  assert.ok(!asMixed.html.includes("NaN"), "no NaN");
  assert.strictEqual(asMixed.html, asDates.html);
});

it("time Axis: unparseable data values are dropped", () => {
  const valid = ["2024-01-01", "2024-04-01", "2024-07-01", "2024-10-01"];
  const withBad = [
    "2024-01-01",
    "not a date",
    "2024-04-01",
    null,
    "2024-07-01",
    "n/a",
    undefined,
    "2024-10-01",
    false,
  ];
  const asDates = draw({data: valid.map(date), domain: ends(valid.map(date))});
  const asBad = draw({data: withBad, domain: ends(valid)});
  assert.ok(!asBad.html.includes("NaN"), "no NaN");
  assert.deepStrictEqual(
    asBad.axis._scaleData.map(Number),
    valid.map(d => +date(d)),
    "only the valid dates remain",
  );
  assert.strictEqual(
    asBad.html,
    asDates.html,
    "draws as if the bad values were absent",
  );
});

it("time Axis: all-unparseable data draws like no data", () => {
  const domain = ["2024-01-01", "2024-12-01"];
  const none = draw({domain});
  const bad = draw({data: ["nope", "n/a"], domain});
  assert.ok(!bad.html.includes("NaN"), "no NaN");
  assert.deepStrictEqual(bad.axis._scaleData, []);
  assert.strictEqual(bad.html, none.html);
});

it("time Axis: an unparseable domain end falls back to the data's extent", () => {
  const data = ["2024-01-01", "2024-04-01", "2024-07-01"];
  const good = draw({data, domain: ends(data)});
  const bad = draw({data, domain: ["nope", "2024-07-01"]});
  assert.ok(!bad.html.includes("NaN"), "no NaN");
  assert.strictEqual(bad.html, good.html);
});

it("time Axis: unparseable ticks and labels are dropped", () => {
  const data = ["2024-01-01", "2024-04-01", "2024-07-01", "2024-10-01"];
  const good = draw({
    data,
    domain: ends(data),
    ticks: ["2024-01-01", "2024-07-01"],
    labels: ["2024-01-01", "2024-07-01"],
  });
  const bad = draw({
    data,
    domain: ends(data),
    ticks: ["2024-01-01", "bad", "2024-07-01"],
    labels: ["2024-01-01", "2024-07-01", "n/a"],
  });
  assert.ok(!bad.html.includes("NaN"), "no NaN");
  assert.strictEqual(bad.html, good.html);
});

it("non-time Axis data is used as given", () => {
  document.body.innerHTML = "";
  const band = ["2024", "Q1 2024", "a"];
  const bandAxis = new AxisBottom()
    .scale("band")
    .domain(band)
    .data(band)
    .duration(0)
    .render();
  assert.strictEqual(bandAxis._scaleData, band, "band data is not parsed");
  const labels = [
    ...document.querySelectorAll("svg.d3plus-render-svg text"),
  ].map(t => t.textContent);
  assert.deepStrictEqual(labels, band);

  const nums = [1, 5, 10];
  const linearAxis = new AxisBottom()
    .domain([0, 10])
    .data(nums)
    .duration(0)
    .render();
  assert.strictEqual(linearAxis._scaleData, nums, "linear data is not parsed");
});

it("axisTimeLocale: the axis's timeLocale, else its locale's, else en-US", () => {
  assert.strictEqual(
    axisTimeLocale(new AxisBottom()).quarter,
    "Q",
    "en-US by default",
  );
  assert.strictEqual(
    axisTimeLocale(new AxisBottom().locale("es-ES")).quarter,
    "T",
    "the locale's",
  );
  assert.strictEqual(
    axisTimeLocale(new AxisBottom().locale("xx-XX")).quarter,
    "Q",
    "en-US for an unknown locale",
  );
  const custom = {...axisTimeLocale(new AxisBottom()), quarter: "K"};
  assert.strictEqual(
    axisTimeLocale(new AxisBottom().locale("es-ES").timeLocale(custom)),
    custom,
    "timeLocale wins",
  );
});

it("axisTimeReference: a time axis's parsed data in order, else the labels its scale offers", () => {
  const data = draw({
    data: ["2026-03-01", "2026-01-01", "2026-02-01"],
    domain: ["2026-01-01", "2026-03-01"],
  });
  assert.deepStrictEqual(
    axisTimeReference(data.axis).map(Number),
    ["2026-01-01", "2026-02-01", "2026-03-01"].map(d => +date(d)),
  );
  const domain = draw({domain: ["2024-01-01", "2020-01-01"]});
  assert.deepStrictEqual(
    axisTimeReference(domain.axis).map(Number),
    domain.axis
      ._getLabels()
      .map(Number)
      .sort((a, b) => a - b),
  );
  assert.ok(
    axisTimeReference(domain.axis).every(d => d.getMonth() === 0),
    "yearly",
  );
});

it("axisTimeReference: without data, labels read the tick interval rather than the domain's ends", () => {
  // Three months apart, the domain's ends alone would read as quarters.
  const {labels} = draw({
    domain: [new Date(2024, 2, 4), new Date(2024, 5, 10)],
  });
  assert.ok(labels.length > 2);
  assert.ok(
    labels.every(l => !/^Q/.test(l)) &&
      labels.some(l => /^[A-Z][a-z]{2} \d/.test(l)),
    `labels name days (got ${labels})`,
  );
});

it("axisDateLabel: a date at the axis's tick interval, always with the year, in its locale", () => {
  const months = Array.from({length: 36}, (_, i) => new Date(2024, i, 1));
  const monthly = draw({data: months, domain: ends(months)});
  assert.ok(
    monthly.labels.some(l => !/\d{4}/.test(l)),
    `middle ticks drop the year (got ${monthly.labels})`,
  );
  assert.strictEqual(axisDateLabel(monthly.axis, months[15]), "Apr 2025");
  assert.strictEqual(axisDateLabel(monthly.axis, months[0]), "Jan 2024");

  const quarters = Array.from(
    {length: 12},
    (_, i) => new Date(2024 + Math.floor(i / 4), (i % 4) * 3, 1),
  );
  const quarterly = draw({
    data: quarters,
    domain: ends(quarters),
    locale: "es-ES",
  });
  assert.strictEqual(
    axisDateLabel(quarterly.axis, quarters[6]),
    "T3 2025",
    "the locale's quarter prefix",
  );

  const days = Array.from(
    {length: 20},
    (_, i) => `2026-03-${String(i + 1).padStart(2, "0")}`,
  );
  const daily = draw({data: days, domain: ends(days)});
  assert.strictEqual(axisDateLabel(daily.axis, date(days[9])), "Mar 10, 2026");
});

it("time axis: the first label drawn, and the first in each new year, names the year", () => {
  const months = Array.from({length: 36}, (_, i) => new Date(2024, i, 1));
  for (const width of [250, 400, 700]) {
    const {axis, labels} = draw({data: months, domain: ends(months), width});
    const shown = axis._shownLabels.map(d => new Date(d));
    const painted = shown.map(axis._labelFormat);
    assert.deepStrictEqual(
      [...painted].sort(),
      [...labels].sort(),
      `${width}px: the shown labels are the painted ones`,
    );
    shown.forEach((d, i) => {
      const opens = !i || shown[i - 1].getFullYear() !== d.getFullYear();
      assert.strictEqual(
        /\d{4}/.test(painted[i]),
        opens,
        `${width}px: "${painted[i]}" (got ${painted})`,
      );
    });
  }
});

it("time axis: hourly labels read their hour, with the date on the first drawn each day", () => {
  const hours = Array.from({length: 12}, (_, i) => new Date(2026, 2, 3, 6 + i));
  const {axis} = draw({data: hours, domain: ends(hours), width: 700});
  const painted = axis._shownLabels.map(axis._labelFormat);
  assert.strictEqual(
    painted[0],
    "Mar 3, 2026, 6 AM",
    `the first label reads its date and hour (got ${painted})`,
  );
  painted
    .slice(1)
    .forEach(l =>
      assert.match(
        l,
        /^\b(?:[1-9]|1[0-2]) [AP]M$/,
        `the rest read their hour (got ${painted})`,
      ),
    );
  const days = Array.from({length: 48}, (_, i) => new Date(2026, 2, 3, 6 + i));
  const multi = draw({data: days, domain: ends(days), width: 400}).axis;
  const shown = multi._shownLabels.map(d => new Date(d));
  shown.forEach((d, i) => {
    const label = multi._labelFormat(d);
    const opens = !i || shown[i - 1].getDate() !== d.getDate();
    assert.strictEqual(/^Mar \d/.test(label), opens, `"${label}"`);
    assert.match(label, /\b(?:[1-9]|1[0-2]) [AP]M$/);
  });
});

it("time axis: half-hourly labels read their clock in the axis's locale", () => {
  const halfHours = Array.from(
    {length: 16},
    (_, i) => new Date(2026, 2, 3, 12, i * 30),
  );
  const labelsIn = locale => {
    const {axis} = draw({
      data: halfHours,
      domain: ends(halfHours),
      width: 1200,
      locale,
    });
    return axis._shownLabels.map(axis._labelFormat);
  };
  const en = labelsIn("en-US");
  assert.ok(en.includes("3:30 PM"), `en-US reads 3:30 PM (got ${en})`);
  assert.ok(
    en.every(l => /[AP]M$/.test(l)),
    `en-US labels read AM or PM (got ${en})`,
  );
  assert.ok(!en.some(l => /\b0\d:/.test(l)), `no leading zero (got ${en})`);
  const es = labelsIn("es-ES");
  assert.ok(es.includes("15:30"), `es-ES reads 15:30 (got ${es})`);
  assert.ok(!es.some(l => /[AP]M/.test(l)), `es-ES has no AM/PM (got ${es})`);
});

it("Timeline: string data with unparseable values draws without NaN", async () => {
  const valid = ["2018", "2019", "2020", "2021", "2022"];
  const paint = async data => {
    document.body.innerHTML = "";
    const tl = new Timeline()
      .domain(ends(valid))
      .data(data)
      .width(400)
      .height(100)
      .duration(0);
    await new Promise(cb => tl.render(cb));
    const svg = document.querySelector("svg.d3plus-render-svg");
    return {tl, html: svg.outerHTML.replace(/Axis-[0-9a-f]{8}/g, "Axis-uuid")};
  };
  const good = await paint(valid.map(date));
  const bad = await paint([
    "2018",
    "nope",
    "2019",
    null,
    "2020",
    "2021",
    "2022",
  ]);
  assert.ok(!bad.html.includes("NaN"), "no NaN");
  assert.deepStrictEqual(
    bad.tl.data().map(Number),
    valid.map(d => +date(d)),
  );
  assert.strictEqual(bad.html, good.html);
});

it("parseTime parses dates, timestamps, and strings, and rejects the rest", () => {
  const d = new Date(2024, 0, 1);
  assert.strictEqual(parseTime(d), d, "a Date passes through");
  assert.strictEqual(+parseTime(+d), +d, "a timestamp parses");
  assert.strictEqual(+parseTime("Q1 2024"), +d, "a quarter string parses");
  assert.strictEqual(+parseTime("2024-01-01"), +d, "an ISO day parses");
  for (const bad of [
    "not a date",
    "n/a",
    null,
    undefined,
    false,
    NaN,
    new Date(NaN),
  ])
    assert.strictEqual(
      parseTime(bad),
      undefined,
      `${String(bad)} does not parse`,
    );
});

it("parseTimeValues keeps only the values that parse", () => {
  const out = parseTimeValues([
    "2024-01-01",
    "nope",
    null,
    +new Date(2024, 6, 1),
  ]);
  assert.deepStrictEqual(out.map(Number), [
    +new Date(2024, 0, 1),
    +new Date(2024, 6, 1),
  ]);
  assert.ok(out.every(d => d instanceof Date));
});

it("axisScaleData parses on a time scale only", () => {
  const strings = ["2024-01-01", "bad"];
  const time = {schema: {scale: "time"}, _data: strings};
  assert.deepStrictEqual(axisScaleData(time).map(Number), [
    +new Date(2024, 0, 1),
  ]);
  const linear = {schema: {scale: "linear"}, _data: strings};
  assert.strictEqual(axisScaleData(linear), strings);
  assert.deepStrictEqual(
    axisScaleData({schema: {scale: "time"}, _data: undefined}),
    [],
  );
});

it("axisTimeDomain parses the domain, falling back to the data's extent", () => {
  const data = [
    new Date(2024, 0, 1),
    new Date(2024, 6, 1),
    new Date(2024, 3, 1),
  ];
  const parsed = axisTimeDomain({
    schema: {domain: ["2023-01-01", "2025-01-01"]},
    _scaleData: data,
  });
  assert.deepStrictEqual(parsed.map(Number), [
    +new Date(2023, 0, 1),
    +new Date(2025, 0, 1),
  ]);
  const fallback = axisTimeDomain({
    schema: {domain: ["nope", "2025-01-01"]},
    _scaleData: data,
  });
  assert.deepStrictEqual(fallback.map(Number), [+data[0], +data[1]]);
  const noData = axisTimeDomain({
    schema: {domain: ["nope", "2025-01-01"]},
    _scaleData: [],
  });
  assert.deepStrictEqual(
    noData.map(d => d && +d),
    [undefined, +new Date(2025, 0, 1)],
  );
});
