import {it} from "vitest";
import assert from "assert";
import {scaleLinear} from "d3-scale";
import {useJsdom} from "~test/jsdom.js";
import {
  anchorAxes,
  barEndOffset,
  closestAnchor,
  collectAnchors,
  isAnchorMark,
  liftAnchor,
  markAnchors,
  nearestAnchor,
} from "../../src/charts/Plot/axisHoverAnchors.ts";
import {
  axisValueAt,
  formatAxisValue,
  handleAxisHover,
  resolveAxisHover,
} from "../../src/charts/Plot/axisHover.ts";
import {
  axisHoverDefaults,
  axisHoverNodes,
  axisLacksLabels,
  badgeBounds,
  badgeBox,
  badgeRect,
  boxesOverlap,
  clampBox,
  coverLabel,
  guidePoints,
  hideOverlappedTicks,
  plotEdges,
  sameTick,
  tickLabelBox,
} from "../../src/charts/Plot/axisHoverScene.ts";

useJsdom();

/**
    #782: the axis hover's pure pieces — which point a hover snaps to, which
    axes it badges, what each badge reads, and the guide/badge geometry.
*/

const wrap = (row, extra = {}) => ({
  __d3plus__: true,
  data: row,
  i: 0,
  id: row.id,
  x: row.x,
  y: row.y,
  x2: undefined,
  y2: undefined,
  ...extra,
});

const circle = (row, cx, cy, extra = {}) => ({
  type: "circle",
  key: row.id,
  shapeType: "Circle",
  cx: 0,
  cy: 0,
  r: 5,
  transform: {x: cx, y: cy},
  datum: wrap(row),
  paint: {fill: "#ff0000"},
  ...extra,
});

it("axisHover: barEndOffset picks the edge farther from the bar's base", () => {
  assert.strictEqual(barEndOffset(-80, 80), -80, "a positive bar ends on top");
  assert.strictEqual(barEndOffset(0, 50), 50, "a negative bar ends below");
  assert.strictEqual(barEndOffset(-10, 4), -10);
});

it("axisHover: liftAnchor moves an anchor and spans the move", () => {
  const anchor = {x: 10, y: 90, datum: {}};
  assert.deepStrictEqual(liftAnchor(anchor, 40, "y"), {
    x: 10,
    y: 40,
    datum: {},
    span: [90, 40],
  });
  assert.deepStrictEqual(liftAnchor(anchor, 30, "x").span, [10, 30]);
  assert.strictEqual(liftAnchor(anchor, NaN, "y"), anchor, "no end, no move");
});

it("axisHover: markAnchors reads each mark's drawn point", () => {
  const row = {id: "a", x: 1, y: 2};
  const c = markAnchors(circle(row, 30, 40), "y", "red");
  assert.deepStrictEqual(
    c.map(a => [a.x, a.y, a.color, a.shape]),
    [[30, 40, "red", "Circle"]],
  );

  const line = {
    type: "path",
    key: "a",
    shapeType: "Line",
    datum: row,
    interactionPoints: [
      {x: 0, y: 10, datum: wrap(row)},
      {x: 50, y: 20, datum: wrap(row)},
    ],
  };
  assert.deepStrictEqual(
    markAnchors(line, "y").map(a => [a.x, a.y]),
    [
      [0, 10],
      [50, 20],
    ],
  );
  // A line colored along its values gives each point its own color.
  assert.deepStrictEqual(
    markAnchors(line, "y", "red", d =>
      d === line.interactionPoints[1].datum ? "green" : undefined,
    ).map(a => a.color),
    ["red", "green"],
  );

  // A vertical bar's transform sits on its base; it ends at its top.
  const bar = {
    type: "rect",
    key: "a",
    shapeType: "Bar",
    x: -10,
    y: -60,
    width: 20,
    height: 60,
    transform: {x: 100, y: 200},
    datum: wrap(row),
  };
  assert.deepStrictEqual(
    markAnchors(bar, "y").map(a => [a.x, a.y, a.span]),
    [[100, 140, [200, 140]]],
  );
  // A horizontal bar ends at its right edge.
  const hbar = {...bar, x: 0, y: -10, width: 70, height: 20};
  assert.deepStrictEqual(
    markAnchors(hbar, "x").map(a => [a.x, a.y, a.span]),
    [[170, 200, [100, 170]]],
  );
  // Any other rect reads at its center.
  assert.deepStrictEqual(
    markAnchors({...bar, shapeType: "Rect"}, "y").map(a => [a.x, a.y]),
    [[100, 170]],
  );

  assert.deepStrictEqual(
    markAnchors({...bar, key: "a::hit"}, "y"),
    [],
    "a hit target stands in for its mark",
  );
  assert.deepStrictEqual(markAnchors({...bar, datum: undefined}, "y"), []);
  assert.deepStrictEqual(
    markAnchors({type: "path", key: "p", shapeType: "Path", datum: row}, "y"),
    [],
    "a path without points has none",
  );
});

