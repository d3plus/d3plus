import {it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";
import {useJsdom} from "~test/jsdom.js";
import {Geomap, Plot, Treemap} from "../../index.ts";
import {
  boundsTouchRegion,
  boxPolygon,
  dragRegion,
  extendLasso,
  LASSO_STEP,
  polygonSlice,
  regionBox,
  regionContains,
  regionHits,
  regionPath,
  sourceRow,
  targetInRegion,
} from "../../src/charts/drawSteps/selectRegion.ts";
import {
  combineRows,
  rowKey,
  rowMatcher,
  selectedRows,
  seriesRows,
} from "../../src/charts/drawSteps/selectState.ts";
import {
  clearSelection,
  currentSelection,
  hasSelection,
  lastSelectedChart,
  selectClick,
  selectRows,
  setSelection,
} from "../../src/charts/drawSteps/selectActions.ts";
import {
  chartArea,
  chartTargets,
  SELECT_LAYER,
  selectArea,
  syncSelectSurface,
} from "../../src/charts/drawSteps/selectGesture.ts";
import {
  fitZoomPanel,
  syncMoreButton,
  syncSelectButtons,
  syncSelectTool,
  ZOOM_MORE_ICON,
  ZOOM_MORE_LABEL,
} from "../../src/charts/drawSteps/zoomControlsMarkup.ts";
import {zoomControlsHtml} from "../../src/charts/drawSteps/zoomControlsMenuMarkup.ts";
import {bareFeature} from "../../src/charts/Geomap/emit.ts";
import {applyInteractionOpacity} from "../../src/charts/viz/interactionOpacity.ts";

useJsdom();

const box = (a, b) =>
  dragRegion(
    "box",
    a,
    [b],
    [
      [0, 0],
      [100, 100],
    ],
  );
const triangle = {
  tool: "lasso",
  points: [
    [0, 0],
    [100, 0],
    [0, 100],
  ],
};

/* selectRegion.ts */

it("boxPolygon: a box's corners, clockwise from the top-left", () => {
  assert.deepStrictEqual(
    boxPolygon([
      [1, 2],
      [3, 4],
    ]),
    [
      [1, 2],
      [3, 2],
      [3, 4],
      [1, 4],
    ],
  );
});

it("dragRegion: a box spans the start and the last point, either way round", () => {
  const r = dragRegion(
    "box",
    [50, 60],
    [
      [0, 0],
      [20, 30],
    ],
    [
      [0, 0],
      [100, 100],
    ],
  );
  assert.strictEqual(r.tool, "box");
  assert.deepStrictEqual(regionBox(r), [
    [20, 30],
    [50, 60],
  ]);
});

it("dragRegion: clamps to the area", () => {
  const r = dragRegion(
    "box",
    [50, 50],
    [[150, -20]],
    [
      [10, 10],
      [90, 90],
    ],
  );
  assert.deepStrictEqual(regionBox(r), [
    [50, 10],
    [90, 50],
  ]);
  const lasso = dragRegion(
    "lasso",
    [5, 5],
    [[50, 120]],
    [
      [10, 10],
      [90, 90],
    ],
  );
  assert.deepStrictEqual(lasso.points, [
    [10, 10],
    [50, 90],
  ]);
});

it("dragRegion: a lasso runs through every point", () => {
  const r = dragRegion(
    "lasso",
    [0, 0],
    [
      [10, 0],
      [10, 10],
    ],
    [
      [0, 0],
      [99, 99],
    ],
  );
  assert.deepStrictEqual(r.points, [
    [0, 0],
    [10, 0],
    [10, 10],
  ]);
});

it("extendLasso: skips points within LASSO_STEP of the last", () => {
  const path = [[0, 0]];
  extendLasso(path, [LASSO_STEP - 1, 0]);
  assert.strictEqual(path.length, 1);
  extendLasso(path, [LASSO_STEP, 0]);
  assert.deepStrictEqual(path, [
    [0, 0],
    [LASSO_STEP, 0],
  ]);
  assert.deepStrictEqual(extendLasso([], [4, 5]), [[4, 5]]);
});

it("regionPath: a closed path through the outline", () => {
  assert.strictEqual(regionPath(triangle), "M0,0L100,0L0,100Z");
  assert.strictEqual(regionPath({tool: "lasso", points: []}), "");
});

it("regionContains: a box includes its edges; a lasso its inside", () => {
  const r = box([10, 10], [20, 20]);
  assert.ok(regionContains(r, [10, 15]));
  assert.ok(!regionContains(r, [21, 15]));
  assert.ok(regionContains(triangle, [10, 10]));
  assert.ok(!regionContains(triangle, [80, 80]));
  assert.ok(
    !regionContains(
      {
        tool: "lasso",
        points: [
          [0, 0],
          [9, 9],
        ],
      },
      [1, 1],
    ),
  );
});

it("boundsTouchRegion: a box touches on any overlap", () => {
  const r = box([10, 10], [20, 20]);
  assert.ok(boundsTouchRegion({x: 18, y: 18, width: 30, height: 30}, r));
  assert.ok(!boundsTouchRegion({x: 21, y: 0, width: 5, height: 50}, r));
});

it("boundsTouchRegion: a lasso touches by a corner, a vertex, or a crossing edge", () => {
  // A corner inside the lasso.
  assert.ok(
    boundsTouchRegion({x: 10, y: 10, width: 100, height: 100}, triangle),
  );
  // A lasso vertex inside the box.
  assert.ok(boundsTouchRegion({x: -5, y: -5, width: 10, height: 10}, triangle));
  // Only edges crossing: a thin bar straddling the hypotenuse.
  const bar = {x: 40, y: -10, width: 2, height: 200};
  assert.ok(
    boundsTouchRegion(bar, {
      tool: "lasso",
      points: [
        [0, 50],
        [100, 50],
        [100, 60],
        [0, 60],
      ],
    }),
  );
  assert.ok(
    !boundsTouchRegion({x: 80, y: 80, width: 10, height: 10}, triangle),
  );
});

it("polygonSlice: an outline's vertical extent at x", () => {
  const square = [
    [0, 0],
    [10, 0],
    [10, 20],
    [0, 20],
  ];
  assert.deepStrictEqual(polygonSlice(square, 5), [0, 20]);
  assert.deepStrictEqual(polygonSlice(square, 0), [0, 20]);
  assert.strictEqual(polygonSlice(square, 11), null);
  assert.deepStrictEqual(
    polygonSlice(
      [
        [0, 0],
        [10, 10],
        [0, 10],
      ],
      5,
    ),
    [5, 10],
  );
});

const circle = (key, cx, cy, datum) => ({
  type: "circle",
  key,
  cx,
  cy,
  r: 4,
  datum,
});
const target = (node, extra = {}) => ({
  id: String(node.key),
  node,
  center: node.type === "circle" ? [node.cx, node.cy] : [0, 0],
  box: {x: 0, y: 0, width: 0, height: 0},
  group: "shape",
  chain: [],
  ...extra,
});

it("targetInRegion: a point by its center, a rect by any overlap", () => {
  const r = box([10, 10], [20, 20]);
  assert.ok(targetInRegion(target(circle("a", 15, 15, {})), r));
  assert.ok(!targetInRegion(target(circle("b", 22, 15, {})), r));
  const rect = {
    type: "rect",
    key: "r",
    x: 0,
    y: 0,
    width: 12,
    height: 12,
    datum: {},
  };
  assert.ok(
    targetInRegion(target(rect, {box: {x: 0, y: 0, width: 12, height: 12}}), r),
  );
});

it("targetInRegion: an Area's point by the area's height there", () => {
  const area = {type: "path", key: "a", shapeType: "Area", d: "", datum: {}};
  const t = target(area, {pointIndex: 0, center: [15, 100]});
  const outline = [
    [0, 0],
    [30, 0],
    [30, 40],
    [0, 40],
  ];
  assert.ok(targetInRegion(t, box([10, 10], [20, 20]), outline));
  assert.ok(!targetInRegion(t, box([10, 50], [20, 60]), outline));
  // Without an outline, the point's own position decides.
  assert.ok(!targetInRegion(t, box([10, 10], [20, 20])));
});

it("sourceRow: unwraps one level", () => {
  const row = {id: 1};
  assert.strictEqual(sourceRow({__d3plus__: true, data: row}), row);
  assert.strictEqual(sourceRow(row), row);
  assert.strictEqual(sourceRow(undefined), undefined);
});

it("regionHits: rows of the marks and series points inside", () => {
  const a = {id: "a"},
    b = {id: "b"},
    p0 = {id: "s", x: 0},
    p1 = {id: "s", x: 1},
    series = {id: "s"};
  const line = {
    type: "line",
    key: "s",
    points: [],
    datum: {__d3plus__: true, data: series},
    interactionPoints: [
      {x: 15, y: 15, datum: p0, index: 0},
      {x: 50, y: 50, datum: p1, index: 1},
    ],
  };
  const targets = [
    target(circle("a", 12, 12, {data: a})),
    target(circle("b", 40, 40, b)),
    target(line, {pointIndex: 0, center: [15, 15]}),
    target(line, {pointIndex: 1, center: [50, 50]}),
    {...target(circle("legend", 12, 12, {id: "l"})), group: "legend"},
  ];
  assert.deepStrictEqual(regionHits(targets, box([10, 10], [20, 20])), [
    {row: a},
    {row: p0, series},
  ]);
});

/* selectState.ts */

it("rowKey: same values, same key; underscored and object fields left out", () => {
  const when = new Date(2020, 0, 1);
  const a = {id: "x", value: 1, on: true, when, _i: 3, nested: {q: 1}};
  const b = {when: new Date(2020, 0, 1), value: 1, on: true, id: "x"};
  assert.strictEqual(rowKey(a), rowKey(b));
  assert.notStrictEqual(rowKey(a), rowKey({...b, value: "1"}));
  assert.strictEqual(rowKey(a), rowKey(a), "cached");
  assert.strictEqual(rowKey(null), "null");
});

it("rowMatcher: matches the same rows, or rows with the same values", () => {
  const row = {id: "a", v: 1};
  const match = rowMatcher([row]);
  assert.ok(match(row));
  assert.ok(match({id: "a", v: 1}));
  assert.ok(!match({id: "a", v: 2}));
});

const scene = () => {
  const rows = [{id: "a"}, {id: "b"}];
  const points = [
    {id: "s", x: 0},
    {id: "s", x: 1},
  ];
  const nodes = [
    {
      type: "group",
      key: "g",
      children: [
        circle("a", 0, 0, {__d3plus__: true, data: rows[0], i: 0}),
        circle("b", 0, 0, rows[1]),
        {type: "circle", key: "b::hit", cx: 0, cy: 0, r: 1, datum: rows[1]},
        {
          type: "line",
          key: "s",
          points: [],
          datum: {id: "s"},
          interactionPoints: points.map((datum, k) => ({
            x: k,
            y: 0,
            datum,
            index: k,
          })),
        },
      ],
    },
    {
      type: "group",
      key: "axis",
      interactionGroup: "axis",
      children: [circle("tick", 0, 0, {id: "a"})],
    },
  ];
  return {rows, points, nodes};
};

it("selectedRows: each mark's row and each series point's row, chrome skipped", () => {
  const {rows, points, nodes} = scene();
  assert.deepStrictEqual(
    selectedRows(nodes, () => true),
    [...rows, ...points],
  );
  assert.deepStrictEqual(
    selectedRows(nodes, d => d.id === "a" || d.x === 1),
    [rows[0], points[1]],
  );
});

it("seriesRows: the series holding any of the rows", () => {
  const {nodes, points} = scene();
  assert.deepStrictEqual(seriesRows(nodes, [{id: "s", x: 1}]), [{id: "s"}]);
  assert.deepStrictEqual(seriesRows(nodes, [{id: "a"}]), []);
  assert.strictEqual(points.length, 2);
});

it("combineRows: replaces, adds, or toggles", () => {
  const [a, b, c] = [{id: "a"}, {id: "b"}, {id: "c"}];
  assert.deepStrictEqual(combineRows([a], [b, b], "replace"), [b]);
  assert.deepStrictEqual(combineRows([a, b], [{id: "b"}, c], "add"), [a, b, c]);
  assert.deepStrictEqual(combineRows([a, b], [{id: "b"}, c], "toggle"), [a, c]);
});

/* selectActions.ts */

/** A stand-in chart: a scene, a repaint counter, a `select` log, and a live region. */
const fakeViz = (extra = {}) => {
  const {nodes} = scene();
  const log = [];
  const viz = {
    _chartScene: nodes,
    _uuid: "fake",
    repaints: 0,
    _scheduleSceneRepaint() {
      this.repaints++;
    },
    _keyboardNav: {live: {textContent: ""}},
    schema: {
      on: {select: rows => log.push(rows.map(d => d.id + (d.x ?? "")))},
      translate: (s, _l, ...args) => s.replace("{0}", args[0]),
    },
    log,
    ...extra,
  };
  return viz;
};

it("setSelection / currentSelection / hasSelection", () => {
  const viz = fakeViz();
  assert.ok(!hasSelection(viz));
  assert.deepStrictEqual(currentSelection(viz), []);
  setSelection(viz, [{id: "s", x: 0}]);
  assert.ok(hasSelection(viz));
  assert.deepStrictEqual(currentSelection(viz), [{id: "s", x: 0}]);
  assert.ok(viz._selection({id: "s"}), "the series stays lit");
  setSelection(viz, d => d.id === "b");
  assert.deepStrictEqual(currentSelection(viz), [{id: "b"}]);
  setSelection(viz, []);
  assert.ok(!hasSelection(viz));
  assert.strictEqual(viz.repaints, 3);
  assert.deepStrictEqual(viz.log, [], "code fires no select event");
});

it("selectRows: combines, announces, fires select, and becomes the Escape target", () => {
  const viz = fakeViz();
  selectRows(viz, [{id: "a"}], "replace");
  selectRows(viz, [{id: "b"}], "add");
  assert.strictEqual(viz._keyboardNav.live.textContent, "2 selected");
  selectRows(viz, [{id: "a"}], "toggle");
  assert.deepStrictEqual(viz.log, [["a"], ["a", "b"], ["b"]]);
  assert.ok(lastSelectedChart(viz));
});

it("clearSelection: clears once, announcing it and firing select", () => {
  const viz = fakeViz();
  assert.strictEqual(clearSelection(viz), false);
  selectRows(viz, [{id: "a"}], "replace");
  assert.strictEqual(clearSelection(viz), true);
  assert.strictEqual(viz._keyboardNav.live.textContent, "Selection cleared");
  assert.deepStrictEqual(viz.log, [["a"], []]);
  assert.ok(!lastSelectedChart(viz));
});

it("selectClick: selects a clicked mark while a tool is on", () => {
  const viz = fakeViz();
  const node = circle("a", 0, 0, {id: "a"});
  const click = (shiftKey = false, extra = {}) => ({
    type: "click",
    point: [0, 0],
    pick: {node},
    nativeEvent: {shiftKey},
    ...extra,
  });
  assert.strictEqual(
    selectClick(viz, click(), {id: "a"}, false),
    false,
    "no tool",
  );
  viz._selectTool = "box";
  viz._selectSurface = {press: {clicked: false}};
  assert.strictEqual(
    selectClick(viz, click(), {id: "a"}, true),
    false,
    "legend",
  );
  assert.strictEqual(
    selectClick(viz, click(false, {type: "mousemove"}), {id: "a"}, false),
    false,
  );
  assert.strictEqual(selectClick(viz, click(), {id: "a"}, false), true);
  assert.ok(viz._selectSurface.press.clicked);
  selectClick(viz, click(true), {id: "b"}, false);
  selectClick(viz, click(true), {id: "a"}, false);
  assert.deepStrictEqual(viz.log, [["a"], ["a", "b"], ["b"]]);
  // A mark the chart says the selection can't pick is swallowed, unselected.
  viz._selectMark = () => false;
  viz._selectSurface.press.clicked = false;
  assert.strictEqual(selectClick(viz, click(), {id: "a"}, false), true);
  assert.ok(!viz._selectSurface.press.clicked);
  assert.strictEqual(viz.log.length, 3);
});

/* selectGesture.ts */

it("chartArea / selectArea: the chart area, or the panel's, zoomed with it", () => {
  const viz = {
    _margin: {top: 10, right: 20, bottom: 30, left: 40},
    schema: {width: 400, height: 300},
  };
  assert.deepStrictEqual(chartArea(viz), [
    [40, 10],
    [380, 270],
  ]);
  assert.deepStrictEqual(selectArea(viz, [100, 100]), [
    [40, 10],
    [380, 270],
  ]);
  viz._facetPanels = [
    {
      cell: {x: 0, y: 0, width: 200, height: 300},
      area: {x: 50, y: 20, width: 100, height: 200},
    },
  ];
  assert.deepStrictEqual(selectArea(viz, [100, 100]), [
    [50, 20],
    [150, 220],
  ]);
  viz._zoomTransform = {x: -10, y: 0, scale: 2};
  assert.deepStrictEqual(selectArea(viz, [100, 100]), [
    [90, 40],
    [290, 270],
  ]);
});

it("chartTargets: marks under the zoom and chart transforms, clipped, selectable only", () => {
  const a = {id: "a"},
    b = {id: "b"},
    far = {id: "far"};
  const viz = {
    _margin: {top: 0, right: 0, bottom: 0, left: 0},
    schema: {width: 200, height: 200},
    _chartTransform: {x: 10, y: 10},
    _zoomTransform: {x: 0, y: 0, scale: 2},
    _chartScene: [
      circle("a", 10, 10, a),
      circle("b", 20, 20, b),
      circle("far", 500, 5, far),
    ],
    _selectMark: node => node.key !== "b",
  };
  const targets = chartTargets(viz);
  assert.deepStrictEqual(
    targets.map(t => [t.node.key, t.center]),
    [["a", [40, 40]]],
  );
});

it("syncSelectSurface: binds the press, takes touches while a tool is on, and unbinds", () => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  document.body.appendChild(svg);
  const viz = {_uuid: "u", _select: select(svg), schema: {selectMode: "lasso"}};
  const names = node => (node.__on || []).map(l => `${l.type}.${l.name}`);
  syncSelectSurface(viz);
  assert.strictEqual(viz._selectTool, "lasso");
  assert.ok(names(svg).includes("pointerdown.d3plusselect"));
  assert.strictEqual(svg.style.touchAction, "none");
  viz._selectTool = null;
  syncSelectSurface(viz);
  assert.strictEqual(svg.style.touchAction, "");
  syncSelectSurface(viz, true);
  assert.deepStrictEqual(names(svg), []);
  assert.strictEqual(viz._selectSurface, undefined);
  assert.strictEqual(SELECT_LAYER, "d3plus-select-brush");
});

