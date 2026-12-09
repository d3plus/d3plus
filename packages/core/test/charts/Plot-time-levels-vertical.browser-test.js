import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Two-tier time axes on a vertical time axis, on both renderers: the
    ticks name their unit alone and each period is named once in a column
    of its own beside them, split by dividers at each period's start. A
    name the column can't hold is left out; a chart that holds none falls
    back to one tier, as `timeLevels: false` and a `tickFormat` do.
*/

// Page-side helpers: sample data, a render promise, and the y axis's
// labels, outer column, and dividers as painted.
const PRELUDE = `
  const monthly = Array.from({length: 30}, (_, m) => ({
    id: "a", date: new Date(2022, 6 + m, 1), value: 40 + ((m * 13) % 17),
  }));
  const days = (count, month, day) => Array.from({length: count}, (_, i) => ({
    id: "a", date: new Date(2024, month, day + i), value: 20 + ((i * 7) % 11),
  }));
  const daily = days(24, 0, 20);
  const done = chart => new Promise(resolve =>
    chart.select("#viz").duration(0).legend(false).renderer(arg.renderer).render(resolve));
  // Visits each node with the offset its parents' transforms move it by.
  const walk = (nodes, fn, dx = 0, dy = 0) => nodes.forEach(n => {
    fn(n, dx, dy);
    if (n.children) walk(n.children, fn, dx + (n.transform?.x ?? 0), dy + (n.transform?.y ?? 0));
  });
  const axisState = (chart, axis = chart._yAxis) => {
    const layout = axis._levelLayout;
    const outer = (layout?.rows[0]?.boxes ?? []).map(b => b.text);
    const ticks = [...new Set(axis._tickShape._data.filter(d => d.text).map(d => d.text))];
    const texts = [], dividers = [];
    walk(chart.toScene().root.children, n => {
      if (n.type === "group" && /y-axis$/.test(String(n.key)) && !/grid/.test(String(n.key)))
        walk(n.children, (m, dx) => {
          if (m.type === "text")
            texts.push({
              text: m.lines.map(l => l.text).join(" "),
              x: dx + (m.transform?.x ?? 0) + (m.x ?? 0),
            });
          if (m.type === "line" && /^level-divider/.test(String(m.key)))
            dividers.push(m.points.map(([x, y]) => [dx + x, y]));
        });
    });
    return {
      outer,
      ticks,
      texts,
      dividers,
      at: (layout?.dividers ?? []).map(d => d.at),
      canvas: !!document.querySelector("#viz canvas"),
    };
  };
`;

/** Runs `body` in the page after the prelude, in a chart of the given size. */
function page(body, arg, size = "width:560px;height:560px") {
  return render(
    `<div id='viz' style='${size}'></div>`,
    new Function("arg", `return (async () => { ${PRELUDE} ${body} })()`),
    arg,
  );
}

const vertical = (data, config = "", chart = "LinePlot") => `
  const chart = new d3plus.${chart}()
    .data(${data})
    .groupBy("id").discrete("y").x("value").y("date")${config};
  await done(chart);
`;

const near = (a, b, msg) =>
  assert.ok(Math.abs(a - b) < 0.5, `${msg} (${a} vs ${b})`);