it("axisHover: isAnchorMark keeps data marks only", () => {
  const row = {id: "a", x: 1, y: 2};
  assert.ok(isAnchorMark(circle(row, 0, 0)));
  assert.ok(!isAnchorMark(undefined));
  assert.ok(!isAnchorMark({...circle(row, 0, 0), interactionGroup: "axis"}));
  assert.ok(!isAnchorMark({...circle(row, 0, 0), interactive: false}));
  assert.ok(!isAnchorMark({...circle(row, 0, 0), shapeType: "Box"}));
  assert.ok(!isAnchorMark({...circle(row, 0, 0), shapeType: undefined}));
  assert.ok(
    !isAnchorMark({...circle(row, 0, 0), datum: {__d3plusShape__: true}}),
  );
});

it("axisHover: collectAnchors walks the chart scene's marks", () => {
  const a = circle({id: "a", x: 1, y: 2}, 10, 20);
  const b = circle({id: "b", x: 3, y: 4}, 30, 40);
  const viz = {
    schema: {},
    _chartScene: [
      {type: "group", key: "content", children: [a, b]},
      {
        type: "group",
        key: "plot-x-axis",
        interactionGroup: "axis",
        children: [circle({id: "tick", x: 0, y: 0}, 0, 0)],
      },
    ],
  };
  assert.deepStrictEqual(
    collectAnchors(viz).map(p => [p.datum.id, p.x, p.y, p.color]),
    [
      ["a", 10, 20, "#ff0000"],
      ["b", 30, 40, "#ff0000"],
    ],
  );
  assert.deepStrictEqual(collectAnchors({schema: {}}), [], "no scene");
});

it("axisHover: nearestAnchor measures along one axis, bars by their span", () => {
  const anchors = [
    {x: 0, y: 10, datum: {id: "a"}},
    {x: 0, y: 50, datum: {id: "b"}},
  ];
  assert.strictEqual(nearestAnchor(anchors, "y", 35).datum.id, "b");
  assert.strictEqual(nearestAnchor(anchors, "y", 20).datum.id, "a");
  assert.strictEqual(nearestAnchor([], "y", 20), null);
  const stack = [
    {x: 0, y: 60, span: [100, 60], datum: {id: "low"}},
    {x: 0, y: 10, span: [60, 10], datum: {id: "high"}},
  ];
  assert.strictEqual(
    nearestAnchor(stack, "y", 55).datum.id,
    "high",
    "inside the upper segment, though nearer the lower one's end",
  );
});

it("axisHover: closestAnchor measures in both directions", () => {
  const anchors = [
    {x: 0, y: 0, datum: {id: "a"}},
    {x: 10, y: 10, datum: {id: "b"}},
  ];
  assert.strictEqual(closestAnchor(anchors, [8, 7]).datum.id, "b");
  assert.strictEqual(closestAnchor(anchors, [1, 2]).datum.id, "a");
  assert.strictEqual(closestAnchor([], [1, 2]), null);
});

it("axisHover: anchorAxes picks the axes a point is badged on", () => {
  const plain = {x: 1, y: 2};
  assert.deepStrictEqual(anchorAxes(plain, {}), ["x", "y"]);
  assert.deepStrictEqual(anchorAxes({...plain, y2: 5}, {}), ["x", "y2"]);
  assert.deepStrictEqual(anchorAxes({...plain, x2: 5}, {}), ["x2", "y"]);
  assert.deepStrictEqual(
    anchorAxes(plain, {bar: true, discrete: "x"}),
    ["y"],
    "a bar skips its discrete axis",
  );
  assert.deepStrictEqual(anchorAxes(plain, {bar: true, discrete: "y"}), ["x"]);
  assert.deepStrictEqual(anchorAxes(plain, {bar: true}), ["y"]);
  assert.deepStrictEqual(anchorAxes(plain, {cross: "y"}), ["x"]);
  assert.deepStrictEqual(anchorAxes(plain, {only: "x"}), ["x"]);
  assert.deepStrictEqual(anchorAxes({...plain, y2: 1}, {only: "y"}), ["y2"]);
});

