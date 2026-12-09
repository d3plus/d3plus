/* global requestAnimationFrame, setTimeout */
import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    A Plot's tooltips label a time axis's values at the interval the axis
    labels its ticks, always with the year, whether the data holds date
    strings, Dates, or timestamps; an axis `tickFormat` still wins, and a
    category axis's strings read as given. Driven in Chromium through real
    pointer events, on both renderers.
*/

const days = ["2026-01-01", "2026-04-01", "2026-07-01", "2026-10-01"];

const sources = {
  "date strings": `() => ${JSON.stringify(days)}`,
  Dates: `() => ${JSON.stringify(days)}.map(s => new Date(s + "T00:00"))`,
  timestamps: `() => ${JSON.stringify(days)}.map(s => +new Date(s + "T00:00"))`,
};

/**
    Renders a chart over the values `xs` builds (one series for "single", two
    for "shared"), hovers the discrete position at `index` (else the third of
    four), and reads the tooltip and the discrete axis's tick labels.
*/
const probe = ([kind, xs, config, renderer, series, index]) =>
  new Promise(resolve => {
    const values = new Function(`return (${xs})();`)();
    // A `tickFormat` arrives as a function body (functions don't cross into the page).
    const format = config.xConfig && config.xConfig.tickFormat;
    if (typeof format === "string")
      config = {...config, xConfig: {tickFormat: new Function("d", format)}};
    const data = [];
    ["Alpha", "Beta"]
      .slice(0, series)
      .forEach((id, s) =>
        values.forEach((date, k) =>
          data.push({id, date, value: 10 * (s + 1) + k}),
        ),
      );
    const viz = new window.d3plus[kind]()
      .data(data)
      .groupBy("id")
      .x("date")
      .y("value")
      .config(config)
      .renderer(renderer)
      .legend(false)
      .duration(0)
      .select("#viz");
    viz.render(() => {
      const host = document.querySelector(
        `#viz ${renderer === "canvas" ? "canvas.d3plus-render-canvas" : "svg.d3plus-render-svg"}`,
      );
      const discrete = viz.schema.discrete || "x";
      const r = host.getBoundingClientRect();
      const a = viz._plotArea,
        c = viz._chartTransform;
      // A LinePlot hovers empty space near the top of the plot area; a BarChart its third bar.
      const bar =
        discrete === "y" && host.querySelector('rect[data-key*="Jul 01 2026"]');
      const box = bar && bar.getBoundingClientRect();
      const at =
        discrete === "x"
          ? [
              index === undefined
                ? r.left + c.x + a.x + a.width * 0.66
                : r.left + c.x + viz._xFunc(viz._xAxis._scaleData[index]),
              r.top + c.y + a.y + 4,
            ]
          : box
            ? [box.left + 4, box.top + box.height / 2]
            : [
                r.left + c.x + a.x + 4,
                r.top + c.y + viz._yFunc(new Date(`${values[2]}T00:00`)),
              ];
      // The SVG renderer picks from the event target; the canvas hit-tests the point.
      const surface = host.querySelector('[data-key="plot-hover-surface"]');
      (bar || surface || host).dispatchEvent(
        new MouseEvent("mousemove", {
          clientX: at[0],
          clientY: at[1],
          bubbles: true,
        }),
      );
      requestAnimationFrame(() =>
        setTimeout(() => {
          const tip = document.querySelector(".d3plus-tooltip");
          const cells = sel =>
            tip
              ? Array.from(tip.querySelectorAll(sel)).map(tr =>
                  Array.from(tr.querySelectorAll("td, th")).map(
                    td => td.textContent,
                  ),
                )
              : [];
          const ticks = [];
          const walk = (node, path = []) => {
            if (node.type === "text" && path.includes(`plot-${discrete}-axis`))
              ticks.push(node.lines.map(l => l.text).join(" "));
            (node.children || []).forEach(child =>
              walk(child, path.concat(node.key)),
            );
          };
          walk(viz._paintedScene.root);
          resolve({
            thead: cells("thead tr"),
            tbody: cells("tbody tr"),
            ticks,
            scale: viz[`_${discrete}Axis`].scale(),
          });
        }, 50),
      );
    });
  });

const run = (kind, xs, config, renderer, series, index) =>
  render('<div id="viz" style="width:600px;height:400px"></div>', probe, [
    kind,
    xs,
    config,
    renderer,
    series,
    index,
  ]);

