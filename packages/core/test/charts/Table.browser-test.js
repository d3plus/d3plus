import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";

/**
    Table and `tableViewColumns` in Chromium, on SVG and Canvas: a Table's
    header click sorts and a second click reverses, the pager pages, hovering
    a row shows its tooltip, chart cells draw a nested chart per row (and
    save into `toSVGString`), and destroy tears them down. The table view
    draws the same column types in its cells, and its chart cells.
*/

const countries = ["Brazil", "Chile", "France", "India", "Kenya"];
const rows = countries.flatMap((country, c) =>
  Array.from({length: 4}, (_, t) =>
    [0, 1].map(city => ({
      country,
      city,
      year: 2020 + t,
      value: 10 + ((c * 7) % 5) * 4 + t + city,
    })),
  ).flat(),
);

const columns = [
  {label: "Country", value: "country"},
  {label: "Value", value: "value", type: "bar"},
  {label: "Trend", value: "value", type: "sparkline"},
  {label: "Cities", value: "value", type: "distribution"},
  {label: "Chart", chart: {type: "BarChart", config: {x: "year", y: "value"}}},
];

/** Runs in the page: draws a Table, with helpers on `window`. */
const setUp = async ({config: given, renderer, rows, height}) => {
  const d3plus = window.d3plus;
  const config = JSON.parse(JSON.stringify(given));
  const viz = new d3plus.Table()
    .select("#viz")
    .data(JSON.parse(JSON.stringify(rows)))
    .renderer(renderer)
    .width(700)
    .height(height)
    .duration(0)
    .config(config);
  window.__viz = viz;
  await new Promise(r => viz.render(r));
  window.__names = () => viz.ctx.table.rows.map(r => r.cells[0].text);
  window.__rowPoint = k => {
    const surface = document.querySelector(
      renderer === "canvas" ? "#viz canvas" : "#viz svg",
    );
    const box = surface.getBoundingClientRect();
    const c = viz._chartTransform || {x: 0, y: 0};
    const row = viz.ctx.table.rows[k];
    return [
      box.left + c.x + 40,
      box.top + c.y + row.y + viz.ctx.table.rowHeight / 2,
    ];
  };
};

const settle = page => page.waitForTimeout(150);

/** Clicks the middle of the element `selector` matches, with the mouse. */
const click = async (page, selector) => {
  const point = await page.evaluate(sel => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }, selector);
  await page.mouse.click(point[0], point[1]);
};