it("axisHover: axisValueAt reads the record's value where it's drawn", () => {
  const invert = px => px / 2;
  assert.strictEqual(axisValueAt(42, 84, 84, invert), 42);
  assert.strictEqual(axisValueAt(42, 84, 84.5, invert), 42, "within a pixel");
  assert.strictEqual(
    axisValueAt(42, 84, 120, invert),
    60,
    "a stacked top reads the axis there",
  );
  assert.strictEqual(axisValueAt(42, 84, 120), 42, "nothing to invert");
  assert.strictEqual(axisValueAt(42, NaN, 120, invert), 60);
});

it("axisHover: formatAxisValue formats as plain text", () => {
  assert.strictEqual(
    formatAxisValue(v => `<b>${v}</b> `, 3),
    "3",
  );
  assert.strictEqual(formatAxisValue(undefined, "A"), "A");
  assert.strictEqual(
    formatAxisValue(v => `${v}`, undefined),
    "",
  );
  assert.strictEqual(
    formatAxisValue(v => `${v}`, null),
    "",
  );
  assert.strictEqual(
    formatAxisValue(v => `${v}`, NaN),
    "",
  );
});

it("axisHover: plotEdges, guidePoints and badgeBox place the chrome", () => {
  const edges = plotEdges({x: 20, y: 10, width: 200, height: 100});
  assert.deepStrictEqual(edges, {left: 20, right: 220, top: 10, bottom: 110});
  const p = {x: 50, y: 60};
  assert.deepStrictEqual(guidePoints("x", p, edges), [
    [50, 60],
    [50, 110],
  ]);
  assert.deepStrictEqual(guidePoints("x2", p, edges)[1], [50, 10]);
  assert.deepStrictEqual(guidePoints("y", p, edges)[1], [20, 60]);
  assert.deepStrictEqual(guidePoints("y2", p, edges)[1], [220, 60]);
  const size = {width: 30, height: 20};
  assert.deepStrictEqual(badgeBox("x", 50, size, edges), {
    x: 35,
    y: 110,
    width: 30,
    height: 20,
  });
  assert.deepStrictEqual(badgeBox("x2", 50, size, edges), {
    x: 35,
    y: -10,
    width: 30,
    height: 20,
  });
  assert.deepStrictEqual(badgeBox("y", 60, size, edges), {
    x: -10,
    y: 50,
    width: 30,
    height: 20,
  });
  assert.deepStrictEqual(badgeBox("y2", 60, size, edges), {
    x: 220,
    y: 50,
    width: 30,
    height: 20,
  });
});

it("axisHover: badgeBox sits inside the axis line for an axis without labels", () => {
  const edges = plotEdges({x: 20, y: 10, width: 200, height: 100});
  const size = {width: 30, height: 20};
  assert.deepStrictEqual(badgeBox("x", 50, size, edges, true), {
    x: 35,
    y: 90,
    width: 30,
    height: 20,
  });
  assert.deepStrictEqual(badgeBox("x2", 50, size, edges, true), {
    x: 35,
    y: 10,
    width: 30,
    height: 20,
  });
  assert.deepStrictEqual(badgeBox("y", 60, size, edges, true), {
    x: 20,
    y: 50,
    width: 30,
    height: 20,
  });
  assert.deepStrictEqual(badgeBox("y2", 60, size, edges, true), {
    x: 190,
    y: 50,
    width: 30,
    height: 20,
  });
});

it("axisHover: axisHoverDefaults are fresh dashed guides and padded badges", () => {
  const a = axisHoverDefaults();
  assert.deepStrictEqual(a, {
    guideConfig: {strokeDasharray: "4 3", strokeWidth: 1},
    badgeConfig: {fontSize: 12, fontWeight: 400, padding: 4, rx: 2},
  });
  assert.notStrictEqual(a.guideConfig, axisHoverDefaults().guideConfig);
});

/** A minimal scatter: x px = 2·x, y px = 100 − y, over a 200×100 plot. */
function scatter(config = {}) {
  const a = circle({id: "a", x: 30, y: 40}, 60, 60);
  const b = circle({id: "b", x: 80, y: 90}, 160, 10, {
    paint: {fill: "#0000ff"},
  });
  return {
    schema: {
      axisHover: true,
      axisHoverConfig: axisHoverDefaults(),
      colorDefaults: {},
      fontFamily: "sans-serif",
      locale: "en-US",
      ...config,
    },
    _chartScene: [a, b],
    _plotArea: {x: 0, y: 0, width: 200, height: 100},
    _xFunc: v => v * 2,
    _yFunc: v => 100 - v,
    _scheduleSceneRepaint() {
      this.repaints = (this.repaints || 0) + 1;
    },
    marks: {a, b},
  };
}