/* zoomControlsMarkup.ts */

it("syncSelectTool: resets the tool only when selectMode changes", () => {
  const viz = {schema: {selectMode: "box"}};
  syncSelectTool(viz);
  assert.strictEqual(viz._selectTool, "box");
  viz._selectTool = null;
  syncSelectTool(viz);
  assert.strictEqual(viz._selectTool, null, "a button's choice holds");
  viz.schema.selectMode = false;
  syncSelectTool(viz);
  assert.strictEqual(viz._selectTool, null);
});

it("zoomControlsHtml: box and lasso tools in every chart's menu, none checked without selectMode", () => {
  const viz = new Treemap();
  syncSelectTool(viz);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(viz);
  const box = host.querySelector(".d3plus-zoom-menu .select-box");
  const lasso = host.querySelector(".d3plus-zoom-menu .select-lasso");
  assert.ok(box && lasso, "both tools show");
  assert.strictEqual(box.getAttribute("aria-checked"), "false");
  assert.strictEqual(lasso.getAttribute("aria-checked"), "false");
  assert.strictEqual(viz._selectTool, null, "the chart starts out panning");
});

it("fitZoomPanel: every zoom button beside More Controls when they fit, else as many as fit", () => {
  const m = {
    widths: [20, 20, 20],
    more: 20,
    gap: 4,
    padLeft: 0,
    padRight: 4,
    height: 24,
  };
  assert.deepStrictEqual(fitZoomPanel(m, 500), {
    width: 96,
    height: 24,
    visible: 3,
    ranges: 0,
    zoomWidth: 96,
    controls: 0,
  });
  assert.deepStrictEqual(fitZoomPanel(m, 95), {
    width: 72,
    height: 24,
    visible: 2,
    ranges: 0,
    zoomWidth: 96,
    controls: 0,
  });
  assert.strictEqual(fitZoomPanel(m, 50).visible, 1);
  assert.deepStrictEqual(
    [fitZoomPanel(m, 10).visible, fitZoomPanel(m, 10).width],
    [0, 24],
    "More Controls alone holds all three",
  );
  assert.deepStrictEqual(
    fitZoomPanel({...m, widths: []}, 500),
    {width: 24, height: 24, visible: 0, ranges: 0, zoomWidth: 24, controls: 0},
    "a panel of More Controls alone",
  );
});