for (const renderer of ["svg", "canvas"]) {
  it(`Table sorts on header clicks, pages, and shows a row's tooltip (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        renderer,
        rows,
        height: 300,
        config: {groupBy: "country", time: "year", timeline: false, columns},
      });
      const first = await page.evaluate(() => window.__names());
      assert.deepStrictEqual(first.slice(0, 2), ["Brazil", "Chile"]);
      const pages = await page.evaluate(() => window.__viz.ctx.table.pages);
      assert.ok(pages > 1, "the rows page");

      // The Value header sorts ascending, then descending.
      await click(page, '#viz .d3plus-table-sort[data-column="1"]');
      await settle(page);
      const asc = await page.evaluate(() =>
        window.__viz.ctx.table.rows.map(r => Number(r.cells[1].value)),
      );
      assert.deepStrictEqual(
        asc,
        [...asc].sort((a, b) => a - b),
      );
      await click(page, '#viz .d3plus-table-sort[data-column="1"]');
      await settle(page);
      const pressed = await page.evaluate(() => {
        const b = document.querySelector(
          '#viz .d3plus-table-sort[aria-pressed="true"]',
        );
        return b && b.getAttribute("aria-label");
      });
      assert.strictEqual(pressed, "Sort by Value");
      const desc = await page.evaluate(() =>
        window.__viz.ctx.table.rows.map(r => Number(r.cells[1].value)),
      );
      assert.deepStrictEqual(
        desc,
        [...desc].sort((a, b) => b - a),
      );

      // Next page, then back.
      const before = await page.evaluate(() => window.__names());
      await click(page, "#viz .tableview-page-next");
      await settle(page);
      const next = await page.evaluate(() => window.__names());
      assert.notDeepStrictEqual(next, before);
      assert.strictEqual(
        await page.evaluate(() => window.__viz.ctx.table.page),
        1,
      );
      await click(page, "#viz .tableview-page-prev");
      await settle(page);
      assert.deepStrictEqual(
        await page.evaluate(() => window.__names()),
        before,
      );

      // Hovering a row shows its tooltip.
      const point = await page.evaluate(() => window.__rowPoint(0));
      await page.mouse.move(point[0], point[1]);
      await settle(page);
      const tip = await page.evaluate(() => {
        const t = document.querySelector(".d3plus-tooltip");
        return t ? t.textContent : "";
      });
      assert.ok(tip.includes(before[0]), "the tooltip names the row");
      assert.ok(tip.includes("Value"), "and lists its value");
    });
  });

  it(`Table draws a chart per row, saves them, and tears them down (${renderer})`, async () => {
    await withPage('<div id="viz"></div>', async page => {
      await page.evaluate(setUp, {
        renderer,
        rows,
        height: 600,
        config: {groupBy: "country", time: "year", timeline: false, columns},
      });
      const out = await page.evaluate(() => {
        const viz = window.__viz;
        const nested = [...viz.ctx.tableCharts.slots.values()].map(
          s => s.chart,
        );
        return {
          cells: document.querySelectorAll("#viz .d3plus-nested-chart").length,
          drawn: nested.map(c => c._data.length),
          renderers: nested.map(c => c._renderer || "svg"),
          svg: viz.toSVGString(),
        };
      });
      assert.strictEqual(out.cells, 5);
      assert.deepStrictEqual(out.drawn, [8, 8, 8, 8, 8]);
      assert.ok(out.renderers.every(r => r === renderer));
      assert.ok(
        out.svg.includes("dashboard-chart-0"),
        "the charts save in their cells",
      );
      const left = await page.evaluate(() => {
        window.__viz.destroy();
        return document.querySelectorAll(".d3plus-nested-chart").length;
      });
      assert.strictEqual(left, 0);
    });
  });
}

it("tableViewColumns draws marks and charts in the table view's cells", async () => {
  await withPage('<div id="viz"></div>', async page => {
    const out = await page.evaluate(
      async ({rows, columns}) => {
        const d3plus = window.d3plus;
        const viz = new d3plus.BarChart()
          .select("#viz")
          .data(JSON.parse(JSON.stringify(rows)))
          .width(700)
          .height(500)
          .duration(0)
          .config(
            JSON.parse(
              JSON.stringify({
                groupBy: "country",
                x: "country",
                y: "value",
                time: "year",
                timeline: false,
                tableViewColumns: columns,
              }),
            ),
          );
        await new Promise(r => viz.render(r));
        document.querySelector("#viz .table-view-toggle").click();
        await new Promise(r => setTimeout(r, 100));
        const table = document.querySelector("#viz .d3plus-table-view-table");
        const read = () => ({
          headers: [...table.querySelectorAll("th")].map(th => th.textContent),
          svgs: [...table.querySelectorAll("td svg")].filter(
            svg => !svg.closest(".d3plus-table-view-chart"),
          ).length,
          charts: document.querySelectorAll(
            "#viz .d3plus-table-view-chart .d3plus-nested-chart",
          ).length,
          first: table.querySelector("tbody tr td").textContent,
        });
        const opened = read();
        document
          .querySelector('#viz .tableview-sort-header[data-column="column-2"]')
          .click();
        document
          .querySelector('#viz .tableview-sort-header[data-column="column-2"]')
          .click();
        await new Promise(r => setTimeout(r, 100));
        const sorted = document.querySelector(
          "#viz .d3plus-table-view-table tbody tr td",
        ).textContent;
        document.querySelector("#viz .table-view-toggle").click();
        await new Promise(r => setTimeout(r, 100));
        return {
          opened,
          sorted,
          closed: document.querySelectorAll("#viz .d3plus-nested-chart").length,
        };
      },
      {rows, columns},
    );
    assert.deepStrictEqual(out.opened.headers, [
      "Country",
      "Value",
      "Trend",
      "Cities",
      "Chart",
    ]);
    assert.strictEqual(
      out.opened.svgs,
      15,
      "a bar, sparkline, and distribution per row",
    );
    assert.strictEqual(out.opened.charts, 5);
    assert.strictEqual(out.opened.first, "Brazil");
    assert.strictEqual(
      out.sorted,
      "France",
      "sorted by the trend's last value, descending",
    );
    assert.strictEqual(
      out.closed,
      0,
      "closing the table view tears down its charts",
    );
  });
});