it("axisHover: resolveAxisHover badges a hovered circle on both axes", () => {
  const viz = scatter();
  const event = {type: "mousemove", pick: {node: viz.marks.b}, point: [0, 0]};
  const state = resolveAxisHover(viz, event, [161, 11]);
  assert.deepStrictEqual(state.point, {x: 160, y: 10});
  assert.strictEqual(state.color, "#0000ff");
  assert.strictEqual(state.datum.id, "b");
  assert.deepStrictEqual(state.badges, [
    {axis: "x", at: 160, text: "80", value: 80, guide: true},
    {axis: "y", at: 10, text: "90", value: 90, guide: true},
  ]);
  assert.strictEqual(
    resolveAxisHover(viz, {type: "mousemove", pick: null}, [0, 0]),
    null,
    "nothing hovered",
  );
  viz._plotArea = {x: 0, y: 0, width: 100, height: 100};
  assert.strictEqual(
    resolveAxisHover(viz, event, [161, 11]),
    null,
    "a point outside the plot area is clipped",
  );
});

it("axisHover: resolveAxisHover follows the snapped hover on a discrete axis", () => {
  const viz = scatter({discrete: "x", stacked: true});
  // A stacked bar column at x = 100: "low" spans 100→60, "high" 60→20.
  const bar = (id, base, end) => ({
    type: "rect",
    key: id,
    shapeType: "Bar",
    x: -10,
    y: end - base,
    width: 20,
    height: base - end,
    transform: {x: 100, y: base},
    datum: wrap({id, x: 2020, y: 40}),
    paint: {fill: id === "low" ? "#111111" : "#eeeeee"},
  });
  viz._chartScene = [bar("low", 100, 60), bar("high", 60, 20)];
  // y = 100 − v, offset onto a scale whose own range is 0 → 100.
  viz._yAxis = {
    _d3Scale: scaleLinear().domain([100, 0]).range([0, 100]),
    _scaleData: [],
    schema: {domain: [100, 0]},
  };
  viz._sharedHoverState = {mode: "shared", axis: "x", px: 100, value: 2020};
  const state = resolveAxisHover(
    viz,
    {type: "mousemove", pick: null},
    [100, 30],
  );
  assert.strictEqual(state.datum.id, "high");
  assert.deepStrictEqual(
    state.badges,
    [{axis: "y", at: 20, text: "80", value: 80, guide: true}],
    "a stacked bar reads its stack's top, on the value axis only",
  );
  viz._sharedHoverState = null;
  assert.strictEqual(
    resolveAxisHover(viz, {type: "mousemove", pick: null}, [100, 30]),
    null,
    "no snapped hover, no axis hover",
  );
});

it("axisHover: resolveAxisHover badges the crosshair's discrete position", () => {
  const viz = scatter({discrete: "x"});
  const row = {id: "a", x: 2020, y: 40};
  viz._chartScene = [
    {
      type: "path",
      key: "a",
      shapeType: "Line",
      datum: row,
      paint: {stroke: "#00ff00"},
      interactionPoints: [{x: 100, y: 60, datum: wrap(row)}],
    },
  ];
  viz._sharedHoverState = {mode: "shared", axis: "x", px: 100, value: 2020};
  const state = resolveAxisHover(
    viz,
    {type: "mousemove", pick: null},
    [100, 30],
  );
  assert.strictEqual(state.color, "#00ff00");
  assert.deepStrictEqual(state.badges, [
    {axis: "x", at: 100, text: "2020", value: 2020, guide: false},
    {axis: "y", at: 60, text: "40", value: 40, guide: true},
  ]);
  viz.schema.axisHover = "y";
  assert.deepStrictEqual(
    resolveAxisHover(viz, {type: "mousemove", pick: null}, [100, 30]).badges
      .length,
    1,
    'axisHover: "y" badges the y axis only',
  );
});

