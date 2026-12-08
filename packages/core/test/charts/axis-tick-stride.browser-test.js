import {describe, it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";

/**
    A time axis of daily data too narrow to tick every day (121 days across
    a few hundred pixels) draws its ticks an even stride apart, at least
    `MIN_TICK_GAP` (5px), keeping a tick under every label it shows.
*/

/** Renders a LinePlot of 121 daily rows, `width` wide, into #viz, kept as `window.__viz`. */
async function chart(renderer, width) {
  const opened = await openPage(
    `<div id="viz" style="width:${width}px;height:220px;font-family:sans-serif;"></div>`,
  );
  await opened.page.evaluate(
    renderer =>
      new Promise(resolve => {
        const data = Array.from({length: 121}, (_, i) => ({
          id: "a",
          date: new Date(2024, 1, 1 + i),
          value: i % 7,
        }));
        const viz = new window.d3plus.LinePlot()
          .data(data)
          .groupBy("id")
          .x("date")
          .y("value")
          .legend(false);
        window.__viz = viz;
        viz.renderer(renderer).duration(0).select("#viz").render(resolve);
      }),
    renderer,
  );
  return opened;
}

/** The x positions of the x axis's tick marks and of its shown labels. */
function xAxis(page) {
  return page.evaluate(() => {
    const ticks = new Set();
    const labels = [];
    const walk = (n, inAxis) => {
      const axis = inAxis || `${n.key}` === "plot-x-axis";
      if (axis && n.shapeType === "Line" && !`${n.key}`.endsWith("::hit"))
        ticks.add(Math.round(n.transform.x * 10) / 10);
      if (axis && n.type === "text") labels.push(n);
      if (n.children) n.children.forEach(c => walk(c, axis));
    };
    walk(window.__viz._paintedScene.root, false);
    return {
      ticks: [...ticks].sort((a, b) => a - b),
      labels: labels.length,
      available: window.__viz._xAxis._availableTicks.length,
    };
  });
}

describe.each(["svg", "canvas"])("crowded time ticks (%s)", renderer => {
  it("a narrow axis thins its daily ticks to an even stride", async () => {
    const {page, close} = await chart(renderer, 340);
    try {
      const {ticks, labels, available} = await xAxis(page);
      assert.strictEqual(available, 121, "every day is a tick to start");
      assert.ok(labels >= 2, "labels shown");
      assert.ok(
        ticks.length < available,
        `${ticks.length} ticks drawn, not 121`,
      );
      assert.ok(ticks.length >= labels, "a tick under each label");
      for (let i = 1; i < ticks.length; i++)
        assert.ok(ticks[i] - ticks[i - 1] >= 4.99, `gap before ${ticks[i]}`);
      const gaps = ticks.slice(1).map((t, i) => t - ticks[i]);
      assert.ok(
        Math.max(...gaps) - Math.min(...gaps) < 2,
        "evenly spaced, up to a day's rounding",
      );
    } finally {
      await close();
    }
  });

  it("a wide axis with room for every day keeps them all", async () => {
    const {page, close} = await chart(renderer, 1000);
    try {
      const {ticks} = await xAxis(page);
      assert.strictEqual(ticks.length, 121);
    } finally {
      await close();
    }
  });
});
