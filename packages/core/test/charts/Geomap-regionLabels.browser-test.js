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

const TOPO = `const square = (x, y, w, h) => [[x, y], [x, y + h], [x + w, y + h], [x + w, y], [x, y]];
  const topo = {
    type: "Topology",
    objects: {geo: {type: "GeometryCollection", geometries: [
      {type: "Polygon", id: "west", arcs: [[0]], properties: {name: "West Feature"}},
      {type: "Polygon", id: "east", arcs: [[1]], properties: {name: "East Feature"}},
      {type: "Polygon", id: "south", arcs: [[2]], properties: {NAME: "Southland"}},
    ]}},
    arcs: [square(-60, 0, 25, 25), square(-25, 0, 25, 25), square(-60, -40, 60, 25)],
  };
  const labels = chart => entries(chart).filter(e => String(e.n.key).includes("geomap-region-label-") && e.n.type === "text");
  const region = (chart, id) => entries(chart).find(e => e.n.type === "path" && e.n.key === "geomap-path-" + id);
  const opacity = e => (e.n.paint && typeof e.n.paint.opacity === "number" ? e.n.paint.opacity : 1);`;

for (const renderer of ["svg", "canvas"])
  it(`[${renderer}] Geomap: a feature without data takes its name property, and labels fade with their region`, async () => {
    const r = await page(
      `${TOPO}
      const chart = new d3plus.Geomap()
        .renderer(arg)
        .topojson(topo).tiles(false).legend(false)
        .data([{id: "west", name: "Westland"}, {id: "east", name: "Eastland"}])
        .groupBy("id").label(d => d.name)
        .regionLabels(true);
      await done(chart);
      await settle();
      const names = labels(chart).map(e => e.n.lines.map(l => l.text).join(" ")).sort();
      chart.active(d => d.id === "west").render();
      await settle();
      const by = text => labels(chart).find(e => e.n.lines.map(l => l.text).join(" ") === text);
      const active = {
        westLabel: opacity(by("Westland")),
        eastLabel: opacity(by("Eastland")),
        eastRegion: opacity(region(chart, "east")),
        south: opacity(by("Southland")),
      };
      chart.active(false).render();
      await settle();
      const cleared = labels(chart).map(opacity);
      return {names, active, cleared};`,
      renderer,
    );
    assert.deepStrictEqual(
      r.names,
      ["Eastland", "Southland", "Westland"],
      "the data's label, else the feature's name",
    );
    assert.strictEqual(r.active.westLabel, 1, "the active region's name stays");
    assert.ok(r.active.eastLabel < 1, "another region's name fades");
    assert.strictEqual(
      r.active.eastLabel,
      r.active.eastRegion,
      "as much as its region",
    );
    assert.ok(r.active.south < 1, "a feature without data fades too");
    assert.ok(
      r.cleared.every(o => o === 1),
      "and comes back when nothing is active",
    );
  });

it("Geomap: region labels keep clear of an inset colorScale", async () => {
  const r = await page(
    `${TOPO}
    const chart = new d3plus.Geomap()
      .topojson(topo).tiles(false)
      .data([{id: "west", name: "Westland", v: 1}, {id: "east", name: "Eastland", v: 5}, {id: "south", name: "Southland", v: 9}])
      .groupBy("id").label(d => d.name).colorScale("v")
      .regionLabels(true);
    await done(chart);
    await settle();
    const inset = chart._insetPlacement;
    const host = document.querySelector("#viz svg").getBoundingClientRect();
    const boxes = [...document.querySelectorAll('#viz [data-key*="geomap-region-label-"]')]
      .map(n => n.getBoundingClientRect())
      .map(b => ({x: b.x - host.x, y: b.y - host.y, width: b.width, height: b.height}));
    return {inset: inset && {x: inset.x, y: inset.y, width: inset.width, height: inset.height}, boxes};`,
  );
  assert.ok(r.inset, "the colorScale is drawn inside the map");
  assert.ok(r.boxes.length > 0, "some names are drawn");
  const {inset} = r;
  for (const b of r.boxes)
    assert.ok(
      b.x >= inset.x + inset.width ||
        inset.x >= b.x + b.width ||
        b.y >= inset.y + inset.height ||
        inset.y >= b.y + b.height,
      `a name clear of the inset: ${JSON.stringify(b)} vs ${JSON.stringify(inset)}`,
    );
});

it("Geomap: regionLabelConfig.label names shapes without data from their feature", async () => {
  const r = await page(
    `${TOPO}
    const chart = new d3plus.Geomap()
      .topojson(topo).tiles(false).legend(false)
      .data([{id: "west", name: "Westland"}])
      .groupBy("id")
      .regionLabels(true)
      .regionLabelConfig({label: d => (d.properties ? (d.properties.name || d.properties.NAME) + " (no data)" : d.name)});
    await done(chart);
    await settle();
    return labels(chart).map(e => e.n.lines.map(l => l.text).join(" ")).sort();`,
  );
  assert.deepStrictEqual(r, [
    "East Feature (no data)",
    "Southland (no data)",
    "Westland",
  ]);
});
