import assert from "node:assert";
import {it} from "vitest";

import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../index.ts";
import {
  applyNetworkLayout,
  focusStem,
  makeStemDatum,
  runStages,
  sharedStretches,
  stemFocusId,
  stemHighlight,
  stemHitPaths,
  stemLinks,
  stemTooltip,
  stemTooltipConfig,
  trimPieces,
} from "../../internal.ts";

useJsdom();

/**
    The stretches routed links share answer the pointer for every link on
    them: hovered, they light those links, and their tooltip lists them.
*/

it("sharedStretches: overlapping square runs, split where the routes on them change", () => {
  const stretches = sharedStretches([
    [
      [0, 0],
      [0, 50],
      [40, 50],
    ],
    [
      [0, 0],
      [0, 80],
    ],
    [
      [0, 30],
      [0, 80],
    ],
    [
      [100, 0],
      [100, 10],
    ],
  ]);
  const byEdges = Object.fromEntries(
    stretches.map(s => [s.edges.join(","), s.pieces]),
  );
  assert.deepStrictEqual(Object.keys(byEdges).sort(), ["0,1", "0,1,2", "1,2"]);
  assert.deepStrictEqual(byEdges["0,1"], [
    [
      [0, 0],
      [0, 30],
    ],
  ]);
  assert.deepStrictEqual(byEdges["0,1,2"], [
    [
      [0, 30],
      [0, 50],
    ],
  ]);
  assert.deepStrictEqual(byEdges["1,2"], [
    [
      [0, 50],
      [0, 80],
    ],
  ]);
  // Corners rounded alike share their chords.
  const corner = [
    [0, 0],
    [3, 4],
    [8, 8],
  ];
  const shared = sharedStretches([corner, [...corner].reverse()]);
  assert.strictEqual(shared.length, 1);
  assert.strictEqual(shared[0].pieces.length, 2);
  // Runs that only touch end to end share nothing.
  assert.deepStrictEqual(
    sharedStretches([
      [
        [0, 0],
        [0, 10],
      ],
      [
        [0, 10],
        [0, 20],
      ],
    ]),
    [],
  );
});

it("trimPieces: leaves out what lies inside the boxes", () => {
  const box = {x: 0, y: 0, dx: 10, dy: 10};
  assert.deepStrictEqual(
    trimPieces(
      [
        [
          [0, 0],
          [0, 50],
        ],
      ],
      [box],
    ),
    [
      [
        [0, 10],
        [0, 50],
      ],
    ],
  );
  // A run through a box splits in two; one wholly inside goes.
  assert.deepStrictEqual(
    trimPieces(
      [
        [
          [-30, 0],
          [30, 0],
        ],
        [
          [-5, 2],
          [5, 2],
        ],
      ],
      [box],
    ),
    [
      [
        [-30, 0],
        [-10, 0],
      ],
      [
        [10, 0],
        [30, 0],
      ],
    ],
  );
  // A run beside the box is kept; a chord with an end inside goes.
  assert.deepStrictEqual(
    trimPieces(
      [
        [
          [20, -30],
          [20, 30],
        ],
        [
          [5, 5],
          [15, 15],
        ],
      ],
      [box],
    ),
    [
      [
        [20, -30],
        [20, 30],
      ],
    ],
  );
});

it("makeStemDatum: a datum standing for its links", () => {
  const links = [{a: 1}, {b: 2}];
  const d = makeStemDatum(links);
  assert.deepStrictEqual(stemLinks(d), links);
  assert.strictEqual(stemLinks({}), undefined);
  assert.strictEqual(stemLinks(undefined), undefined);
});

/** A hierarchical Network laid out: a fans out to b, c and d; b and c reach e. */
function laidOut(config = {}) {
  const chart = new Network().config({
    links: [
      {source: "a", target: "b", w: 1},
      {source: "a", target: "c", w: 3},
      {source: "a", target: "d", w: 2},
      {source: "b", target: "e", w: 1},
      {source: "c", target: "e", w: 1},
    ],
    layout: "hierarchical",
    linkStyle: "orthogonal",
    height: 400,
    width: 600,
    ...config,
  });
  chart._preDraw();
  chart._margin = {top: 0, right: 0, bottom: 0, left: 0};
  chart._padding = {top: 0, right: 0, bottom: 0, left: 0};
  runStages({viz: chart}, [applyNetworkLayout]);
  return chart;
}

const ids = links => links.map(l => `${l.source.id}${l.target.id}`).sort();
const stemFrom = (chart, id) =>
  chart.ctx.networkStems
    .filter(s => s.links.every(l => l.source.id === id))
    .sort((p, q) => q.links.length - p.links.length)[0];