it("axisHover: handleAxisHover tracks the hover and clears on leave", () => {
  const viz = scatter();
  const move = {type: "mousemove", pick: {node: viz.marks.a}, point: [60, 60]};
  handleAxisHover(viz, move);
  assert.strictEqual(viz._axisHoverState.datum.id, "a");
  assert.strictEqual(viz.repaints, 1);
  handleAxisHover(viz, move);
  assert.strictEqual(viz.repaints, 1, "an unchanged hover doesn't repaint");
  handleAxisHover(viz, {type: "click", pick: null, point: [0, 0]});
  assert.strictEqual(viz._axisHoverState.datum.id, "a", "clicks pass through");
  handleAxisHover(viz, {type: "mouseleave", pick: null, point: [0, 0]});
  assert.strictEqual(viz._axisHoverState, null);
  assert.strictEqual(viz.repaints, 2);

  viz.schema.axisHover = false;
  handleAxisHover(viz, move);
  assert.strictEqual(viz._axisHoverState, null, "off with axisHover(false)");
  assert.strictEqual(viz.repaints, 2);

  viz.schema.axisHover = true;
  viz._facetPanels = [{key: "p1", cell: {x: 0, y: 0, width: 300, height: 300}}];
  handleAxisHover(viz, move);
  assert.strictEqual(viz._axisHoverState.panel, "p1", "records its panel");
});

it("axisHover: axisHoverNodes draws inert guides and contrasting badges", () => {
  const viz = scatter();
  const state = {
    point: {x: 160, y: 10},
    color: "#000000",
    datum: {id: "b"},
    index: 0,
    badges: [
      {axis: "x", at: 160, text: "80", guide: true},
      {axis: "y", at: 10, text: "90", guide: false},
    ],
  };
  const {guides, badges} = axisHoverNodes(viz, state);
  assert.strictEqual(guides.length, 1, "only guided axes get a guide");
  const [guide] = guides;
  assert.strictEqual(guide.type, "line");
  assert.deepStrictEqual(guide.points, [
    [160, 10],
    [160, 100],
  ]);
  assert.strictEqual(guide.paint.stroke, "#000000", "the mark's color");
  assert.deepStrictEqual(guide.paint.strokeDasharray, [4, 3]);
  assert.strictEqual(guide.interactive, false);
  assert.strictEqual(guide.interactionGroup, "axis");

  assert.strictEqual(badges.length, 2);
  const [box, text] = badges[0].children;
  assert.strictEqual(box.type, "rect");
  assert.strictEqual(box.paint.fill, "#000000");
  assert.strictEqual(box.y, 100, "under the x axis line");
  assert.strictEqual(box.x + box.width / 2, 160);
  assert.strictEqual(box.height, 12 + 4 * 2);
  assert.strictEqual(text.lines[0].text, "80");
  assert.notStrictEqual(text.paint.fill, "#000000", "contrasting ink");
  for (const node of [badges[0], box, text]) {
    assert.strictEqual(node.interactive, false);
    assert.strictEqual(node.interactionGroup, "axis");
  }
  assert.strictEqual(
    badges[1].children[0].x + badges[1].children[0].width,
    0,
    "left of the y axis line",
  );

  viz.schema.axisHoverConfig = {
    guideConfig: {stroke: "#123456", strokeDasharray: "none"},
    badgeConfig: {fill: d => (d.id === "b" ? "#ffffff" : "red"), padding: 2},
  };
  const styled = axisHoverNodes(viz, state);
  assert.strictEqual(styled.guides[0].paint.stroke, "#123456");
  assert.strictEqual(styled.guides[0].paint.strokeDasharray, undefined);
  assert.strictEqual(styled.badges[0].children[0].paint.fill, "#ffffff");
  assert.strictEqual(styled.badges[0].children[0].height, 12 + 2 * 2);

  assert.deepStrictEqual(axisHoverNodes({schema: {}}, state), {
    guides: [],
    badges: [],
  });
});

it("axisHover: resolveAxisHover badges a secondary axis in its own format", () => {
  const viz = scatter();
  const row = {id: "s", x: 30, y: undefined};
  const mark = circle(row, 60, 50);
  mark.datum = wrap(row, {y: undefined, y2: 50});
  viz._chartScene = [mark];
  viz._y2Config = {tickFormat: v => `${v} units`};
  const state = resolveAxisHover(
    viz,
    {type: "mousemove", pick: {node: mark}},
    [60, 50],
  );
  assert.deepStrictEqual(state.badges, [
    {axis: "x", at: 60, text: "30", value: 30, guide: true},
    {axis: "y2", at: 50, text: "50 units", value: 50, guide: true},
  ]);
});

