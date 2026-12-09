import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Two-tier time axes on a Plot, on both renderers: a daily LinePlot labels
    its ticks with day numbers and names each month once in a row beneath
    them, split by short dividers that stay clear of the tick labels;
    zooming in swaps the tiers for the window it shows; a narrow chart
    leaves out the names that don't fit, falling back to one tier when none
    does; and the tiers sit alongside period labels, minor
    ticks, range breaks, and small multiples. `timeLevels: false` draws one
    tier.
*/

const box = "<div id='viz' style='width:640px;height:360px'></div>";

// Page-side helpers: sample data, a render promise, and the x axis's
// labels, outer row, and dividers as painted.
const PRELUDE = `
  const series = (count, step, start) => Array.from({length: count}, (_, i) => ({
    id: "a", date: new Date(+start + i * step), value: 50 + 30 * Math.sin(i / 5) + ((i * 7) % 11),
  }));
  const DAY = 864e5;
  const done = chart => new Promise(resolve =>
    chart.select("#viz").duration(0).legend(false).renderer(arg.renderer).render(resolve));
  const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  // Visits each node with the y its parents' transforms move it by.
  const walk = (nodes, fn, dy = 0) => nodes.forEach(n => {
    fn(n, dy);
    if (n.children) walk(n.children, fn, dy + (n.transform?.y ?? 0));
  });
  const axisState = (chart, axis = chart._xAxis) => {
    const outer = (axis._levelLayout?.rows[0]?.boxes ?? []).map(b => b.text);
    const ticks = [...new Set(axis._tickShape._data.filter(d => d.text).map(d => d.text))];
    const texts = [], dividers = [];
    walk(chart.toScene().root.children, n => {
      if (n.type === "group" && /x-axis$/.test(String(n.key)) && !/grid/.test(String(n.key)))
        walk(n.children, (m, dy) => {
          if (m.type === "text")
            texts.push({text: m.lines.map(l => l.text).join(" "), y: dy + (m.transform?.y ?? 0) + (m.y ?? 0) + (m.lines[0]?.y ?? 0)});
          if (m.type === "line" && /^level-divider/.test(String(m.key)))
            dividers.push(m.points.map(([x, y]) => [x, dy + y]));
        });
    });
    return {outer, ticks, texts, dividers, canvas: !!document.querySelector("#viz canvas")};
  };
`;

/** Runs `body` in the page after the prelude. */
function page(body, arg) {
  return render(
    box,
    new Function("arg", `return (async () => { ${PRELUDE} ${body} })()`),
    arg,
  );
}

const line = (config = "") => `
  const chart = new d3plus.LinePlot()
    .data(series(75, DAY, new Date(2024, 0, 10)))
    .groupBy("id").x("date").y("value")${config};
  await done(chart);
`;

