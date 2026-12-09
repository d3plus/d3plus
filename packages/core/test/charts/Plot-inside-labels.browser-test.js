import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Inline y labels (`yConfig: {tickLabelPosition: "inside"}`) and tick
    units (`tickUnit: {prefix, suffix, position}`) in a Plot, on both
    renderers: the labels draw inside the plot, above their grid lines and
    haloed, the y axis claims no left margin and keeps its automatic title,
    and the unit can be written on the top label alone, on y and y2.
*/

const draw = ({renderer, yConfig, y2Config, legend = false}) =>
  new Promise(resolve => {
    const data = [];
    for (let i = 0; i < 12; i++) {
      const date = new Date(2024, i, 1);
      data.push({id: "a", date, value: 10 + i * 8});
      data.push({id: "b", date, value: 30 + (i % 4) * 5});
      if (y2Config) data.push({id: "c", date, rain: 200 - i * 10});
    }
    const viz = new window.d3plus.LinePlot()
      .data(data)
      .groupBy("id")
      .x("date")
      .y("value")
      .renderer(renderer)
      .duration(0)
      .legend(legend)
      .yConfig(yConfig || {})
      .select("#viz");
    if (y2Config) viz.y2("rain").y2Config(y2Config);
    viz.render(() => {
      const nodes = [];
      const walk = n => {
        nodes.push(n);
        (n.children || []).forEach(walk);
      };
      walk(viz.toScene().root);
      const texts = key => {
        const group = nodes.find(n => n.key === key);
        const out = [];
        const collect = n => {
          if (n.type === "text") out.push(n);
          (n.children || []).forEach(collect);
        };
        if (group) collect(group);
        return out;
      };
      const axis = viz._yAxis;
      const seen = new Set();
      const labels = axis._tickShape._data
        .filter(d => d.text && !seen.has(+d.id) && seen.add(+d.id))
        .map(d => ({
          id: +d.id,
          text: d.text,
          tick: axis._getPosition(d.id),
          box: d.labelBounds,
        }));
      const y2 = viz._y2Axis;
      const y2Seen = new Set();
      const y2Labels = y2Config
        ? y2._tickShape._data
            .filter(d => d.text && !y2Seen.has(+d.id) && y2Seen.add(+d.id))
            .map(d => ({id: +d.id, text: d.text, box: d.labelBounds}))
        : [];
      resolve({
        plot: viz._plotArea,
        title: viz._yConfig.title,
        labels,
        y2Labels,
        halos: texts("plot-y-axis").filter(n => n.halo).length,
        yTexts: texts("plot-y-axis").map(n =>
          n.lines.map(l => l.text).join(" "),
        ),
        obstacles: viz._insetRegion().obstacles.length,
        canvas: !!document.querySelector("#viz canvas"),
      });
    });
  });

const page = '<div id="viz" style="width:700px;height:400px"></div>';
const inside = {tickLabelPosition: "inside"};

for (const renderer of ["svg", "canvas"]) {
  it(`inline y labels draw inside the plot and claim no margin (${renderer})`, async () => {
    const before = await render(page, draw, {renderer});
    const out = await render(page, draw, {renderer, yConfig: inside});
    assert.strictEqual(out.canvas, renderer === "canvas");
    assert.strictEqual(before.title, "value");
    assert.strictEqual(out.title, "value", "the automatic title stays");
    assert.ok(
      out.plot.x < before.plot.x - 20,
      `plot x ${out.plot.x} vs ${before.plot.x}`,
    );
    assert.ok(out.labels.length >= 3, `${out.labels.length} labels`);
    for (const label of out.labels) {
      // Past the axis line, its bottom above the grid line.
      assert.ok(label.box.x > 0, `${label.id} x ${label.box.x}`);
      assert.ok(label.box.y + label.box.height <= 0, `${label.id} y`);
    }
    assert.ok(out.halos >= out.labels.length, `${out.halos} halos`);
    assert.strictEqual(before.halos, 0);
    // An inset legend keeps clear of the inline labels.
    assert.ok(
      out.obstacles >= before.obstacles + out.labels.length,
      `${out.obstacles} vs ${before.obstacles}`,
    );
  });

  it(`a title set on an inline y axis still draws (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      yConfig: {...inside, title: "Value"},
    });
    assert.strictEqual(out.title, "Value");
  });

  it(`tickUnit writes the unit on the top label only by default (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      yConfig: {tickUnit: {prefix: "$", suffix: "k"}},
    });
    const top = out.labels.reduce((a, b) => (a.tick < b.tick ? a : b));
    assert.ok(/^\$.+k$/.test(top.text), top.text);
    for (const label of out.labels)
      if (label.id !== top.id) assert.ok(!/[$k]/.test(label.text), label.text);
    const units = out.yTexts.filter(t => /k$/.test(t));
    assert.strictEqual(units.length, 1, out.yTexts.join(", "));
  });

  it(`tickUnit position all writes the unit on every label (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      yConfig: {tickUnit: {prefix: "$", position: "all"}},
    });
    assert.ok(out.labels.length >= 2, `${out.labels.length} labels`);
    for (const label of out.labels)
      assert.ok(/^\$/.test(label.text), label.text);
  });

  it(`inline labels and the top unit work on y2 (${renderer})`, async () => {
    const out = await render(page, draw, {
      renderer,
      yConfig: {...inside, tickUnit: {suffix: "%"}},
      y2Config: {...inside, tickUnit: {suffix: " mm"}},
    });
    assert.ok(out.y2Labels.length >= 2, `${out.y2Labels.length} y2 labels`);
    // A right axis's inline labels end before its axis line.
    for (const label of out.y2Labels)
      assert.ok(label.box.x + label.box.width < 0, `${label.id}`);
    assert.strictEqual(
      out.y2Labels.filter(d => / mm$/.test(d.text)).length,
      1,
      out.y2Labels.map(d => d.text).join(", "),
    );
    assert.strictEqual(
      out.labels.filter(d => /%$/.test(d.text)).length,
      1,
      out.labels.map(d => d.text).join(", "),
    );
  });
}