it("zoomControlsHtml: zoom buttons past the room move into the Zoom section of the labeled More Controls menu, ahead of Brush Zoom", () => {
  const viz = new Treemap().selectMode("lasso");
  syncSelectTool(viz);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(viz, 1);
  const shown = [...host.querySelectorAll("button.zoom-control")];
  assert.deepStrictEqual(
    shown.map(b => b.classList[1]),
    ["zoom-in", "zoom-more"],
  );
  const more = host.querySelector(".zoom-more");
  assert.strictEqual(more.getAttribute("aria-label"), ZOOM_MORE_LABEL);
  assert.strictEqual(more.getAttribute("aria-haspopup"), "menu");
  assert.strictEqual(more.getAttribute("aria-expanded"), "false");
  assert.ok(more.classList.contains("active"), "the lasso is on");
  assert.ok(
    !more.innerHTML.includes("circle"),
    "showing its icon, not the dots",
  );
  const menu = host.querySelector(".d3plus-zoom-menu");
  assert.strictEqual(menu.getAttribute("role"), "menu");
  assert.strictEqual(more.getAttribute("aria-controls"), menu.id);
  const items = [...menu.querySelectorAll(".zoom-menu-item")];
  assert.deepStrictEqual(
    items.map(i => [
      i.closest("[role=group]").getAttribute("aria-label"),
      i.classList[1],
      i.getAttribute("role"),
      i.getAttribute("aria-checked"),
      i.textContent,
    ]),
    [
      ["Zoom", "zoom-out", "menuitem", null, "Zoom Out"],
      ["Zoom", "zoom-reset", "menuitem", null, "Reset Zoom"],
      ["Zoom", "zoom-brush", "menuitemcheckbox", "false", "Brush Zoom"],
      ["Select", "select-box", "menuitemcheckbox", "false", "Box Select"],
      ["Select", "select-lasso", "menuitemcheckbox", "true", "Lasso Select"],
    ],
  );
  viz.locale("es-ES");
  host.innerHTML = zoomControlsHtml(viz, 3);
  assert.strictEqual(
    host.querySelector(".zoom-more").getAttribute("aria-label"),
    "Más Controles",
  );
  assert.strictEqual(
    host.querySelector(".zoom-menu-item.select-lasso").textContent,
    "Selección de Lazo",
  );
  assert.deepStrictEqual(
    [...host.querySelectorAll(".zoom-menu-zoom-section .zoom-menu-item")].map(
      i => i.classList[1],
    ),
    ["zoom-brush"],
    "just Brush Zoom in the Zoom section when every zoom button fits",
  );
  assert.deepStrictEqual(
    [...host.querySelectorAll(".zoom-menu-heading")].map(h => h.textContent),
    ["Zoom", "Selección"],
  );
});