const shortMonths = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
    Longer series whose middle ticks drop the year. Each `label(k)` is the
    tooltip label of the k-th value (k read back from the hovered row's value).
*/
const spans = {
  monthly: {
    xs: "() => Array.from({length: 36}, (_, i) => new Date(2024, i, 1))",
    index: 14,
    label: k => `${shortMonths[k % 12]} ${2024 + Math.floor(k / 12)}`,
  },
  daily: {
    xs: '() => Array.from({length: 20}, (_, i) => `2026-03-${String(i + 1).padStart(2, "0")}`)',
    index: 9,
    label: k => `Mar ${k + 1}, 2026`,
  },
  quarterly: {
    xs: '() => Array.from({length: 12}, (_, i) => `${2024 + Math.floor(i / 4)}-${String((i % 4) * 3 + 1).padStart(2, "0")}-01`)',
    index: 6,
    label: k => `Q${(k % 4) + 1} ${2024 + Math.floor(k / 4)}`,
  },
};

for (const renderer of ["svg", "canvas"]) {
  for (const [name, xs] of Object.entries(sources)) {
    it(`LinePlot (${renderer}) — ${name} on a time axis read like the axis ticks in the tooltip`, async function () {
      const shared = await run("LinePlot", xs, {time: "date"}, renderer, 2);
      assert.strictEqual(shared.scale, "time");
      // The axis writes "Q3" under "2026"; the tooltip, alone, both.
      assert.ok(
        shared.ticks.includes("Q3") && shared.ticks.includes("2026"),
        `the axis labels Q3 under 2026 (got ${shared.ticks})`,
      );
      assert.deepStrictEqual(
        shared.thead,
        [["date", "Q3 2026"]],
        "the shared header names the hovered date",
      );
      const single = await run("LinePlot", xs, {time: "date"}, renderer, 1);
      assert.deepStrictEqual(
        single.tbody[0],
        ["date", "Q3 2026"],
        "the single tooltip's x row names the hovered date",
      );
    });
  }

  for (const [name, {xs, index, label}] of Object.entries(spans)) {
    it(`LinePlot (${renderer}) — ${name} tooltips keep the year the axis drops from its middle ticks`, async function () {
      const shared = await run(
        "LinePlot",
        xs,
        {time: "date"},
        renderer,
        2,
        index,
      );
      assert.ok(
        shared.ticks.some(t => !/\d{4}/.test(t)),
        `some middle ticks drop the year (got ${shared.ticks})`,
      );
      const alpha = shared.tbody.find(row => row[0] === "Alpha");
      const k = +alpha[1] - 10;
      assert.ok(Math.abs(k - index) <= 1, `hovered a middle value (${k})`);
      assert.deepStrictEqual(
        shared.thead,
        [["date", label(k)]],
        "the shared header has the year",
      );
      const single = await run(
        "LinePlot",
        xs,
        {time: "date"},
        renderer,
        1,
        index,
      );
      const j = +single.tbody[1][1] - 10;
      assert.deepStrictEqual(
        single.tbody[0],
        ["date", label(j)],
        "the single tooltip's x row has the year",
      );
    });
  }

  it(`LinePlot (${renderer}) — an xConfig tickFormat labels time values in the tooltip`, async function () {
    const config = {time: "date", xConfig: {tickFormat: "return `@${d}`;"}};
    const shared = await run(
      "LinePlot",
      sources["date strings"],
      config,
      renderer,
      2,
    );
    assert.deepStrictEqual(shared.thead, [["date", "@2026-07-01"]]);
  });

  it(`BarChart (${renderer}) — date strings on a time y axis read like the axis ticks in the tooltip`, async function () {
    const config = {discrete: "y", x: "value", y: "date", time: "date"};
    const r = await run(
      "BarChart",
      sources["date strings"],
      config,
      renderer,
      1,
    );
    assert.strictEqual(r.scale, "time");
    // Quarters beside a column naming their year (see `timeLevels`); the
    // tooltip writes the quarter in full.
    assert.ok(
      r.ticks.includes("Q3") && r.ticks.includes("2026"),
      `the axis labels Q3 in 2026 (got ${r.ticks})`,
    );
    assert.deepStrictEqual(r.tbody[1], ["date", "Q3 2026"]);
  });

  it(`LinePlot (${renderer}) — strings on a category axis read as given`, async function () {
    const fruit = `() => ["Apples", "Bananas", "Cherries", "Durians"]`;
    const shared = await run("LinePlot", fruit, {}, renderer, 2);
    assert.strictEqual(shared.scale, "point");
    assert.deepStrictEqual(shared.thead, [["date", "Cherries"]]);
    const single = await run("LinePlot", fruit, {}, renderer, 1);
    assert.deepStrictEqual(single.tbody[0], ["date", "Cherries"]);
    const iso = await run("LinePlot", sources["date strings"], {}, renderer, 1);
    assert.deepStrictEqual(
      iso.tbody[0],
      ["date", "2026-07-01"],
      "date strings without a time axis read as given",
    );
  });
}
