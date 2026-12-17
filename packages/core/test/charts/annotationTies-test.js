import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../index.ts";
import {
  annotationTies,
  stampAnnotationTies,
} from "../../src/charts/features/annotationTies.ts";
import {
  anchorJobs,
  placeholderGroup,
} from "../../src/charts/features/annotationDeferred.ts";
import {applyInteractionOpacity} from "../../src/charts/viz/interactionOpacity.ts";

useJsdom();

// Annotations fade with the marks they are about.

const wrap = (row, i = 0) => ({__d3plus__: true, data: row, i, id: row.id});

/** A chart with three circles: "a", and two points of series "s" at x 0, 9 and 10. */
const chart = () => {
  const viz = new Network();
  viz._id = d => d.id;
  return viz;
};
const circle = (row, cx, i = 0) => ({
  type: "circle",
  key: `${row.id}-${cx}`,
  cx,
  cy: 0,
  r: 2,
  datum: wrap(row, i),
});
const s0 = {id: "s", x: 0},
  s9 = {id: "s", x: 9},
  s10 = {id: "s", x: 10},
  a = {id: "a"};
const marks = [
  circle(a, 50),
  circle(s0, 0, 1),
  circle(s9, 9, 2),
  circle(s10, 10, 3),
];

it("annotationTies: a callout row follows its anchor mark; an enclosure every mark it takes in", () => {
  const job = (annotation, key) => ({annotation, key});
  const ties = annotationTies(
    chart(),
    [
      job(
        {
          shape: "Callout",
          data: [{id: "s"}, {x: 1, y: 1}, {id: "gone"}, {id: "a"}],
        },
        "c",
      ),
      job({shape: "Enclose", ids: ["a", "s"]}, "e"),
      job({shape: "Enclose", ids: ["gone"]}, "none"),
    ],
    marks,
  );
  assert.deepStrictEqual(
    ties.map(t => [t.prefix, t.rows.map(r => r.row)]),
    [
      ["c-0", [s10]],
      ["c-3", [a]],
      ["e", [a, s0, s9, s10]],
    ],
    "the series callout follows its last point",
  );
});

it("annotationTies: a filter-picked callout row follows the mark it was picked for", () => {
  const viz = chart();
  const jobs = [
    {
      annotation: {shape: "Callout", filter: d => d.x <= 9, label: "Early"},
      key: "f",
      body: placeholderGroup("f"),
      labels: placeholderGroup("f-labels"),
    },
  ];
  anchorJobs(viz, jobs, {
    marks,
    frame: {plot: {x0: 0, y0: 0, x1: 100, y1: 100}, axes: {}},
  });
  const ties = annotationTies(viz, jobs, marks);
  assert.deepStrictEqual(
    ties.map(t => [t.prefix, t.rows.map(r => r.row)]),
    [["f-0", [s9]]],
    "once for the series, at the last point the filter keeps",
  );
});

it("stampAnnotationTies: each node takes its tie's rows, by key prefix", () => {
  const text = key => ({type: "text", key, x: 0, y: 0, lines: [], font: {}});
  const nodes = [
    {
      type: "group",
      key: "c",
      children: [
        text("c-0-box"),
        text("c-1-box"),
        text("c-10-box"),
        text("e-label"),
      ],
    },
  ];
  const ties = [
    {prefix: "c-1", rows: [{row: a, i: 0}]},
    {prefix: "e", rows: [{row: s0, i: 1}]},
  ];
  stampAnnotationTies(nodes, ties);
  assert.deepStrictEqual(
    nodes[0].children.map(n => n.fadeWith?.[0].row ?? null),
    [null, a, null, s0],
  );
  assert.ok(!nodes[0].fadeWith, "groups are left alone");
});

it("applyInteractionOpacity: an annotation node fades unless a mark it is about is lit", () => {
  const viz = chart();
  const text = (key, rows) => ({
    type: "text",
    key,
    x: 0,
    y: 0,
    lines: [],
    font: {},
    paint: {fill: "#000"},
    fadeWith: rows,
  });
  const nodes = [
    text("callout", [{row: s10, i: 3}]),
    text("enclosure", [
      {row: a, i: 0},
      {row: s9, i: 2},
    ]),
    {
      type: "text",
      key: "free",
      x: 0,
      y: 0,
      lines: [],
      font: {},
      paint: {fill: "#000"},
    },
  ];
  const opacity = () =>
    applyInteractionOpacity(nodes, viz).map(n => n.paint.opacity ?? 1);
  assert.deepStrictEqual(opacity(), [1, 1, 1], "nothing active");
  viz._active = d => d === a;
  assert.deepStrictEqual(opacity(), [0.25, 1, 1], "a lit: the enclosure stays");
  viz._active = d => d === s0;
  assert.deepStrictEqual(
    opacity(),
    [0.25, 0.25, 1],
    "another point of the series is not the callout's anchor",
  );
  viz._active = d => d === s10;
  assert.deepStrictEqual(opacity(), [1, 0.25, 1]);
  viz._active = d => d === s9;
  assert.deepStrictEqual(opacity(), [0.25, 1, 1]);
  viz._active = undefined;
  viz._highlight = d => d === s0;
  const [grayed] = applyInteractionOpacity(nodes, viz);
  assert.notStrictEqual(grayed.paint.fill, "#000", "grayed on highlight");
});
