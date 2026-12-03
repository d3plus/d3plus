import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {AreaPlot, LinePlot} from "../../index.ts";
import {
  ALIGN_MAX_REDRAWS,
  alignClusters,
  alignLinkGroup,
  alignPads,
  alignsLink,
  linkAlignPad,
  naturalSpan,
  sharedSpan,
} from "../../src/charts/viz/linkAlign.ts";

useJsdom();

/** A chart that looks drawn: a plot from `x0` to `x1` on a surface from `left` to `right`. */
function drawn(chart, {left = 0, right = 600, x0 = 50, x1 = 580} = {}) {
  chart._plotZoomBase = {
    layout: {xRange: [x0, x1], yRange: [0, 100]},
    chartTransform: {x: 0, y: 0},
    pCtx: {x2Height: 0},
  };
  chart._select = {
    node: () => ({
      getBoundingClientRect: () => ({left, right, width: right - left}),
    }),
  };
  chart.renders = 0;
  chart.render = () => {
    chart.renders++;
    return chart;
  };
  return chart;
}

const tick = () => new Promise(resolve => setTimeout(resolve, 5));

it("alignsLink: charts sharing zoom, unless align: false, zoom is off, they're small multiples, or a Dashboard draws them", () => {
  assert.strictEqual(alignsLink(new LinePlot().link("al-u1")), true);
  assert.strictEqual(
    alignsLink(new AreaPlot().link({group: "al-u1", zoom: "overview"})),
    true,
    "an overview too",
  );
  assert.strictEqual(
    alignsLink(new LinePlot().link({group: "al-u1", align: false})),
    false,
  );
  assert.strictEqual(
    alignsLink(new LinePlot().link({group: "al-u1", zoom: false})),
    false,
  );
  assert.strictEqual(
    alignsLink(new LinePlot().link("al-u1").zoom(false)),
    false,
  );
  assert.strictEqual(
    alignsLink(new LinePlot().link("al-u1").facet("id")),
    false,
  );
  const inDashboard = new LinePlot().link("al-u1");
  inDashboard._inDashboard = true;
  assert.strictEqual(alignsLink(inDashboard), false, "drawn by a Dashboard");
  assert.strictEqual(alignsLink(new LinePlot()), false, "unlinked");
});

it("linkAlignPad: the chart's padding while it aligns, recorded as drawn; none otherwise", () => {
  const chart = new LinePlot().link("al-u2");
  assert.deepStrictEqual(linkAlignPad(chart), {left: 0, right: 0});
  chart._linkAlign = {left: 12, right: 3};
  assert.deepStrictEqual(linkAlignPad(chart), {left: 12, right: 3});
  assert.deepStrictEqual(chart._linkAlignDrawn, {left: 12, right: 3});
  chart.link({group: "al-u2", align: false});
  assert.deepStrictEqual(linkAlignPad(chart), {left: 0, right: 0});
});

it("naturalSpan: the page-space plot without the padding it drew with; null when not drawn or not aligning", () => {
  const chart = new LinePlot().link("al-u3");
  assert.strictEqual(naturalSpan(chart), null, "not drawn");
  drawn(chart, {left: 100, right: 700, x0: 60, x1: 580});
  assert.deepStrictEqual(naturalSpan(chart), {
    box: [100, 700],
    span: [160, 680],
  });
  chart._linkAlignDrawn = {left: 20, right: 10};
  chart._linkAlign = {left: 99, right: 99};
  assert.deepStrictEqual(
    naturalSpan(chart).span,
    [140, 690],
    "the padding it drew with, not one waiting on a redraw",
  );
  chart._yTime = true;
  assert.strictEqual(naturalSpan(chart), null, "time running down y");
  chart._xTime = true;
  assert.ok(naturalSpan(chart));
  chart.link({group: "al-u3", align: false});
  assert.strictEqual(naturalSpan(chart), null);
});

it("alignClusters: groups boxes that overlap horizontally, directly or through another", () => {
  const box = (a, b) => ({box: [a, b]});
  const [one, two, three, four] = [
    box(0, 100),
    box(500, 600),
    box(80, 200),
    box(190, 300),
  ];
  assert.deepStrictEqual(alignClusters([one, two, three, four]), [
    [one, three, four],
    [two],
  ]);
  assert.deepStrictEqual(
    alignClusters([box(0, 100), box(100, 200)]).length,
    2,
    "touching isn't overlapping",
  );
  assert.deepStrictEqual(alignClusters([]), []);
});

it("sharedSpan: the rightmost left edge to the leftmost right edge", () => {
  assert.deepStrictEqual(
    sharedSpan([
      [50, 600],
      [120, 590],
      [10, 620],
    ]),
    [120, 590],
  );
});

it("alignPads: each chart pads to the shared span; a chart alone takes none", () => {
  assert.deepStrictEqual(
    alignPads([
      {box: [0, 640], span: [150, 620]},
      {box: [0, 640], span: [42.04, 630]},
    ]),
    [
      {left: 0, right: 0},
      {left: 108, right: 10},
    ],
  );
  assert.deepStrictEqual(alignPads([{box: [0, 1], span: [5, 9]}]), [
    {left: 0, right: 0},
  ]);
});

it("alignLinkGroup: pads and redraws the charts that need it, once each, and stops", async () => {
  const wide = drawn(new LinePlot().link("al-u4"), {x0: 150, x1: 620});
  const bare = drawn(new AreaPlot().link({group: "al-u4", zoom: "overview"}), {
    x0: 42,
    x1: 630,
  });
  alignLinkGroup(bare);
  assert.deepStrictEqual(bare._linkAlign, {left: 108, right: 10});
  assert.strictEqual(wide._linkAlign, undefined, "the widest takes none");
  await tick();
  assert.strictEqual(bare.renders, 1, "redrawn once");
  assert.strictEqual(wide.renders, 0);
  // The redraw lands: its plot now sits on the shared span, and nothing moves.
  bare._linkAlignDrawn = bare._linkAlign;
  bare._plotZoomBase.layout.xRange = [150, 620];
  alignLinkGroup(bare);
  await tick();
  assert.strictEqual(bare.renders, 1, "settled");
  assert.strictEqual(bare._linkAlignRuns, 1);
  wide.link(false);
  bare.link(false);
});

it("alignLinkGroup: a chart whose span keeps moving stops after ALIGN_MAX_REDRAWS redraws in a row", async () => {
  const wide = drawn(new LinePlot().link("al-u5"), {x0: 150, x1: 620});
  const bare = drawn(new LinePlot().link("al-u5"), {x0: 40, x1: 630});
  for (let i = 0; i <= ALIGN_MAX_REDRAWS; i++) {
    // Each redraw, its axis grows a little: its natural span keeps moving.
    wide._plotZoomBase.layout.xRange = [150 + i * 5, 620];
    alignLinkGroup(bare);
    await tick();
  }
  assert.strictEqual(bare.renders, ALIGN_MAX_REDRAWS);
  bare._linkAlignRedraw = false;
  alignLinkGroup(bare);
  assert.strictEqual(
    bare._linkAlignRuns,
    1,
    "a draw of its own starts the count over, asking for one more",
  );
  wide.link(false);
  bare.link(false);
});