/** A tick label node for `id`, right-aligned at `right` on a baseline at `y`. */
const tickLabel = (id, text, right, y) => ({
  type: "text",
  key: `${id}_0`,
  x: 0,
  y,
  lines: [{text, x: right, y: 0, width: 30}],
  font: {size: 10, anchor: "end", baseline: "alphabetic"},
  datum: {data: {id, tick: true}},
});

it("axisHover: sameTick matches a tick's value by number, date, or text", () => {
  assert.ok(sameTick("Italy", "Italy"));
  assert.ok(!sameTick("Italy", "Japan"));
  assert.ok(sameTick(60, 60));
  assert.ok(!sameTick(60, 60.5));
  assert.ok(sameTick(new Date(2020, 0, 1), new Date(2020, 0, 1)));
  assert.ok(sameTick(+new Date(2020, 0, 1), new Date(2020, 0, 1)));
  assert.ok(!sameTick(2020, "2020"), "a number never reads as text");
  assert.ok(sameTick("2020", "2020"));
  assert.ok(!sameTick(undefined, undefined));
  assert.ok(!sameTick(0, null));
});

it("axisHover: tickLabelBox finds the axis's own label for a value", () => {
  const nodes = [
    {
      type: "group",
      key: "plot-y-axis",
      transform: {x: 5, y: 0},
      children: [
        tickLabel("Japan", "Japan", 90, 20),
        {
          type: "group",
          key: "labels",
          transform: {x: 0, y: 100},
          children: [tickLabel("Italy", "Italy", 90, 20)],
        },
      ],
    },
    {
      type: "group",
      key: "plot-x-axis",
      children: [tickLabel("Italy", "Italy", 300, 20)],
    },
  ];
  assert.deepStrictEqual(tickLabelBox(nodes, "y", "Italy"), {
    x: 65,
    y: 112,
    width: 30,
    height: 10,
  });
  assert.strictEqual(tickLabelBox(nodes, "y", "Spain"), null);
  assert.strictEqual(tickLabelBox(nodes, "y2", "Italy"), null, "no y2 axis");
  assert.strictEqual(tickLabelBox(nodes, "y", undefined), null);
  const panel = [{...nodes[0], key: "p1/plot-y-axis"}];
  assert.ok(tickLabelBox(panel, "y", "Japan"), "a panel's prefixed axis");
  const plain = [
    {
      type: "group",
      key: "plot-y-axis",
      children: [{...tickLabel("Italy", "Italy", 90, 20), datum: undefined}],
    },
  ];
  assert.strictEqual(
    tickLabelBox(plain, "y", "Italy"),
    null,
    "only tick labels count",
  );
});

it("axisHover: coverLabel grows a badge over the label under it", () => {
  const box = {x: 76, y: 10, width: 30, height: 20};
  assert.strictEqual(coverLabel(box, null, 4), box);
  assert.deepStrictEqual(
    coverLabel(box, {x: 71, y: 13, width: 22, height: 12}, 4),
    {x: 67, y: 9, width: 39, height: 21},
  );
  assert.deepStrictEqual(
    coverLabel(box, {x: 80, y: 14, width: 10, height: 10}, 4),
    box,
    "a label already under the badge leaves it as is",
  );
});

it("axisHover: axisHoverNodes covers the hovered value's tick label", () => {
  const viz = scatter();
  viz._plotArea = {x: 100, y: 0, width: 200, height: 100};
  const state = {
    point: {x: 160, y: 50},
    color: "#000000",
    datum: {id: "b"},
    index: 0,
    badges: [{axis: "y", at: 50, text: "Italy", value: "Italy", guide: false}],
  };
  const axis = {
    type: "group",
    key: "plot-y-axis",
    children: [tickLabel("Italy", "Italy", 87, 54)],
  };
  const plain = axisHoverNodes(viz, state).badges[0].children[0];
  const covered = axisHoverNodes(viz, state, [axis]).badges[0].children[0];
  assert.strictEqual(covered.x + covered.width, 100, "still on the axis line");
  assert.strictEqual(covered.x, 87 - 30 - 4, "past the label's left end");
  assert.ok(covered.x < plain.x);
  assert.strictEqual(covered.y, plain.y);
  const text = axisHoverNodes(viz, state, [axis]).badges[0].children[1];
  assert.strictEqual(text.transform.x, covered.x + covered.width / 2);
});

