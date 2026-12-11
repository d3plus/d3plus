import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `timeInterval` through the chart API on both renderers: daily rows
    aggregate to months, the axis labels months, the "Interval" switcher
    redraws at the period clicked, weeks start on the locale's first day,
    and a timeline lists the periods.
*/

const page = `
  <div id="line" style="display:inline-block;width:600px;height:320px"></div>
  <div id="tree" style="display:inline-block;width:600px;height:320px"></div>`;

const draw = ({renderer, locale = "en-US", interval = "month"}) =>
  new Promise(resolve => {
    const rows = [];
    const start = Date.UTC(2023, 0, 1);
    for (let day = 0; day < 365; day++) {
      const date = new Date(start + day * 864e5).toISOString().slice(0, 10);
      rows.push({store: "A", date, sales: 1});
      rows.push({store: "B", date, sales: 2});
    }
    const line = new window.d3plus.LinePlot()
      .select("#line")
      .data(rows)
      .groupBy("store")
      .time("date")
      .x("date")
      .y("sales")
      .timeline(false)
      .locale(locale)
      .renderer(renderer)
      .duration(0)
      .timeInterval(interval)
      .timeIntervalConfig({position: "top-left"});
    const tree = new window.d3plus.Treemap()
      .select("#tree")
      .data(rows)
      .groupBy("store")
      .sum("sales")
      .time("date")
      .renderer(renderer)
      .duration(0)
      .timeInterval("quarter")
      .timeIntervalConfig({control: false});
    const frame = () =>
      new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const state = () => {
      const a = line._filteredData.filter(d => d.store === "A");
      return {
        points: a.length,
        first: a[0] && +new Date(a[0].date),
        sums: a.map(d => d.sales),
        labels: (() => {
          const out = [];
          const walk = (n, axis) => {
            const inAxis = axis || String(n.key) === "plot-x-axis";
            if (inAxis && n.type === "text") out.push(JSON.stringify(n.lines));
            (n.children || []).forEach(c => walk(c, inAxis));
          };
          walk(line.toScene().root, false);
          return out.join(" ");
        })(),
        buttons: Array.from(
          document.querySelectorAll("#line .d3plus-control-option"),
        ).map(b => ({
          text: b.textContent,
          pressed: b.getAttribute("aria-pressed"),
        })),
        canvas: !!document.querySelector("#line canvas"),
      };
    };
    Promise.all([
      new Promise(r => line.render(r)),
      new Promise(r => tree.render(r)),
    ]).then(async () => {
      await frame();
      const first = state();
      const quarters = new Set(tree._data.map(d => +new Date(d.date))).size;
      const quarter = Array.from(
        document.querySelectorAll("#line .d3plus-control-option"),
      ).find(b => b.dataset.option === "quarter");
      quarter.click();
      await new Promise(r => setTimeout(r, 50));
      await new Promise(r => line.render(r));
      await frame();
      resolve({first, quarters, quarterly: state()});
    });
  });