it("syncMoreButton: the menu button shows a tool's icon while it is on", () => {
  const viz = new Treemap();
  syncSelectTool(viz);
  const host = document.createElement("div");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const panel = document.createElement("div");
  panel.className = "d3plus-zoom-control";
  panel.innerHTML = zoomControlsHtml(viz);
  host.append(svg, panel);
  document.body.appendChild(host);
  viz._select = select(svg);
  const more = panel.querySelector(".zoom-more");
  const dots = el => el.querySelectorAll("circle").length === 3;
  assert.ok(dots(more), "three dots");
  assert.ok(ZOOM_MORE_ICON.includes("<circle"));
  viz._selectTool = "box";
  syncSelectButtons(viz);
  const item = panel.querySelector(".zoom-menu-item.select-box");
  assert.strictEqual(item.getAttribute("aria-checked"), "true");
  assert.ok(more.classList.contains("active"));
  assert.ok(more.innerHTML.includes("M15 4H4v11"), "the box select icon");
  viz._selectTool = null;
  syncSelectButtons(viz);
  assert.ok(dots(more), "back to the dots");
  assert.ok(!more.classList.contains("active"));
  syncMoreButton(viz);
});

it("zoomControlsHtml: box and lasso tools checked for the selectMode tool", () => {
  const viz = new Treemap().selectMode("lasso");
  syncSelectTool(viz);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(viz);
  const items = [...host.querySelectorAll(".zoom-menu-item")];
  assert.deepStrictEqual(
    items.map(b => b.classList[1]),
    ["zoom-brush", "select-box", "select-lasso"],
  );
  assert.strictEqual(items[1].textContent, "Box Select");
  assert.strictEqual(items[1].getAttribute("aria-checked"), "false");
  assert.strictEqual(items[2].getAttribute("aria-checked"), "true");
  viz.locale("es-ES");
  host.innerHTML = zoomControlsHtml(viz);
  assert.strictEqual(
    host.querySelector(".select-lasso").textContent,
    "Selección de Lazo",
  );
});

