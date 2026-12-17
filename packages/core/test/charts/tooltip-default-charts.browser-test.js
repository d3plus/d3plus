import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";

/**
    The chart a tooltip shows when `tooltipConfig.chart` is unset, in
    Chromium on SVG and Canvas: a Treemap tile beside a one-period timeline
    draws its history, a Pie's threshold bucket its largest members, and a
    bar of a non-shared grouped BarChart every series at its tick. A
    LinePlot over time, and `tooltipConfig.chart: false`, draw none.
*/

const countries = ["Brazil", "Canada", "China", "India", "Japan", "Kenya"];
const countries2 = ["Mexico", "Peru", "Chile", "Egypt", "Ghana", "Fiji"];
const rows = [...countries, ...countries2].flatMap((country, c) =>
  [2020, 2021, 2022, 2023].map((year, t) => ({
    country,
    year,
    value: (c < 6 ? 100 + c * 40 : 4 + c) + t * (c % 2 ? 3 : -2),
  })),
);
const sales = ["Q1", "Q2", "Q3"].flatMap((quarter, q) =>
  ["Hardware", "Software", "Services"].map((product, p) => ({
    quarter,
    product,
    sales: 40 + p * 25 + q * 5,
  })),
);

/**
    Runs in the page: draws a chart, and puts on `window` a function giving
    the client point inside the mark whose row passes a test, and one
    describing the tooltip's chart.
*/
const setUp = async ({type, config, renderer, rows}) => {
  const d3plus = window.d3plus;
  const viz = new d3plus[type]()
    .select("#viz")
    .data(JSON.parse(JSON.stringify(rows)))
    .renderer(renderer)
    .width(700)
    .height(450)
    .duration(0)
    .config(JSON.parse(JSON.stringify(config)));
  window.__viz = viz;
  await new Promise(r => viz.render(r));
  window.__markPoint = (key, value) => {
    const surface = document.querySelector(
      renderer === "canvas" ? "#viz canvas" : "#viz svg",
    );
    const box = surface.getBoundingClientRect();
    let found;
    const inside = (n, x, y) => {
      if (n.type === "rect") return [x + n.x + n.width / 2, y + n.y + 6];
      if (n.type !== "path" || !n.d) return undefined;
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", n.d);
      svg.appendChild(path);
      document.body.appendChild(svg);
      const b = path.getBBox();
      let hit;
      for (let k = 0; k <= 20 && !hit; k++)
        for (let j = 0; j <= 20 && !hit; j++) {
          const p = new DOMPoint(
            b.x + b.width * (((k + 10) % 21) / 20),
            b.y + b.height * (((j + 10) % 21) / 20),
          );
          if (path.isPointInFill(p)) hit = [x + p.x, y + p.y];
        }
      svg.remove();
      return hit;
    };
    const walk = (n, x, y) => {
      const t = n.transform || {};
      const nx = x + (t.x || 0),
        ny = y + (t.y || 0);
      let d = n.datum;
      while (d && d.__d3plus__ && d.data) d = d.data;
      if (
        !found &&
        d &&
        d[key] === value &&
        n.interactionGroup !== "legend" &&
        !String(n.key).endsWith("::hit")
      ) {
        const at = inside(n, nx, ny);
        if (at) {
          found = at;
          window.__markColor = n.paint && n.paint.fill;
        }
      }
      for (const c of n.children || []) walk(c, nx, ny);
    };
    if (key === "legend") {
      const entry = n => {
        if (found || n.interactionGroup !== "legend") return;
        let d = n.datum;
        while (d && d.__d3plus__ && d.data) d = d.data;
        if (d && d.region === value && n.type === "rect")
          found = [n.x + n.width / 2, n.y + n.height / 2];
      };
      const each = (n, x, y) => {
        const t = n.transform || {};
        entry({
          ...n,
          x: (n.x || 0) + x + (t.x || 0),
          y: (n.y || 0) + y + (t.y || 0),
        });
        for (const c of n.children || [])
          each(c, x + (t.x || 0), y + (t.y || 0));
      };
      for (const n of viz._paintedScene.root.children) each(n, 0, 0);
    } else {
      const c = viz._chartTransform || {x: 0, y: 0};
      for (const n of viz._chartScene || []) walk(n, c.x || 0, c.y || 0);
    }
    return found && [box.left + found[0], box.top + found[1]];
  };
  window.__tooltipChart = () => {
    const nested = viz._tooltipClass._chartSlot.chart;
    const node = document.querySelector(
      ".d3plus-tooltip .d3plus-tooltip-chart .d3plus-nested-chart",
    );
    const note = document.querySelector(
      ".d3plus-tooltip .d3plus-tooltip-chart-note",
    );
    return {
      shown: Boolean(node),
      type: nested ? nested.constructor._displayName : null,
      renderer: nested ? nested._renderer || "svg" : null,
      canvas: Boolean(node && node.querySelector("canvas")),
      height: node ? node.offsetHeight : 0,
      rows: nested ? nested._data.map(d => ({...d})) : [],
      colors: nested
        ? nested._data.map((d, i) => nested.schema.color(d, i))
        : [],
      labels:
        nested && typeof nested._yConfig.tickFormat === "function"
          ? nested._data.map(d => nested._yConfig.tickFormat(d.id))
          : [],
      note: note ? note.textContent : null,
      opacity: nested
        ? nested._data.map(d => {
            const o = nested.schema.shapeConfig.opacity;
            return typeof o === "function" ? o(d) : 1;
          })
        : [],
      text: document.querySelector(".d3plus-tooltip")?.innerText || "",
    };
  };
};