for (const renderer of ["svg", "canvas"]) {
  it(`daily rows aggregate to months, and the switcher redraws by quarter (${renderer})`, async () => {
    const {first, quarters, quarterly} = await render(page, draw, {renderer});
    assert.strictEqual(first.canvas, renderer === "canvas");
    assert.strictEqual(first.points, 12, "a point per month");
    assert.strictEqual(first.first, +new Date(2023, 0, 1));
    assert.deepStrictEqual(
      first.sums,
      [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
      "summed by month",
    );
    assert.deepStrictEqual(
      first.buttons.map(b => b.text),
      ["Day", "Week", "Month", "Quarter"],
      "a single year isn't offered",
    );
    assert.ok(
      /Jan/.test(first.labels) && /Feb/.test(first.labels),
      first.labels,
    );
    assert.strictEqual(quarters, 4, "the Treemap's rows fall in four quarters");
    assert.deepStrictEqual(quarterly.sums, [90, 91, 92, 92], "by quarter");
    assert.deepStrictEqual(
      quarterly.buttons.filter(b => b.pressed === "true").map(b => b.text),
      ["Quarter"],
    );
  });
}

it("weeks start on the locale's first day", async () => {
  const sunday = await render(page, draw, {renderer: "svg", interval: "week"});
  const monday = await render(page, draw, {
    renderer: "svg",
    interval: "week",
    locale: "es-ES",
  });
  assert.strictEqual(new Date(sunday.first.first).getDay(), 0);
  assert.strictEqual(new Date(monday.first.first).getDay(), 1);
  assert.strictEqual(monday.first.buttons[0].text, "Día", "translated");
});

/** Runs in the page: a BarChart over a timeline, with an accessor time, picks a span and switches periods. */
const switching = ({renderer}) =>
  new Promise(resolve => {
    const rows = [];
    for (let m = 0; m < 24; m++)
      for (let d = 1; d <= 28; d += 9)
        rows.push({
          store: "A",
          year: 2023 + Math.floor(m / 12),
          month: (m % 12) + 1,
          day: d,
          sales: 1,
        });
    const when = d => new Date(d.year, d.month - 1, d.day);
    const bars = new window.d3plus.BarChart()
      .select("#line")
      .data(rows)
      .groupBy("store")
      .time(when)
      .x(when)
      .y("sales")
      .renderer(renderer)
      .duration(0)
      .timeInterval("month")
      .timeIntervalConfig({position: "top-left"});
    const frame = () =>
      new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const state = () => ({
      selection: (bars._timelineSelection || []).map(Number),
      filter: typeof bars.schema.timeFilter === "function",
      sums: bars._filteredData.map(d => d.sales),
      untouched:
        bars.data() === rows &&
        rows.every(d => !("__d3plusInterval_time" in d)),
    });
    const click = option =>
      Array.from(document.querySelectorAll("#line .d3plus-control-option"))
        .find(b => b.dataset.option === option)
        .click();
    new Promise(r => bars.render(r)).then(async () => {
      await frame();
      const first = state();
      // A viewer's pick on the timeline: May through August 2023.
      const from = new Date(2023, 4, 1),
        to = new Date(2023, 7, 1);
      bars._timelineSelection = [from, to];
      bars.timeFilter(d => {
        const t = +bars.schema.time(d);
        return t >= +from && t <= +to;
      });
      await new Promise(r => bars.render(r));
      const picked = state();
      click("quarter");
      await new Promise(r => setTimeout(r, 50));
      await new Promise(r => bars.render(r));
      await frame();
      const quarterly = state();
      click("year");
      await new Promise(r => setTimeout(r, 50));
      await new Promise(r => bars.render(r));
      resolve({first, picked, quarterly, yearly: state()});
    });
  });

for (const renderer of ["svg", "canvas"]) {
  it(`switching periods keeps the timeline's pick, widened to whole periods (${renderer})`, async () => {
    const {first, picked, quarterly, yearly} = await render(page, switching, {
      renderer,
    });
    assert.ok(first.untouched, "data() is the rows as given, untouched");
    assert.deepStrictEqual(
      first.sums,
      Array(24).fill(4),
      "a bar a month, from an accessor",
    );
    assert.deepStrictEqual(picked.sums, [4, 4, 4, 4], "May to August");
    assert.deepStrictEqual(
      quarterly.selection,
      [+new Date(2023, 3, 1), +new Date(2023, 6, 1)],
      "Q2 and Q3",
    );
    assert.deepStrictEqual(quarterly.sums, [12, 12]);
    assert.ok(quarterly.untouched);
    assert.deepStrictEqual(yearly.selection, [
      +new Date(2023, 0, 1),
      +new Date(2023, 0, 1),
    ]);
    assert.deepStrictEqual(yearly.sums, [48], "2023");
  });
}
