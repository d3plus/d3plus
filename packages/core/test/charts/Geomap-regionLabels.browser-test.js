import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Geomap's `regionLabels` in Chromium, on both renderers: off by default;
    on, it names the regions their names fit, and names more once zoomed in.
*/

const box = "<div id='viz' style='width:640px;height:400px'></div>";

const PRELUDE = `
  const done = chart => new Promise(resolve => chart.select("#viz").duration(0).render(resolve));
  const settle = (ms = 500) => new Promise(r => setTimeout(r, ms));
  const entries = chart => {
    const out = [];
    const walk = (list, ox, oy, k) => list.forEach(n => {
      const t = n.transform || {};
      const s = t.scale ?? 1;
      const x = ox + (t.x || 0) * k, y = oy + (t.y || 0) * k;
      out.push({n, x, y, k: k * s});
      if (n.children) walk(n.children, x, y, k * s);
    });
    walk(chart._sceneRenderer._scene.root.children, 0, 0, 1);
    return out;
  };
`;

function page(body, arg) {
  return render(
    box,
    new Function("arg", `return (async () => { ${PRELUDE} ${body} })()`),
    arg,
  );
}

for (const renderer of ["svg", "canvas"])
  it(`[${renderer}] Geomap: regionLabels names the regions, refits on zoom, and stays off by default`, async () => {
    const r = await page(
      `const square = (x, y, w, h) => [[x, y], [x, y + h], [x + w, y + h], [x + w, y], [x, y]];
    const topo = {
      type: "Topology",
      objects: {geo: {type: "GeometryCollection", geometries: [
        {type: "Polygon", id: "west", arcs: [[0]]},
        {type: "Polygon", id: "small", arcs: [[1]]},
        {type: "Polygon", id: "east", arcs: [[2]]},
      ]}},
      arcs: [square(-60, -20, 25, 40), square(-31.5, -1, 3, 2), square(-25, -20, 25, 40)],
    };
    const draw = async labels => {
      document.querySelector("#viz").innerHTML = "";
      const chart = new d3plus.Geomap()
        .renderer(arg)
        .topojson(topo).tiles(false).legend(false)
        .data([{id: "west", name: "Westland"}, {id: "small", name: "Smallland"}, {id: "east", name: "Eastland"}])
        .groupBy("id").label(d => d.name)
        .regionLabels(labels);
      await done(chart);
      await settle();
      return chart;
    };
    const names = chart => entries(chart).filter(e => String(e.n.key).includes("geomap-region-label-") && e.n.type === "text").map(e => e.n.lines.map(l => l.text).join(" "));
    const off = names(await draw(false));
    const chart = await draw(true);
    const on = names(chart);
    for (let i = 0; i < 3; i++) { chart.zoomIn(); await settle(700); }
    return {off, on, zoomed: names(chart), scale: chart._zoomTransform && chart._zoomTransform.scale};`,
      renderer,
    );
    assert.deepStrictEqual(r.off, []);
    assert.deepStrictEqual(
      r.on.sort(),
      ["Eastland", "Westland"],
      "the small one hides",
    );
    assert.ok(r.scale > 1, "zoomed in");
    assert.ok(r.zoomed.includes("Smallland"), `refit on zoom: ${r.zoomed}`);
  });
