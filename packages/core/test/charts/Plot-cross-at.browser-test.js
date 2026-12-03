import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Axes that cross the plot at a value (`xConfig.crossAt`,
    `yConfig.crossAt`), on both renderers: the x axis's line, ticks, and
    labels move to where y reads the value, the y axis's to where x reads
    it (a date on a time axis), a value outside the domain pins the axis to
    the far edge, titles stay at the chart's edge, and the plot takes back
    the room the moved labels no longer need.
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
        xTitle: shift("plot-x-axis-title"),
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

  it(`a crossing x axis keeps its title at the edge (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      xConfig: {crossAt: 0, title: "Step"},
    });
    assert.ok(out.xTitle, "the title moved back");
    assert.ok(out.xTitle.y < 0, `${out.xTitle.y}`);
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