const hover = async (page, key, value) => {
  const point = await page.evaluate(
    ([k, v]) => window.__markPoint(k, v),
    [key, value],
  );
  assert.ok(point, `found the ${value} mark`);
  await page.mouse.move(point[0] - 3, point[1] - 3);
  await page.mouse.move(point[0], point[1]);
  await page.waitForTimeout(200);
  return page.evaluate(() => window.__tooltipChart());
};

for (const renderer of ["svg", "canvas"]) {
  it(`a Treemap tile beside a one-period timeline draws its history (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "Treemap",
        renderer,
        rows,
        config: {groupBy: "country", sum: "value", time: "year"},
      });
      const out = await hover(page, "country", "Japan");
      assert.ok(out.shown, "the tooltip holds a chart");
      assert.strictEqual(out.type, "LinePlot");
      assert.strictEqual(out.renderer, renderer);
      assert.strictEqual(out.canvas, renderer === "canvas");
      assert.strictEqual(out.height, 90);
      assert.deepStrictEqual(
        out.rows.filter(d => d.id === "history").map(d => [d.value, d.current]),
        [
          [260, false],
          [258, false],
          [256, false],
          [254, true],
        ],
        "its value in each year, the shown one current",
      );
      assert.strictEqual(
        out.rows.filter(d => d.id.startsWith("fill")).length,
        4,
        "over a fill",
      );
      const color = await page.evaluate(() => window.__markColor);
      assert.deepStrictEqual([...new Set(out.colors)], [color]);
    });
  });

  it(`a Pie's threshold bucket draws its five largest members in its color, in place of its list (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "Pie",
        renderer,
        rows: rows.filter(d => d.year === 2023),
        config: {groupBy: "country", value: "value", threshold: 0.05},
      });
      const out = await hover(page, "_isAggregation", true);
      assert.ok(out.shown);
      assert.strictEqual(out.type, "BarChart");
      assert.strictEqual(out.renderer, renderer);
      assert.strictEqual(out.rows.length, 5);
      assert.deepStrictEqual(out.labels, [
        "Fiji 24",
        "Egypt 22",
        "Peru 20",
        "Ghana 8",
        "Chile 6",
      ]);
      const color = await page.evaluate(() => window.__markColor);
      assert.deepStrictEqual([...new Set(out.colors)], [color], "the slice's");
      assert.strictEqual(out.note, "+ 1 more");
      assert.ok(!out.text.includes("Mexico"), "no list of its members");
    });
    // With the default off, the bucket lists its members.
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "Pie",
        renderer,
        rows: rows.filter(d => d.year === 2023),
        config: {
          groupBy: "country",
          value: "value",
          threshold: 0.05,
          tooltipConfig: {chart: false},
        },
      });
      const out = await hover(page, "_isAggregation", true);
      assert.strictEqual(out.shown, false);
      assert.ok(out.text.includes("Mexico"), out.text);
    });
  });

  it(`a bar of a non-shared grouped BarChart draws every series at its tick, the hovered one emphasized (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "BarChart",
        renderer,
        rows: sales,
        config: {
          groupBy: "product",
          x: "quarter",
          y: "sales",
          discrete: "x",
          tooltipShared: false,
        },
      });
      const out = await hover(page, "product", "Software");
      assert.ok(out.shown);
      assert.strictEqual(out.type, "BarChart");
      assert.deepStrictEqual(
        out.rows.map(d => d.value),
        [90, 65, 40],
        "Q1's three series, largest first",
      );
      assert.strictEqual(new Set(out.colors).size, 3);
      assert.strictEqual(out.note, null);
      assert.deepStrictEqual(
        out.rows.map(d => Boolean(d.current)),
        [false, true, false],
        "Software, hovered",
      );
      assert.strictEqual(out.opacity[1], 1);
      assert.ok(out.opacity[0] < 1 && out.opacity[2] < 1, "the rest lighter");
    });
  });

  it(`a legend entry beside a one-period timeline draws its rows' history (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "Treemap",
        renderer,
        rows: rows.map(d => ({
          ...d,
          region: countries.includes(d.country) ? "Big" : "Small",
        })),
        config: {groupBy: ["region", "country"], sum: "value", time: "year"},
      });
      const out = await hover(page, "legend", "Small");
      assert.ok(out.shown, "the entry's tooltip holds a chart");
      assert.strictEqual(out.type, "LinePlot");
      assert.strictEqual(out.canvas, renderer === "canvas");
      const small = [2020, 2021, 2022, 2023].map(year =>
        rows
          .filter(d => d.year === year && !countries.includes(d.country))
          .reduce((t, d) => t + d.value, 0),
      );
      assert.deepStrictEqual(
        out.rows.filter(d => d.id === "history").map(d => d.value),
        small,
        "its countries summed in each year",
      );
    });
  });

  it(`a Hexbin bin beside a one-period timeline draws its cell's binValue in every period (${renderer})`, async () => {
    // Points drifting right year by year, on square cells; 2021's sit
    // higher, so the fullest cell holds none of them.
    let seed = 3;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const points = [2020, 2021, 2022, 2023].flatMap((year, t) =>
      Array.from({length: 120}, () => ({
        year,
        x: 20 + t + random() * 10,
        y: (year === 2021 ? 40 : 20) + random() * 10,
        w: Math.round(random() * 100) / 10,
      })),
    );
    const mean = list =>
      list.length ? list.reduce((t, d) => t + d.w, 0) / list.length : null;
    for (const [binValue, measure] of [
      ["count", list => list.length],
      [{value: "w", agg: "mean"}, mean],
    ])
      await withPage('<div id="viz"></div>', async page => {
        await page.evaluate(setUp, {
          type: "Hexbin",
          renderer,
          rows: points,
          config: {
            x: "x",
            y: "y",
            time: "year",
            binShape: "square",
            binSize: 80,
            binValue,
          },
        });
        // The fullest bin.
        const bin = await page.evaluate(() => {
          const viz = window.__viz;
          const walk = n => [n, ...(n.children || []).flatMap(walk)];
          let best;
          for (const n of viz._chartScene.flatMap(walk)) {
            let d = n.datum;
            while (d && d.__d3plus__ && d.data) d = d.data;
            const meta = d && d.__d3plusHexbin;
            if (
              meta &&
              meta.kind === "bin" &&
              (!best || meta.count > best.count)
            )
              best = {id: d.id, ...meta, rows: undefined, path: undefined};
          }
          return best;
        });
        const out = await hover(page, "id", bin.id);
        assert.ok(
          out.shown,
          `the bin's tooltip holds a chart (${JSON.stringify(binValue)}): ${out.text}`,
        );
        assert.strictEqual(out.type, "LinePlot");
        assert.strictEqual(out.canvas, renderer === "canvas");
        const inCell = d =>
          d.x >= bin.x0 && d.x < bin.x1 && d.y >= bin.y0 && d.y < bin.y1;
        const expected = [2020, 2021, 2022, 2023].map(year =>
          measure(points.filter(d => d.year === year && inCell(d))),
        );
        const line = out.rows.filter(d => d.id === "history");
        const close = (a, b) =>
          a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-9);
        assert.ok(
          line.every((d, k) => close(d.value, expected[k])),
          `the cell's ${measure === mean ? "mean" : "count"} in each year: ${JSON.stringify(line.map(d => d.value))} vs ${JSON.stringify(expected)}`,
        );
        assert.ok(close(line[3].value, bin.value), "the shown year's value");
        assert.deepStrictEqual(
          line.map(d => d.current),
          [false, false, false, true],
        );
        if (measure === mean) {
          assert.strictEqual(line[1].value, null, "a mean of none is a gap");
          const config = await page.evaluate(
            () =>
              window.__viz._tooltipClass._chartSlot.chart.schema.connectGaps,
          );
          assert.strictEqual(config, false);
        } else assert.strictEqual(line[1].value, 0, "a count of none is 0");
      });
  });

  it(`a LinePlot over time, and chart: false, draw none (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "LinePlot",
        renderer,
        rows,
        config: {
          groupBy: "country",
          x: "year",
          y: "value",
          time: "year",
          lineMarkers: true,
          tooltipShared: false,
        },
      });
      // Onto Japan's 2021 marker.
      const point = await page.evaluate(() => {
        const viz = window.__viz;
        const surface = document.querySelector("#viz svg, #viz canvas");
        const box = surface.getBoundingClientRect();
        let found;
        const walk = (n, x, y) => {
          const t = n.transform || {};
          const nx = x + (t.x || 0),
            ny = y + (t.y || 0);
          let d = n.datum;
          while (d && d.__d3plus__ && d.data) d = d.data;
          if (
            !found &&
            n.type === "circle" &&
            d &&
            d.country === "Japan" &&
            d.year === 2021
          )
            found = [nx + n.cx, ny + n.cy];
          for (const c of n.children || []) walk(c, nx, ny);
        };
        const c = viz._chartTransform || {x: 0, y: 0};
        for (const n of viz._chartScene) walk(n, c.x || 0, c.y || 0);
        return [box.left + found[0], box.top + found[1]];
      });
      await page.mouse.move(point[0], point[1]);
      await page.waitForTimeout(200);
      const line = await page.evaluate(() => ({
        tooltip: Boolean(document.querySelector(".d3plus-tooltip")),
        chart: window.__tooltipChart(),
      }));
      assert.ok(line.tooltip, "a tooltip shows");
      assert.strictEqual(line.chart.shown, false, "with no chart");
    });
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        type: "Treemap",
        renderer,
        rows,
        config: {
          groupBy: "country",
          sum: "value",
          time: "year",
          tooltipConfig: {chart: false},
        },
      });
      const out = await hover(page, "country", "Japan");
      assert.strictEqual(out.shown, false);
      const tip = await page.evaluate(
        () => document.querySelector(".d3plus-tooltip")?.innerText || "",
      );
      assert.ok(tip.includes("Japan"), "the tooltip still shows");
    });
  });
}

it("a chart of the user's own replaces the default", async () => {
  await withPage('<div id="viz"></div>', async page => {
    await page.evaluate(setUp, {
      type: "Treemap",
      renderer: "svg",
      rows,
      config: {
        groupBy: "country",
        sum: "value",
        time: "year",
        tooltipConfig: {
          chart: {type: "BarChart", config: {x: "year", y: "value"}},
        },
      },
    });
    const out = await hover(page, "country", "Japan");
    assert.ok(out.shown);
    assert.strictEqual(out.type, "BarChart");
    assert.strictEqual(out.height, 120, "its own default size");
    assert.strictEqual(out.rows.length, 1, "the shown year's row");
  });
});
