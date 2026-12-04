import {describe, it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";

/**
    An axis drawn without tick labels keeps no room outside the plot, so its
    hover badge sits just inside the axis line, where nothing crops it.
*/

const data = [2019, 2020, 2021, 2022, 2023].map((year, i) => ({
  id: "a",
  year,
  value: 3 + i,
}));

/** Renders a LinePlot whose x axis hides its labels into #viz, kept as `window.__viz`. */
async function chart(renderer) {
  const opened = await openPage(
    '<div id="viz" style="width:400px;height:240px;font-family:sans-serif;"></div>',
  );
  await opened.page.evaluate(
    ([data, renderer]) =>
      new Promise(resolve => {
        const viz = new window.d3plus.LinePlot()
          .data(data)
          .groupBy("id")
          .x("year")
          .y("value")
          .xConfig({labels: [], ticks: []});
        window.__viz = viz;
        viz.renderer(renderer).duration(0).select("#viz").render(resolve);
      }),
    [data, renderer],
  );
  return opened;
}

/** The x badge's box and the plot's bottom edge, in chart content space. */
function badge(page) {
  return page.evaluate(() => {
    const viz = window.__viz;
    let box = null;
    const walk = nodes =>
      nodes.forEach(n => {
        if (`${n.key}`.endsWith("plot-axis-hover-badge-x-box")) box = n;
        if (n.children) walk(n.children);
      });
    walk([viz._paintedScene.root]);
    const area = viz._plotArea;
    return (
      box && {
        top: box.y,
        bottom: box.y + box.height,
        plot: area.y + area.height,
      }
    );
  });
}

describe.each(["svg", "canvas"])("axis hover without labels (%s)", renderer => {
  it("puts the x badge inside the plot", async () => {
    const {page, close} = await chart(renderer);
    try {
      const rect = await page.evaluate(() =>
        document.querySelector("#viz").getBoundingClientRect().toJSON(),
      );
      await page.mouse.move(rect.left + 5, rect.top + 5);
      await page.mouse.move(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
        {
          steps: 3,
        },
      );
      await page.waitForTimeout(80);
      const b = await badge(page);
      assert.ok(b, "an x badge");
      assert.strictEqual(b.bottom, b.plot, "it rests on the axis line");
      assert.ok(b.top < b.plot, "above the line");
    } finally {
      await close();
    }
  });
});
