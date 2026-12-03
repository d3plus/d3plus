import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";
import {openPage} from "~test/browser/page.js";

/**
    Axes that cross the plot at a value (`xConfig.crossAt`,
    `yConfig.crossAt`), on both renderers: the x axis's line, ticks, and
    labels move to where y reads the value, the y axis's to where x reads
    it (a date on a time axis), a value outside the domain pins the axis to
    the far edge, titles move with their axes, hover badges sit on the
    crossed lines, and the plot takes back the room the moved labels and
    titles no longer need.
*/

const draw = ({renderer, xConfig = {}, yConfig = {}, time}) =>
  new Promise(resolve => {
    const data = [];
    for (let i = 0; i < 24; i++)
      data.push({
        id: "a",
        x: time ? new Date(2024, 0, 1 + i) : i + 1,
        y: Math.round(40 * Math.sin(i / 3.5) + 10 - i),
      });
    const viz = new window.d3plus.LinePlot()
      .data(data)
      .groupBy("id")
      .x("x")
      .y("y")
      .renderer(renderer)
      .duration(0)
      .legend(false)
      .xConfig(xConfig)
      .yConfig(yConfig)
      .select("#viz");
    viz.render(() => {
      const nodes = [];
      const walk = n => {
        nodes.push(n);
        (n.children || []).forEach(walk);
      };
      walk(viz.toScene().root);
      const group = key => nodes.find(n => n.key === key);
      const shift = key => group(key)?.transform ?? null;
      // The groups holding the x title's text.
      const titlePath = [];
      const find = (n, path) => {
        if (n.type === "text" && n.lines?.some(l => l.text === "Step"))
          titlePath.push(...path);
        (n.children || []).forEach(c => find(c, [...path, String(n.key)]));
      };
      find(viz.toScene().root, []);
      const xAxis = group("plot-x-axis");
      const yAxis = group("plot-y-axis");
      resolve({
        plot: viz._plotArea,
        zero: viz._yFunc(0),
        date: time ? viz._xFunc(new Date(2024, 0, 10)) : null,
        xTransform: xAxis.transform,
        yTransform: yAxis.transform,
        xCross: shift("plot-x-axis-cross"),
        yCross: shift("plot-y-axis-cross"),
        titlePath,
        xAxisLine: viz._xAxis._outerBounds.y + viz._xAxis._margin.top,
        yAxisLine:
          viz._yAxis._outerBounds.x +
          viz._yAxis._outerBounds.width -
          viz._yAxis._margin.right,
        yRange: viz._yAxis._getRange(),
        ticks: viz._xAxis._tickShape._data.length,
        canvas: !!document.querySelector("#viz canvas"),
      });
    });
  });

const page = '<div id="viz" style="width:700px;height:400px"></div>';
const near = (a, b, label) =>
  assert.ok(Math.abs(a - b) < 1, `${label}: ${a} vs ${b}`);

for (const renderer of ["svg", "canvas"]) {
  it(`the x axis crosses at y = 0 (${renderer})`, async () => {
    const before = await render(page, draw, {renderer});
    const out = await render(page, draw, {renderer, xConfig: {crossAt: 0}});
    assert.strictEqual(out.canvas, renderer === "canvas");
    assert.ok(out.xCross, "the axis moved");
    near(out.xTransform.y + out.xAxisLine + out.xCross.y, out.zero, "line");
    // Its labels fit above the plot's bottom: the plot takes their room.
    assert.ok(
      out.plot.height > before.plot.height + 10,
      `${out.plot.height} vs ${before.plot.height}`,
    );
    // It draws its ticks across its line.
    assert.ok(out.ticks > before.ticks, `${out.ticks} vs ${before.ticks}`);
    assert.strictEqual(before.xCross, null);
  });

  it(`a crossing x axis moves its title with it (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      xConfig: {crossAt: 0, title: "Step"},
    });
    assert.ok(
      out.titlePath.includes("plot-x-axis-cross"),
      out.titlePath.join(" > "),
    );
  });

  it(`a value past the domain pins the axis to the far edge (${renderer})`, async () => {
    const out = await render(page, draw, {renderer, xConfig: {crossAt: 500}});
    const top = Math.min(...out.yRange);
    near(out.xTransform.y + out.xAxisLine + out.xCross.y, top, "top");
    const low = await render(page, draw, {renderer, xConfig: {crossAt: -500}});
    assert.strictEqual(low.xCross, null);
  });

  it(`the y axis crosses at a date (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      time: true,
      yConfig: {crossAt: new Date(2024, 0, 10)},
    });
    assert.ok(out.yCross, "the axis moved");
    near(out.yTransform.x + out.yAxisLine + out.yCross.x, out.date, "line");
  });
}

const points = [
  {id: "a", gdp: 1000, life: 60},
  {id: "b", gdp: 2500, life: 72},
  {id: "c", gdp: 4000, life: 66},
];

for (const renderer of ["svg", "canvas"]) {
  it(`hover badges sit on the crossed axis lines (${renderer})`, async () => {
    const {page, close} = await openPage(
      '<div id="viz" style="width:600px;height:400px"></div>',
    );
    try {
      await page.evaluate(
        ([points, renderer]) =>
          new Promise(resolve => {
            window.__viz = new window.d3plus.Plot()
              .data(points)
              .groupBy("id")
              .x("gdp")
              .y("life")
              .xConfig({crossAt: 65})
              .yConfig({crossAt: 2000})
              .legend(false)
              .renderer(renderer)
              .duration(0)
              .select("#viz")
              .render(resolve);
          }),
        [points, renderer],
      );
      const point = await page.evaluate(() => {
        const viz = window.__viz;
        let found;
        const walk = nodes =>
          nodes.forEach(n => {
            if (!found && n.key === "b" && n.type === "circle") found = n;
            if (n.children) walk(n.children);
          });
        walk(viz._chartScene);
        const t = found.transform || {};
        const surface = document
          .querySelector("#viz svg, #viz canvas")
          .getBoundingClientRect();
        const c = viz._chartTransform;
        return [
          surface.left + c.x + (t.x || 0) + found.cx,
          surface.top + c.y + (t.y || 0) + found.cy,
        ];
      });
      await page.mouse.move(5, 5);
      await page.mouse.move(point[0], point[1], {steps: 3});
      await page.waitForTimeout(80);
      const out = await page.evaluate(() => {
        const viz = window.__viz;
        const badges = {};
        const walk = nodes =>
          nodes.forEach(n => {
            const m = `${n.key}`.match(/plot-axis-hover-badge-(\w+)$/);
            if (m) badges[m[1]] = n.children[0];
            if (n.children) walk(n.children);
          });
        walk([viz._paintedScene.root]);
        const box = b => b && {x: b.x, y: b.y, width: b.width};
        return {
          area: viz._plotArea,
          cross: viz._plotCross,
          x: box(badges.x),
          y: box(badges.y),
        };
      });
      const {area, cross} = out;
      assert.ok(cross && cross.x > 0 && cross.y < 0, JSON.stringify(cross));
      assert.ok(out.x && out.y, "both badges drawn");
      near(out.x.y, area.y + area.height + cross.y, "x badge on its line");
      near(out.y.x + out.y.width, area.x + cross.x, "y badge on its line");
    } finally {
      await close();
    }
  });
}