for (const renderer of ["svg", "canvas"]) {
  it(`vertical: month names beside a column of years (${renderer})`, async () => {
    const r = await page(
      `${vertical("monthly")}
      const state = axisState(chart);
      const y = d => chart._yAxis._getPosition(d);
      state.starts = [2023, 2024].map(
        year => (y(new Date(year - 1, 11, 1)) + y(new Date(year, 0, 1))) / 2,
      );
      return state;`,
      {renderer},
    );
    assert.strictEqual(r.canvas, renderer === "canvas");
    // The latest period sits at the top.
    assert.deepStrictEqual(r.outer, ["2024", "2023", "2022"]);
    assert.ok(
      r.ticks.length > 2 && r.ticks.every(t => /^[A-Z][a-z]{2}$/.test(t)),
      r.ticks.join(", "),
    );
    // The months are categories: a divider sits between each December and January.
    assert.strictEqual(r.at.length, 2);
    r.at.forEach(at =>
      near(Math.min(...r.starts.map(s => Math.abs(s - at))), 0, "at a year"),
    );
    // The years are painted in a column of their own, outside the months.
    const year = r.texts.find(t => t.text === "2023");
    const months = r.texts.filter(t => r.ticks.includes(t.text));
    assert.ok(year, "2023 is painted");
    assert.ok(
      months.every(t => t.x > year.x),
      "the year column sits outside the month labels",
    );
    // Each divider runs across the column, not the month labels.
    assert.strictEqual(r.dividers.length, 2);
    const monthLeft = Math.min(...months.map(t => t.x));
    r.dividers.forEach(points => {
      assert.strictEqual(points[0][1], points[1][1], "a horizontal divider");
      assert.ok(
        Math.max(points[0][0], points[1][0]) <= monthLeft + 0.5,
        "clear of the month labels",
      );
    });
  });

  it(`vertical: Date categories name their months beside the days (${renderer})`, async () => {
    const r = await page(
      `${vertical("daily", "", "BarChart")}
      const state = axisState(chart);
      const axis = chart._yAxis;
      const band = axis._d3Scale.bandwidth ? axis._d3Scale.bandwidth() / 2 : 0;
      const y = d => axis._getPosition(d) + band;
      state.between = (y(new Date(2024, 0, 31)) + y(new Date(2024, 1, 1))) / 2;
      return state;`,
      {renderer},
    );
    assert.deepStrictEqual(r.outer, ["February 2024", "January 2024"]);
    assert.ok(
      r.ticks.every(t => /^\d+$/.test(t)),
      r.ticks.join(", "),
    );
    assert.strictEqual(r.at.length, 1, "one divider, between the months");
    // Halfway between January's last day and February's first.
    near(r.at[0], r.between, "between Jan 31 and Feb 1");
  });

  it(`vertical: a short chart falls back to one tier (${renderer})`, async () => {
    const r = await page(
      `${vertical("monthly")} return axisState(chart);`,
      {renderer},
      "width:560px;height:160px",
    );
    assert.deepStrictEqual(r.outer, []);
    assert.deepStrictEqual(r.dividers, []);
  });

  it(`vertical: a narrow chart leaves out the names its column can't hold (${renderer})`, async () => {
    // "March 2024" wraps into the narrow column; "February" can't.
    const r = await page(
      `${vertical("days(40, 1, 10)")} return axisState(chart);`,
      {renderer},
      "width:220px;height:560px",
    );
    assert.deepStrictEqual(r.outer, ["March 2024", ""]);
    assert.strictEqual(r.at.length, 1, "the divider stays");
  });

  it(`vertical: a narrow chart that holds no name falls back to one tier (${renderer})`, async () => {
    const r = await page(
      `${vertical("days(30, 10, 20)")} return axisState(chart);`,
      {renderer},
      "width:220px;height:560px",
    );
    assert.deepStrictEqual(r.outer, []);
    assert.ok(
      r.ticks.some(t => /^[A-Z][a-z]{2} \d+$/.test(t)),
      `written in full: ${r.ticks.join(", ")}`,
    );
  });

  it(`vertical: timeLevels false and a tickFormat draw one tier (${renderer})`, async () => {
    const off = await page(
      `${vertical("monthly", ".yConfig({timeLevels: false})")} return axisState(chart);`,
      {renderer},
    );
    assert.deepStrictEqual(off.outer, []);
    const formatted = await page(
      `${vertical("monthly", ".yConfig({tickFormat: d => new Date(d).getFullYear() + '!'})")} return axisState(chart);`,
      {renderer},
    );
    assert.deepStrictEqual(formatted.outer, []);
    assert.ok(formatted.ticks.every(t => t.endsWith("!")));
  });
}
