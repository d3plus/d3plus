import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";

/**
    Moving the real pointer straight from one mark onto another whose hover
    highlight takes the first one in (a linked node in a Network, Rings,
    Sankey or ArcDiagram, a Sunburst slice's child): the leave of the first
    mark, which settles a moment later, keeps the second mark's highlight in
    place.
*/

const box = "<div id='viz' style='width:800px;height:500px'></div>";

const network = {
  chart: "Network",
  config: {
    nodes: [
      {id: "A", x: 0, y: 0},
      {id: "B", x: 1, y: 0},
      {id: "C", x: 2, y: 0},
      {id: "D", x: 3, y: 0},
    ],
    links: [
      {source: "A", target: "B"},
      {source: "B", target: "C"},
      {source: "C", target: "D"},
    ],
  },
  key: id => `network-Circle-${id}`,
  marks: ["A", "B", "C", "D"],
  from: "A",
  to: "B",
  lit: ["A", "B", "C"],
};

// Hovering a slice lights its ancestors and descendants.
const sunburst = {
  chart: "Sunburst",
  config: {
    data: [
      {parent: "P", id: "A", value: 30},
      {parent: "P", id: "B", value: 20},
      {parent: "Q", id: "C", value: 50},
    ],
    groupBy: ["parent", "id"],
    sum: "value",
  },
  key: path => `sunburst-${JSON.stringify(path.split("/"))}`,
  marks: ["P", "P/A", "P/B", "Q", "Q/C"],
  from: "P",
  to: "P/A",
  lit: ["P", "P/A"],
};

// Rings, Sankey and ArcDiagram light a node, its linked nodes and their links.
const rings = {
  chart: "Rings",
  config: {
    center: "c",
    links: [
      {source: "c", target: "a"},
      {source: "c", target: "b"},
      {source: "a", target: "a1"},
      {source: "b", target: "b1"},
    ],
  },
  key: id => `rings-Circle-${id}`,
  marks: ["a", "a1", "b", "b1", "c"],
  from: "a",
  to: "a1",
  lit: ["a", "a1"],
};

const sankey = {
  chart: "Sankey",
  config: {
    nodes: [{id: "A"}, {id: "B"}, {id: "C"}, {id: "D"}, {id: "E"}],
    links: [
      {source: "A", target: "B", value: 5},
      {source: "B", target: "C", value: 5},
      {source: "D", target: "E", value: 3},
    ],
  },
  key: id => `sankey-Rect-${id}`,
  marks: ["A", "B", "C", "D", "E"],
  from: "A",
  to: "B",
  lit: ["A", "B", "C"],
};

const arcDiagram = {
  chart: "ArcDiagram",
  config: {
    nodes: [{id: "A"}, {id: "B"}, {id: "C"}, {id: "D"}],
    links: [
      {source: "A", target: "B"},
      {source: "B", target: "C"},
      {source: "C", target: "D"},
    ],
  },
  key: id => `arc-node-${id}`,
  marks: ["A", "B", "C", "D"],
  from: "A",
  to: "B",
  lit: ["A", "B", "C"],
};

/**
    Runs in the page: draws the chart and stores it on `window.__viz`. The
    config arrives as JSON, so its arrays belong to the page.
*/
const draw = ([chart, renderer, config]) =>
  new Promise(resolve => {
    window.__viz = new window.d3plus[chart]()
      .select("#viz")
      .renderer(renderer)
      .duration(0)
      .config(JSON.parse(config))
      .render(() => resolve(true));
  });

/**
    Runs in the page: each listed mark's scene node, by key, with a screen
    point inside it (a circle's or rect's center, or a point well inside a
    path) and
    its painted opacity.
*/
const readMarks = keys => {
  const host =
    document.querySelector("#viz svg") || document.querySelector("#viz canvas");
  const rect = host.getBoundingClientRect();
  const ctx = document.createElement("canvas").getContext("2d");
  const inside = (p, x, y) =>
    [
      [0, 0],
      [5, 0],
      [-5, 0],
      [0, 5],
      [0, -5],
    ].every(([dx, dy]) => ctx.isPointInPath(p, x + dx, y + dy));
  const out = {};
  const walk = (n, x, y) => {
    const t = n.transform || {};
    const nx = x + (t.x || 0),
      ny = y + (t.y || 0);
    if (keys.includes(String(n.key))) {
      let point = null;
      if (n.type === "circle") point = [nx + n.cx, ny + n.cy];
      else if (n.type === "rect")
        point = [nx + n.x + n.width / 2, ny + n.y + n.height / 2];
      else if (n.type === "path") {
        const p = new Path2D(n.d);
        for (let r = 10; r < 400 && !point; r += 4)
          for (let a = 0; a < 2 * Math.PI && !point; a += Math.PI / 32)
            if (inside(p, r * Math.cos(a), r * Math.sin(a)))
              point = [nx + r * Math.cos(a), ny + r * Math.sin(a)];
      }
      out[n.key] = {
        point: point && [rect.left + point[0], rect.top + point[1]],
        opacity: n.paint?.opacity ?? 1,
      };
    }
    (n.children || []).forEach(c => walk(c, nx, ny));
  };
  walk(window.__viz._paintedScene.root, 0, 0);
  return out;
};

for (const {chart, config, key, marks, from, to, lit} of [
  network,
  sunburst,
  rings,
  sankey,
  arcDiagram,
]) {
  for (const renderer of ["svg", "canvas"]) {
    it(`${chart} ${renderer}: moving straight onto a highlighted neighbor keeps its highlight`, async () => {
      await withPage(box, async page => {
        await page.evaluate(draw, [chart, renderer, JSON.stringify(config)]);
        const keys = marks.map(key);
        const read = () => page.evaluate(readMarks, keys);
        /** The marks drawn at full opacity. */
        const bright = state =>
          marks.filter(m => state[key(m)].opacity === 1).sort();
        const start = await read();
        assert.ok(start[key(from)]?.point && start[key(to)]?.point);
        await page.mouse.move(5, 5);
        await page.mouse.move(...start[key(from)].point, {steps: 3});
        await page.waitForTimeout(100);
        const first = bright(await read());
        assert.ok(first.includes(from), `${from} lit: ${first}`);
        assert.ok(first.length < marks.length, "the rest dim");
        // One pointer event: leaves the first mark and enters the second.
        await page.mouse.move(...start[key(to)].point);
        await page.waitForTimeout(150);
        assert.deepStrictEqual(bright(await read()), [...lit].sort());
        // Leaving the second mark for empty space clears it.
        await page.mouse.move(5, 5);
        await page.waitForTimeout(150);
        assert.deepStrictEqual(bright(await read()), [...marks].sort());
      });
    });
  }
}
