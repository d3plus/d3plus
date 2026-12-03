import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Parliament, Waffle} from "../../index.ts";
import {applyWaffleLayout} from "../../src/charts/Waffle/applyLayout.ts";
import {waffleEmit} from "../../src/charts/Waffle/emit.ts";
import {
  WAFFLE_HIT_SUFFIX,
  mergeSlotRects,
  mergeSlotSectors,
  slotRectsPath,
  slotSectorsPath,
  waffleArcSlot,
  waffleCategoryCells,
  waffleCategoryHitPath,
  waffleGridBounds,
  waffleGridSlot,
  waffleHitNodes,
} from "../../src/charts/Waffle/hitArea.ts";
import {arcPath} from "@d3plus/render";
import {focusTargets} from "../../src/charts/viz/focusTargets.ts";
import {forEachSceneRow} from "../../src/charts/viz/sceneRows.ts";
import {selectedRows} from "../../src/charts/drawSteps/selectState.ts";

useJsdom();

const near = (a, b, label, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} ≈ ${b}`);

/** A chart laid out by hand over `data` in a `width × height` chart area. */
function laidOut(Chart, data, config = {}, {width = 400, height = 220} = {}) {
  const viz = new Chart()
    .config({groupBy: "id", ...config})
    .width(width)
    .height(height);
  viz._filteredData = data;
  viz._margin = {top: 0, right: 0, bottom: 0, left: 0};
  viz._ids = d => [d.id];
  viz._drawLabel = d => d.id;
  return {viz, shapeData: applyWaffleLayout({viz}).shapeData};
}

const house = () => [
  {id: "left", value: 30},
  {id: "centre", value: 15},
  {id: "right", value: 55},
];

/** The area two rects share. */
const overlap = (a, b) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** A sector's area. */
const sectorArea = s =>
  (Math.abs(s.endAngle - s.startAngle) *
    (s.outerRadius ** 2 - s.innerRadius ** 2)) /
  2;

it("waffleGridBounds: the box from the first cell to the last", () => {
  assert.deepStrictEqual(
    waffleGridBounds({size: 10, padding: 2, x: 5, y: 7}, {rows: 3, columns: 4}),
    {x: 5, y: 7, width: 46, height: 34},
  );
  assert.deepStrictEqual(
    waffleGridBounds({size: 10, padding: 2, x: 0, y: 0}, {rows: 0, columns: 1}),
    {x: 0, y: 0, width: 10, height: 10},
    "at least one cell",
  );
});

it("waffleGridSlot: the cell grown by half the gap, clipped to the grid", () => {
  const bounds = {x: 0, y: 0, width: 46, height: 34};
  assert.deepStrictEqual(
    waffleGridSlot({x: 12, y: 12, size: 10}, 2, bounds),
    {x: 11, y: 11, width: 12, height: 12},
    "an inner cell takes the grid's pitch",
  );
  assert.deepStrictEqual(
    waffleGridSlot({x: 0, y: 24, size: 10}, 2, bounds),
    {x: 0, y: 23, width: 11, height: 11},
    "a corner cell stops at the grid's edges",
  );
  assert.deepStrictEqual(
    waffleGridSlot({x: 4, y: 4, size: 10}, -3, {
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    }),
    {x: 4, y: 4, width: 10, height: 10},
    "no gap, no growth",
  );
});

it("waffleArcSlot: a seat's band on its ring and its share of the ring", () => {
  const arc = {
    inner: 40,
    radius: 100,
    start: -Math.PI / 2,
    end: Math.PI / 2,
    perRing: [2, 4, 6],
  };
  const first = waffleArcSlot({row: 0, column: 0}, arc);
  near(first.innerRadius, 40, "the inner ring starts at the inner radius");
  near(first.outerRadius, 60, "and ends halfway to the next ring");
  near(first.startAngle, -Math.PI / 2, "the first seat reaches the start");
  near(first.endAngle, 0, "and meets the next seat halfway");
  const last = waffleArcSlot({row: 2, column: 5}, arc);
  near(last.outerRadius, 100, "the outer ring reaches the outer radius");
  near(last.endAngle, Math.PI / 2, "the last seat reaches the end");
  const mid = waffleArcSlot({row: 1, column: 1}, arc);
  near(mid.startAngle, -Math.PI / 4, "from halfway to the previous seat");
  near(mid.endAngle, 0, "to halfway to the next");
  const reversed = waffleArcSlot(
    {row: 0, column: 0},
    {...arc, start: Math.PI / 2, end: -Math.PI / 2},
  );
  near(reversed.startAngle, Math.PI / 2, "a counterclockwise sweep");
  near(reversed.endAngle, 0, "runs the other way");
});

it("mergeSlotRects: joins side-by-side rects on a row, nothing else", () => {
  const merged = mergeSlotRects([
    {x: 10, y: 0, width: 10, height: 10},
    {x: 0, y: 0, width: 10, height: 10},
    {x: 0, y: 10, width: 10, height: 10},
    {x: 30, y: 0, width: 10, height: 10},
    {x: 5, y: 20, width: 0, height: 10},
  ]);
  assert.deepStrictEqual(merged, [
    {x: 0, y: 0, width: 20, height: 10},
    {x: 30, y: 0, width: 10, height: 10},
    {x: 0, y: 10, width: 10, height: 10},
  ]);
});

it("mergeSlotSectors: joins sectors on a band whose angles meet", () => {
  const s = (r, a0, a1) => ({
    innerRadius: r,
    outerRadius: r + 10,
    startAngle: a0,
    endAngle: a1,
  });
  assert.deepStrictEqual(
    mergeSlotSectors([s(20, 1, 2), s(10, 0, 1), s(10, 1, 2), s(10, 3, 4)]),
    [s(10, 0, 2), s(10, 3, 4), s(20, 1, 2)],
  );
  assert.deepStrictEqual(
    mergeSlotSectors([s(10, 0, -1), s(10, 1, 0)]),
    [s(10, 1, -1)],
    "a counterclockwise sweep joins the other way",
  );
});

it("slotRectsPath and slotSectorsPath: one closed subpath per slot", () => {
  assert.strictEqual(
    slotRectsPath([
      {x: 0, y: 0, width: 10, height: 5},
      {x: 20, y: 0, width: 1, height: 1},
    ]),
    "M0,0H10V5H0ZM20,0H21V1H20Z",
  );
  const sectors = [
    {innerRadius: 10, outerRadius: 20, startAngle: 0, endAngle: 1},
    {innerRadius: 20, outerRadius: 30, startAngle: 0, endAngle: 1},
  ];
  assert.strictEqual(
    slotSectorsPath(sectors),
    arcPath(sectors[0]) + arcPath(sectors[1]),
  );
  assert.strictEqual(slotRectsPath([]), "");
});

it("waffleCategoryCells: each category's cells, in fill order", () => {
  const cells = [{i: 2}, {i: 2}, {i: 0}, {i: 1}, {i: 0}];
  assert.deepStrictEqual(
    waffleCategoryCells(cells).map(g => g.map(c => c.i)),
    [[2, 2], [0, 0], [1]],
  );
});

it("grid slots tile the grid: every cell inside its slot, no overlap, no gap", () => {
  const {viz, shapeData} = laidOut(
    Waffle,
    house(),
    {cellPadding: 6},
    {width: 220, height: 220},
  );
  const geometry = viz.ctx.waffleGeometry;
  const bounds = waffleGridBounds(geometry, viz.ctx.waffleGrid);
  const slots = shapeData.map(c => waffleGridSlot(c, geometry.padding, bounds));
  shapeData.forEach((c, k) => {
    const s = slots[k];
    assert.ok(s.x <= c.x && s.y <= c.y, `cell ${k} starts inside its slot`);
    assert.ok(
      s.x + s.width >= c.x + c.size - 1e-9 &&
        s.y + s.height >= c.y + c.size - 1e-9,
      `cell ${k} ends inside its slot`,
    );
  });
  let shared = 0;
  for (let a = 0; a < slots.length; a++)
    for (let b = a + 1; b < slots.length; b++)
      shared += overlap(slots[a], slots[b]);
  near(shared, 0, "no two slots overlap");
  const area = slots.reduce((sum, s) => sum + s.width * s.height, 0);
  near(area, bounds.width * bounds.height, "the slots cover the grid", 1e-6);
});

it("arc slots tile the arc: every seat inside its slot, no overlap, no gap", () => {
  const {viz, shapeData} = laidOut(Parliament, house());
  const arc = viz.ctx.waffleArc;
  assert.deepStrictEqual(
    arc.perRing.reduce((a, b) => a + b, 0),
    shapeData.length,
    "the arc keeps its seats per ring",
  );
  const slots = shapeData.map(c => waffleArcSlot(c, arc));
  shapeData.forEach((c, k) => {
    const s = slots[k];
    const x = c.x + c.size / 2 - arc.cx;
    const y = c.y + c.size / 2 - arc.cy;
    const r = Math.hypot(x, y);
    const angle = Math.atan2(x, -y);
    assert.ok(
      r > s.innerRadius && r < s.outerRadius,
      `seat ${k} sits in its band`,
    );
    assert.ok(
      angle > Math.min(s.startAngle, s.endAngle) &&
        angle < Math.max(s.startAngle, s.endAngle),
      `seat ${k} sits in its share of the ring`,
    );
  });
  // Within a ring, slots meet end to start; rings meet edge to edge.
  const byRing = new Map();
  shapeData.forEach((c, k) => {
    if (!byRing.has(c.row)) byRing.set(c.row, []);
    byRing.get(c.row).push(slots[k]);
  });
  for (const ring of byRing.values()) {
    const sorted = ring.sort((a, b) => a.startAngle - b.startAngle);
    for (let k = 1; k < sorted.length; k++)
      near(sorted[k].startAngle, sorted[k - 1].endAngle, "neighbors meet");
  }
  const area = slots.reduce((sum, s) => sum + sectorArea(s), 0);
  near(
    area,
    sectorArea({
      innerRadius: arc.inner,
      outerRadius: arc.radius,
      startAngle: arc.start,
      endAngle: arc.end,
    }),
    "the slots cover the arc",
    1e-6,
  );
});

it("waffleCategoryHitPath: a category's slots joined into one path", () => {
  const grid = laidOut(Waffle, house(), {}, {width: 220, height: 220});
  const frame = {
    geometry: grid.viz.ctx.waffleGeometry,
    grid: grid.viz.ctx.waffleGrid,
  };
  const right = grid.shapeData.filter(c => c.data.id === "right");
  const path = waffleCategoryHitPath(right, frame);
  assert.strictEqual(path.transform, undefined, "the grid needs no transform");
  // 55 cells, row-wise from the top-left: five full rows and five cells.
  assert.strictEqual(
    (path.d.match(/M/g) || []).length,
    6,
    "one rect per row of the category",
  );

  const arc = laidOut(Parliament, house());
  const left = arc.shapeData.filter(c => c.data.id === "left");
  const sector = waffleCategoryHitPath(left, {arc: arc.viz.ctx.waffleArc});
  assert.deepStrictEqual(sector.transform, {
    x: arc.viz.ctx.waffleArc.cx,
    y: arc.viz.ctx.waffleArc.cy,
  });
  const rings = new Set(left.map(c => c.row)).size;
  assert.strictEqual(
    (sector.d.match(/M/g) || []).length,
    rings,
    "one sector per ring the category sits on",
  );
});

it("waffleHitNodes: a transparent, hidden hit area per category, keyed to its first cell", () => {
  const {viz, shapeData} = laidOut(Parliament, house());
  const nodes = waffleHitNodes(shapeData, {arc: viz.ctx.waffleArc});
  assert.strictEqual(nodes.length, 3);
  const left = nodes.find(n => n.datum.id === "left");
  const first = shapeData.find(c => c.data.id === "left" && c.n === 0);
  assert.strictEqual(left.type, "path");
  assert.strictEqual(left.key, `waffle-${first.id}${WAFFLE_HIT_SUFFIX}`);
  assert.strictEqual(left.datum, first.data, "the category's row");
  assert.strictEqual(left.index, first.i, "the category's index");
  assert.deepStrictEqual(left.paint, {fill: "transparent"});
  assert.deepStrictEqual(left.hoverPaint, {}, "no band on hover");
  assert.deepStrictEqual(left.aria, {hidden: true});
});

it("waffleEmit: hit areas sit behind the cells, on the grid and the arc", () => {
  for (const Chart of [Waffle, Parliament]) {
    const {viz, shapeData} = laidOut(Chart, house());
    const nodes = waffleEmit({viz, shapeData});
    const hits = nodes.filter(n => String(n.key).endsWith("::hit"));
    assert.strictEqual(hits.length, 3, `${Chart.name}: one per category`);
    const firstCell = nodes.findIndex(
      n => (n.type === "rect" || n.type === "circle") && n.datum,
    );
    assert.ok(
      nodes.slice(0, firstCell).every(n => String(n.key).endsWith("::hit")),
      `${Chart.name}: every hit area comes before the cells`,
    );
  }
});

it("waffleEmit: shapeConfig.hitArea false draws none", () => {
  const configs = [
    {shapeConfig: {hitArea: false}},
    {shapeConfig: {Circle: {hitArea: false}}},
  ];
  for (const config of configs) {
    const {viz, shapeData} = laidOut(Parliament, house(), config);
    const nodes = waffleEmit({viz, shapeData});
    assert.ok(
      !nodes.some(n => String(n.key).endsWith("::hit")),
      JSON.stringify(config),
    );
  }
  const {viz, shapeData} = laidOut(Waffle, house(), {
    shapeConfig: {Rect: {hitArea: false}},
  });
  assert.ok(
    !waffleEmit({viz, shapeData}).some(n => String(n.key).endsWith("::hit")),
    "a grid's Rect config",
  );
});

it("hit areas stay out of keyboard targets and count no row twice", () => {
  for (const Chart of [Waffle, Parliament]) {
    const {viz, shapeData} = laidOut(Chart, house());
    const nodes = waffleEmit({viz, shapeData});
    const scene = [{type: "group", key: "viz-chart-cells", children: nodes}];
    const targets = focusTargets(scene);
    assert.strictEqual(targets.length, 3, `${Chart.name}: one per category`);
    assert.ok(
      targets.every(t => !String(t.node.key).endsWith("::hit")),
      `${Chart.name}: no hit area takes focus`,
    );
    const rows = [];
    forEachSceneRow(nodes, row => rows.push(row.id));
    assert.deepStrictEqual(
      rows.sort(),
      ["centre", "left", "right"],
      `${Chart.name}: linked charts see each row once`,
    );
    assert.deepStrictEqual(
      selectedRows(nodes, () => true)
        .map(d => d.id)
        .sort(),
      ["centre", "left", "right"],
      `${Chart.name}: a selection holds each row once`,
    );
  }
});