for (const renderer of ["svg", "canvas"]) {
  it(`day numbers over month names, split by dividers (${renderer})`, async () => {
    const r = await page(`${line()} return axisState(chart);`, {renderer});
    assert.strictEqual(r.canvas, renderer === "canvas");
    assert.ok(
      r.ticks.length > 2 && r.ticks.every(t => /^\d+$/.test(t)),
      r.ticks.join(", "),
    );
    assert.deepStrictEqual(r.outer, [
      "January 2024",
      "February 2024",
      "March 2024",
    ]);
    const painted = r.texts.map(t => t.text);
    for (const name of r.outer) assert.ok(painted.includes(name), name);
    assert.strictEqual(r.dividers.length, 2);
    // Each divider runs in the outer row only: below every tick label.
    const tickBottom = Math.max(
      ...r.texts.filter(t => /^\d+$/.test(t.text)).map(t => t.y),
    );
    for (const [[, y0]] of r.dividers) assert.ok(y0 > tickBottom, `${y0}`);
  });

  it(`zooming in swaps the tiers (${renderer})`, async () => {
    const r = await page(
      `
      const chart = new d3plus.LinePlot()
        .data(series(900, DAY, new Date(2022, 0, 1)))
        .groupBy("id").x("date").time("date").timeline(false).y("value").zoomMax(64);
      await done(chart);
      const base = axisState(chart);
      for (let i = 0; i < 4; i++) document.querySelector("#viz .zoom-in").click();
      await frames();
      return {base, zoomed: axisState(chart)};
    `,
      {renderer},
    );
    assert.ok(
      r.base.outer.includes("2023") &&
        r.base.ticks.every(t => /^[A-Z][a-z]{2}$/.test(t)),
      `months over years: ${r.base.ticks} / ${r.base.outer}`,
    );
    assert.ok(
      r.zoomed.ticks.every(t => /^\d+$/.test(t)),
      `days when zoomed: ${r.zoomed.ticks}`,
    );
    assert.ok(
      r.zoomed.outer.some(t => /^[A-Z][a-z]+ \d{4}$/.test(t)),
      `under month names: ${r.zoomed.outer}`,
    );
    // The zoomed axis keeps its unzoomed size: both rows stay put.
    const rows = state => {
      const y = list => state.texts.find(t => list.includes(t.text))?.y;
      return [y(state.ticks), y(state.outer)];
    };
    const [tickY, rowY] = rows(r.base);
    const [zoomTickY, zoomRowY] = rows(r.zoomed);
    assert.ok(rowY > tickY, `${tickY} ${rowY}`);
    assert.ok(Math.abs(zoomTickY - tickY) < 1, `${tickY} → ${zoomTickY}`);
    assert.ok(Math.abs(zoomRowY - rowY) < 1, `${rowY} → ${zoomRowY}`);
  });

  it(`a narrow chart leaves out the names that don't fit (${renderer})`, async () => {
    const r = await page(
      `
      document.querySelector("#viz").style.width = "300px";
      const chart = new d3plus.LinePlot()
        .data(series(121, DAY, new Date(2024, 1, 1)))
        .groupBy("id").x("date").y("value");
      await done(chart);
      return axisState(chart);
    `,
      {renderer},
    );
    // February to May: "February 2024" can't fit its month, the shorter
    // "May 2024" can, and the tiers stay.
    assert.strictEqual(r.outer.length, 4, r.outer.join("|"));
    assert.strictEqual(r.outer[0], "");
    assert.strictEqual(r.outer[3], "May 2024");
    assert.strictEqual(r.dividers.length, 3);
    assert.ok(
      r.ticks.every(t => /^\d+$/.test(t)),
      `the ticks name their days alone: ${r.ticks}`,
    );
  });

  it(`a chart that fits no name falls back to one tier; timeLevels: false opts out (${renderer})`, async () => {
    const r = await page(
      `
      document.querySelector("#viz").style.width = "150px";
      ${line()}
      const narrow = axisState(chart);
      document.querySelector("#viz").style.width = "640px";
      chart.xConfig({timeLevels: false});
      await done(chart);
      return {narrow, off: axisState(chart)};
    `,
      {renderer},
    );
    for (const state of [r.narrow, r.off]) {
      assert.deepStrictEqual(state.outer, []);
      assert.strictEqual(state.dividers.length, 0);
      assert.ok(
        state.ticks.some(t => /[A-Za-z]/.test(t)),
        `one tier names its dates: ${state.ticks}`,
      );
    }
  });

  it(`period labels, minor ticks, and range breaks keep the tiers (${renderer})`, async () => {
    const r = await page(
      `
      const quarterly = Array.from({length: 12}, (_, q) => ({id: "a", date: new Date(2021, q * 3, 1), value: 20 + ((q * 5) % 9)}));
      const chart = new d3plus.LinePlot()
        .data(quarterly).groupBy("id").x("date").y("value")
        .xConfig({tickLabelPosition: "period", minorTicks: true});
      await done(chart);
      const periods = axisState(chart);
      periods.years = [2022, 2023].map(y => chart._xAxis._getPosition(new Date(y, 0, 1)));
      const weekdays = series(60, DAY, new Date(2024, 0, 1)).filter(d => d.date.getDay() % 6 !== 0);
      chart.data(weekdays).xConfig({tickLabelPosition: "tick", minorTicks: false, rangeBreaks: ["weekends"]});
      await done(chart);
      return {periods, breaks: axisState(chart)};
    `,
      {renderer},
    );
    assert.ok(
      r.periods.ticks.every(t => /^Q[1-4]$/.test(t)),
      r.periods.ticks.join(", "),
    );
    assert.deepStrictEqual(r.periods.outer, ["2021", "2022", "2023"]);
    // Each year's divider sits at its first quarter's tick, reaching in
    // to the axis line past the quarter labels centered beside it.
    assert.deepStrictEqual(
      r.periods.dividers.map(([[x]]) => Math.round(x)),
      r.periods.years.map(Math.round),
    );
    const quarterTop = Math.min(
      ...r.periods.texts.filter(t => /^Q[1-4]$/.test(t.text)).map(t => t.y),
    );
    for (const [[, y0]] of r.periods.dividers)
      assert.ok(y0 < quarterTop, `${y0} starts above ${quarterTop}`);
    assert.ok(
      r.breaks.ticks.every(t => /^\d+$/.test(t)),
      r.breaks.ticks.join(", "),
    );
    assert.ok(r.breaks.outer.includes("February 2024"), `${r.breaks.outer}`);
  });

  it(`each small multiple draws its own tiers (${renderer})`, async () => {
    const r = await page(
      `
      const data = [];
      ["North", "South"].forEach((id, k) =>
        series(75, DAY, new Date(2024, 0, 10)).forEach(d => data.push({...d, id, value: d.value + k * 10})));
      const chart = new d3plus.LinePlot()
        .data(data).groupBy("id").facet("id").x("date").y("value");
      await done(chart);
      const months = [];
      walk(chart.toScene().root.children, n => {
        if (n.type === "text" && /^[A-Z][a-z]+ 2024$/.test(n.lines.map(l => l.text).join(" ")))
          months.push(n.lines[0].text);
      });
      return {months};
    `,
      {renderer},
    );
    assert.ok(
      r.months.filter(t => t === "February 2024").length >= 2,
      r.months.join(", "),
    );
  });
}