it("axisHover: badgeBounds is the chart area in content space", () => {
  assert.strictEqual(badgeBounds({schema: {}}), null, "before layout");
  const viz = {
    schema: {width: 600, height: 400},
    _margin: {top: 10, right: 5, bottom: 20, left: 5},
    _chartTransform: {x: 5, y: 40},
  };
  assert.deepStrictEqual(badgeBounds(viz), {
    x: 0,
    y: -30,
    width: 590,
    height: 370,
  });
  delete viz._chartTransform;
  assert.deepStrictEqual(badgeBounds(viz), {
    x: 5,
    y: 10,
    width: 590,
    height: 370,
  });
});

it("axisHover: clampBox slides a box the least it takes to fit", () => {
  const bounds = {x: 0, y: -30, width: 590, height: 370};
  const box = {x: 100, y: 50, width: 30, height: 20};
  assert.deepStrictEqual(clampBox(box, bounds), box, "inside stays put");
  assert.strictEqual(clampBox(box, null), box, "no bounds");
  assert.deepStrictEqual(
    clampBox({...box, x: -6, y: -40}, bounds),
    {...box, x: 0, y: -30},
    "past the left and top",
  );
  assert.deepStrictEqual(
    clampBox({...box, x: 575, y: 335}, bounds),
    {...box, x: 560, y: 320},
    "past the right and bottom",
  );
  assert.deepStrictEqual(
    clampBox({...box, x: 10, width: 600}, bounds),
    {...box, x: 0, width: 600},
    "wider than the bounds lines up with their start",
  );
});

it("axisHover: axisHoverNodes keeps a badge inside the chart area", () => {
  const viz = scatter({width: 300, height: 140});
  viz._plotArea = {x: 20, y: 0, width: 270, height: 100};
  viz._margin = {top: 10, right: 5, bottom: 10, left: 5};
  viz._chartTransform = {x: 5, y: 10};
  const state = {
    point: {x: 290, y: 0},
    color: "#000000",
    datum: {id: "b"},
    index: 0,
    badges: [
      {axis: "x", at: 290, text: "12,345.6", guide: true},
      {axis: "y", at: 0, text: "12,345.6", guide: true},
      {axis: "y", at: 50, text: "1", guide: true},
    ],
  };
  const [x, y, short] = axisHoverNodes(viz, state).badges.map(b => [
    b.children[0],
    b.children[1],
  ]);
  const [xBox, xText] = x;
  assert.strictEqual(xBox.x + xBox.width, 290, "back from the right edge");
  assert.strictEqual(xText.transform.x, xBox.x + xBox.width / 2);
  const [yBox, yText] = y;
  assert.strictEqual(yBox.x, 0, "back from the left edge, over the plot");
  assert.ok(yBox.x + yBox.width > 20);
  assert.strictEqual(yBox.y, 0, "down from the top edge");
  assert.strictEqual(yText.transform.y, yBox.y + yBox.height / 2);
  const [shortBox] = short;
  assert.strictEqual(shortBox.x + shortBox.width, 20, "a badge with room");
  assert.strictEqual(shortBox.y + shortBox.height / 2, 50, "stays centered");
});

it("axisHover: boxesOverlap needs more than half a pixel each way", () => {
  const a = {x: 0, y: 0, width: 10, height: 10};
  assert.ok(boxesOverlap(a, {x: 5, y: 5, width: 10, height: 10}));
  assert.ok(!boxesOverlap(a, {x: 10, y: 0, width: 10, height: 10}), "touching");
  assert.ok(!boxesOverlap(a, {x: 9.6, y: 0, width: 10, height: 10}));
  assert.ok(!boxesOverlap(a, {x: 0, y: 20, width: 10, height: 10}));
});

it("axisHover: badgeRect reads a drawn badge's box", () => {
  const viz = scatter();
  const state = {
    point: {x: 160, y: 10},
    color: "#000000",
    datum: {id: "b"},
    index: 0,
    badges: [{axis: "x", at: 160, text: "80", value: 80, guide: true}],
  };
  const [badge] = axisHoverNodes(viz, state).badges;
  const [rect] = badge.children;
  assert.deepStrictEqual(badgeRect(badge), {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    key: "plot-axis-hover-badge-x",
  });
  assert.deepStrictEqual(badgeRect({type: "group", key: "b", children: []}), {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    key: "b",
  });
});