it("routeHierarchicalLinks: keeps the stretches links share, clear of their nodes", () => {
  const chart = laidOut();
  const stems = chart.ctx.networkStems;
  assert.ok(stems.length > 0);
  const fan = stemFrom(chart, "a");
  assert.deepStrictEqual(ids(fan.links), ["ab", "ac", "ad"]);
  assert.deepStrictEqual(
    ids(stemLinks(fan.datum).map(d => ({source: d.source, target: d.target}))),
    ["ab", "ac", "ad"],
  );
  const a = fan.links[0].source;
  for (const [p, q] of fan.pieces)
    for (const [x, y] of [p, q])
      assert.ok(
        Math.abs(x - a.x) >= a.r - 1e-6 || Math.abs(y - a.y) >= a.r - 1e-6,
      );
  // The fan-in to e shares its stem too.
  assert.ok(
    stems.some(
      s => s.links.every(l => l.target.id === "e") && s.links.length === 2,
    ),
  );
  // Other layouts keep none, and neither do links drawn on their own.
  assert.strictEqual(laidOut({layout: "force"}).ctx.networkStems, undefined);
  assert.strictEqual(
    laidOut({linkStyle: "spline"}).ctx.networkStems,
    undefined,
  );
  assert.strictEqual(
    laidOut({linkStyle: "straight"}).ctx.networkStems,
    undefined,
  );
  assert.ok(laidOut({linkStyle: "step"}).ctx.networkStems.length > 0);
});

it("stemHighlight: the stretch's links and their ends", () => {
  const chart = laidOut();
  const fan = stemFrom(chart, "a");
  const lit = stemHighlight(chart, fan.datum, d => d.id);
  const all = chart.ctx.networkCtx.links;
  assert.deepStrictEqual(ids(all.filter(l => lit(l.datum, 0))), [
    "ab",
    "ac",
    "ad",
  ]);
  for (const id of ["a", "b", "c", "d"]) assert.ok(lit({id}, 0), id);
  assert.ok(!lit({id: "e"}, 0));
});

it("stemTooltip: titled by the shared end, a row per link", () => {
  const chart = laidOut({arrows: true, linkSize: d => d.w});
  const fan = stemFrom(chart, "a");
  const out = stemTooltip(chart, fan.datum);
  assert.strictEqual(out.title, "a");
  // Strongest first, each with its value as the links differ in value.
  assert.deepStrictEqual(out.rows, [
    ["→ c", "3"],
    ["→ d", "2"],
    ["→ b", "1"],
  ]);
  const into = chart.ctx.networkStems.find(s =>
    s.links.every(l => l.target.id === "e"),
  );
  const rows = stemTooltip(chart, into.datum);
  assert.strictEqual(rows.title, "e");
  assert.ok(rows.rows.every(([r]) => r.startsWith("←")));
  // Links that share neither end list both.
  const mixed = makeStemDatum(
    chart.ctx.networkCtx.links
      .filter(l => ["ab", "be"].includes(`${l.source.id}${l.target.id}`))
      .map(l => l.datum),
  );
  const both = stemTooltip(chart, mixed);
  assert.strictEqual(both.title, "Connections");
  assert.deepStrictEqual(
    both.rows.map(([r]) => r),
    ["a → b", "b → e"],
  );
});

it("stemTooltipConfig: a stretch's title and rows, else the base config's", () => {
  const chart = laidOut();
  const fan = stemFrom(chart, "a");
  const config = stemTooltipConfig(
    {title: () => "base", tbody: () => [["x", "1"]], footer: "f"},
    chart,
  );
  assert.strictEqual(config.title(fan.datum, 0), "a");
  assert.strictEqual(config.tbody(fan.datum, 0).length, 3);
  assert.strictEqual(config.title({id: "a"}, 0), "base");
  assert.deepStrictEqual(config.tbody({id: "a"}, 0), [["x", "1"]]);
  assert.strictEqual(config.footer, "f");
});

it("stemFocusId and stemHitPaths: one hit path per stretch, skipped by the keyboard", () => {
  const chart = laidOut();
  const fan = stemFrom(chart, "a");
  assert.match(stemFocusId(fan.datum), /^stem:\d+,\d+,\d+$/);
  const [hit] = stemHitPaths([{...fan, strokeWidth: 2}]);
  assert.strictEqual(hit.type, "path");
  assert.ok(hit.key.endsWith("::hit"));
  assert.strictEqual(hit.datum, fan.datum);
  assert.strictEqual(hit.paint.stroke, "transparent");
  assert.strictEqual(hit.paint.strokeWidth, 8);
  assert.strictEqual(hit.interactionGroup, "stem");
  assert.strictEqual(hit.aboveRaised, true);
  assert.match(hit.d, /^M[\d.-]+,[\d.-]+L/);
  // Wide links widen it.
  assert.strictEqual(
    stemHitPaths([{...fan, strokeWidth: 10}])[0].paint.strokeWidth,
    14,
  );
});

it("focusStem: lights the stretch's links, and clears on a second click", () => {
  const chart = laidOut();
  const fan = stemFrom(chart, "a");
  const calls = [];
  chart.active = p => (calls.push(p), chart);
  chart.hover = () => chart;
  focusStem(chart, fan.datum, {nodeKey: d => d.id});
  assert.strictEqual(chart._focus, stemFocusId(fan.datum));
  const lit = calls.at(-1);
  assert.deepStrictEqual(
    ids(chart.ctx.networkCtx.links.filter(l => lit(l.datum, 0))),
    ["ab", "ac", "ad"],
  );
  focusStem(chart, fan.datum, {nodeKey: d => d.id});
  assert.strictEqual(chart._focus, undefined);
  assert.strictEqual(calls.at(-1), false);
});