it("syncSelectButtons: reflects the tool onto the menu's tools", () => {
  const viz = new Treemap().selectMode("box");
  syncSelectTool(viz);
  const host = document.createElement("div");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const panel = document.createElement("div");
  panel.className = "d3plus-zoom-control";
  panel.innerHTML = zoomControlsHtml(viz);
  host.append(svg, panel);
  document.body.appendChild(host);
  viz._select = select(svg);
  viz._selectTool = "lasso";
  syncSelectButtons(viz);
  assert.strictEqual(
    panel.querySelector(".select-box").getAttribute("aria-checked"),
    "false",
  );
  assert.strictEqual(
    panel.querySelector(".select-lasso").getAttribute("aria-checked"),
    "true",
  );
  assert.ok(panel.querySelector(".select-lasso").classList.contains("active"));
});

/* Geomap */

it("bareFeature: a region drawn for no data row", () => {
  assert.ok(
    bareFeature({
      type: "path",
      key: "p",
      datum: {__d3plus__: true, feature: {}},
    }),
  );
  assert.ok(!bareFeature({type: "path", key: "p", datum: {id: "usa"}}));
  assert.ok(!bareFeature({type: "path", key: "p"}));
  assert.ok(
    new Geomap()._selectMark({type: "path", key: "p", datum: {id: "usa"}}),
  );
});