it("axisHover: hideOverlappedTicks hides the tick labels under a badge", () => {
  const label = (id, x, extra = {}) => ({
    type: "text",
    key: `${id}_0`,
    x,
    y: 0,
    lines: [{text: `${id}`, x: 0, y: 12, width: 10}],
    font: {size: 10, anchor: "start", baseline: "alphabetic"},
    datum: {data: {id, tick: true}},
    paint: {fill: "#000", opacity: 1},
    ...extra,
  });
  const xAxis = {
    type: "group",
    key: "plot-x-axis",
    transform: {x: 0, y: 100},
    children: [
      label(1, 0),
      label(2, 50),
      label(3, 100),
      {...label("Title", 50), datum: undefined},
    ],
  };
  const yAxis = {
    type: "group",
    key: "p1/plot-y-axis",
    children: [label(9, 50, {y: 100})],
  };
  const marks = {type: "group", key: "marks", children: [label(4, 50)]};
  const nodes = [marks, xAxis, yAxis];
  const badge = {x: 45, y: 100, width: 20, height: 20, key: "badge-x"};
  const out = hideOverlappedTicks(nodes, [badge]);
  const opacity = n => n.paint.opacity;
  assert.deepStrictEqual(out[1].children.map(opacity), [1, 0, 1, 1]);
  assert.deepStrictEqual(
    out[1].children.map(n => n.coveredBy),
    [undefined, "badge-x", undefined, undefined],
    "a hidden label names the badge over it",
  );
  assert.strictEqual(out[1].children[1].interactive, false);
  assert.strictEqual(out[0], marks, "only axis groups");
  assert.strictEqual(
    opacity(out[2].children[0]),
    0,
    "any axis, a panel's included",
  );
  assert.strictEqual(opacity(xAxis.children[1]), 1, "the scene isn't changed");
  assert.strictEqual(hideOverlappedTicks(nodes, []), nodes);
  assert.strictEqual(
    hideOverlappedTicks(nodes, [{x: 500, y: 500, width: 5, height: 5}])[1],
    xAxis,
    "an untouched axis keeps its node",
  );
  const turned = {
    ...xAxis,
    children: [label(1, 20, {transform: {rotate: 90, rotateAnchor: [20, 0]}})],
  };
  assert.strictEqual(
    opacity(
      hideOverlappedTicks([turned], [{x: 8, y: 102, width: 4, height: 4}])[0]
        .children[0],
    ),
    0,
    "a rotated label by its turned bounding box",
  );
});

it("axisHover: labels drawn between ticks hide, cover and count like tick labels", () => {
  const between = (id, x) => ({
    type: "text",
    key: `${id}_0`,
    x,
    y: 0,
    lines: [{text: `${id}`, x: 0, y: 12, width: 10}],
    font: {size: 10, anchor: "start", baseline: "alphabetic"},
    datum: {data: {id, tick: false}},
    paint: {fill: "#000", opacity: 1},
  });
  const axis = {
    type: "group",
    key: "plot-x-axis",
    transform: {x: 0, y: 100},
    children: [between(1.5, 0), between(2.5, 50)],
  };
  const out = hideOverlappedTicks(
    [axis],
    [{x: 45, y: 100, width: 20, height: 20, key: "badge-x"}],
  );
  assert.deepStrictEqual(
    out[0].children.map(n => n.paint.opacity),
    [1, 0],
  );
  assert.strictEqual(out[0].children[1].coveredBy, "badge-x");
  assert.deepStrictEqual(tickLabelBox([axis], "x", 2.5), {
    x: 50,
    y: 104,
    width: 10,
    height: 10,
  });
  assert.ok(!axisLacksLabels([axis], "x"));
  const untagged = {...axis, children: [{...between(3, 0), datum: {}}]};
  assert.ok(axisLacksLabels([untagged], "x"), "a text without a record");
});

it("axisHover: axisLacksLabels finds an axis drawn without tick labels", () => {
  const nodes = [
    {
      type: "group",
      key: "p1/plot-y-axis",
      children: [
        {type: "group", key: "labels", children: [tickLabel("2", "2", 9, 9)]},
      ],
    },
    {
      type: "group",
      key: "p1/plot-x-axis",
      children: [{type: "line", key: "domain", x1: 0, y1: 0, x2: 9, y2: 0}],
    },
  ];
  assert.ok(!axisLacksLabels(nodes, "y"), "a nested tick label");
  assert.ok(axisLacksLabels(nodes, "x"), "ticks without labels");
  assert.ok(!axisLacksLabels(nodes, "y2"), "no y2 axis drawn");
});