/* interactionOpacity.ts */

it("applyInteractionOpacity: a selection dims the rest; a hover inside it only outlines", () => {
  const a = {id: "a"},
    b = {id: "b"};
  const nodes = [
    {
      type: "rect",
      key: "a",
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      datum: a,
      paint: {fill: "#f00"},
    },
    {
      type: "rect",
      key: "b",
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      datum: b,
      paint: {fill: "#00f"},
    },
  ];
  const viz = {
    schema: {shapeConfig: {}},
    _selection: d => d.id === "a",
    _hover: d => d.id === "a",
  };
  const [lit, dim] = applyInteractionOpacity(nodes, viz);
  assert.strictEqual(lit.paint.opacity, undefined, "a stays bright");
  assert.ok(lit.paint.strokeWidth > 1, "and takes the hover outline");
  assert.strictEqual(dim.paint.opacity, 0.25, "b dims by activeOpacity");
  // `active` still wins over a selection.
  viz._active = d => d.id === "b";
  viz._hover = false;
  const [, bright] = applyInteractionOpacity(nodes, viz);
  assert.strictEqual(bright.paint.opacity, undefined);
});

it("Plot: selectMode and selectStyle are config keys, and selection reads back rows", () => {
  const viz = new Plot().selectMode("box").selectStyle({stroke: "red"});
  assert.strictEqual(viz.selectMode(), "box");
  assert.strictEqual(viz.selectStyle().stroke, "red");
  assert.strictEqual(
    viz.selectStyle()["fill-opacity"],
    0.15,
    "merged into the defaults",
  );
  assert.deepStrictEqual(viz.selection(), []);
  assert.strictEqual(viz.selection(false), viz);
  assert.strictEqual(new Plot().selectMode(), false);
});
