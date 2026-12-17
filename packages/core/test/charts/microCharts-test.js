import {describe, it} from "vitest";
import assert from "assert";
import {
  barMarks,
  boxStats,
  distributionMarks,
  distributionType,
  sparklineMarks,
} from "../../src/charts/nested/microCharts.ts";
import {
  microSvg,
  nodeMarkup,
  paintAttrs,
} from "../../src/charts/nested/microMarkup.ts";

const box = {x: 10, y: 20, width: 100, height: 40};

describe("sparklineMarks", () => {
  const points = [
    {value: 1},
    {value: 3, current: true},
    {value: 2, current: true},
  ];

  it("draws a line with a dot on the last current point", () => {
    const nodes = sparklineMarks(
      points,
      box,
      "line",
      "red",
      "s",
      {index: 2},
      "white",
    );
    assert.deepStrictEqual(
      nodes.map(n => n.type),
      ["line", "circle"],
    );
    const [line, dot] = nodes;
    assert.strictEqual(line.points.length, 3);
    assert.strictEqual(line.paint.stroke, "red");
    assert.strictEqual(dot.cx, line.points[2][0]);
    assert.strictEqual(dot.paint.stroke, "white");
    assert.ok(nodes.every(n => n.interactive === false && n.index === 2));
    assert.ok(
      line.points.every(([x, y]) => x >= 10 && x <= 110 && y >= 20 && y <= 60),
    );
  });

  it("puts a faint area under the line for area", () => {
    const nodes = sparklineMarks(points, box, "area", "red", "s", {}, "white");
    assert.strictEqual(nodes[0].type, "area");
    assert.strictEqual(nodes[0].paint.opacity, 0.15);
    assert.ok(nodes[0].baseline.every(([, y]) => y === 60));
  });

  it("draws a bar per point, past ones faded", () => {
    const nodes = sparklineMarks(points, box, "bar", "red", "s", {}, "white");
    assert.strictEqual(nodes.length, 3);
    assert.deepStrictEqual(
      nodes.map(n => n.paint.opacity),
      [0.4, 1, 1],
    );
  });

  it("draws nothing for fewer than two finite points", () => {
    assert.deepStrictEqual(
      sparklineMarks(
        [{value: 1}, {value: NaN}],
        box,
        "line",
        "red",
        "s",
        {},
        "white",
      ),
      [],
    );
  });
});

describe("barMarks", () => {
  it("draws from zero along the domain", () => {
    const [bar] = barMarks(50, [0, 100], box, "blue", "b", {});
    assert.strictEqual(bar.x, 10);
    assert.strictEqual(bar.width, 50);
    assert.strictEqual(bar.height, 40);
  });

  it("draws a negative value leftward of zero", () => {
    const [bar] = barMarks(-50, [-100, 100], box, "blue", "b", {});
    assert.strictEqual(bar.x, 35);
    assert.strictEqual(bar.width, 25);
  });

  it("draws nothing for a value that isn't a number", () => {
    assert.deepStrictEqual(barMarks(NaN, [0, 1], box, "blue", "b", {}), []);
  });
});

describe("boxStats", () => {
  it("reads the five-number summary", () => {
    assert.deepStrictEqual(boxStats([5, 1, 3, 2, 4, NaN]), {
      min: 1,
      q1: 2,
      median: 3,
      q3: 4,
      max: 5,
    });
  });

  it("is undefined without values", () => {
    assert.strictEqual(boxStats([NaN]), undefined);
  });
});

describe("distributionType", () => {
  it("reads strip, else box", () => {
    assert.strictEqual(distributionType("strip"), "strip");
    assert.strictEqual(distributionType("violin"), "box");
    assert.strictEqual(distributionType(undefined), "box");
  });
});

describe("distributionMarks", () => {
  it("draws a whisker, box, and median", () => {
    const nodes = distributionMarks(
      [0, 25, 50, 75, 100],
      [0, 100],
      box,
      "box",
      "red",
      "g",
      {},
    );
    assert.deepStrictEqual(
      nodes.map(n => n.key),
      ["g-whisker", "g-box", "g-median"],
    );
    assert.strictEqual(nodes[1].x, 35);
    assert.strictEqual(nodes[1].width, 50);
    assert.strictEqual(nodes[2].points[0][0], 60);
  });

  it("draws a tick per value as a strip", () => {
    const nodes = distributionMarks(
      [0, 100, NaN],
      [0, 100],
      box,
      "strip",
      "red",
      "g",
      {},
    );
    assert.deepStrictEqual(
      nodes.map(n => n.points[0][0]),
      [10, 110],
    );
  });

  it("centers values on a domain with no span", () => {
    const nodes = distributionMarks([3], [3, 3], box, "strip", "red", "g", {});
    assert.strictEqual(nodes[0].points[0][0], 60);
  });

  it("draws nothing without values", () => {
    assert.deepStrictEqual(
      distributionMarks([], [0, 1], box, "box", "red", "g", {}),
      [],
    );
  });
});

describe("microMarkup", () => {
  it("writes paint as presentation attributes", () => {
    assert.strictEqual(
      paintAttrs({
        fill: 'a"b',
        fillOpacity: 0.5,
        stroke: "red",
        strokeWidth: 2,
        opacity: 0.333,
      }),
      ' fill="a&quot;b" fill-opacity="0.5" stroke="red" stroke-width="2" opacity="0.33"',
    );
    assert.strictEqual(paintAttrs(undefined), "");
  });

  it("writes rects, circles, lines, and areas", () => {
    assert.strictEqual(
      nodeMarkup({
        type: "rect",
        key: "r",
        x: 1,
        y: 2,
        width: 3,
        height: -4,
        paint: {fill: "red"},
      }),
      '<rect x="1" y="2" width="3" height="0" fill="red"/>',
    );
    assert.strictEqual(
      nodeMarkup({type: "circle", key: "c", cx: 1, cy: 2, r: 3}),
      '<circle cx="1" cy="2" r="3"/>',
    );
    const line = nodeMarkup({
      type: "line",
      key: "l",
      points: [
        [0, 0],
        [1, 1],
      ],
      paint: {fill: "none", stroke: "red"},
    });
    assert.ok(
      line.startsWith('<polyline points="0,0 1,1" fill="none" stroke="red"'),
    );
    assert.strictEqual(
      nodeMarkup({type: "line", key: "l", points: [[0, 0]]}),
      "",
    );
    assert.strictEqual(
      nodeMarkup({
        type: "area",
        key: "a",
        topline: [
          [0, 0],
          [1, 1],
        ],
        baseline: [
          [0, 5],
          [1, 5],
        ],
      }),
      '<polygon points="0,0 1,1 1,5 0,5"/>',
    );
    assert.strictEqual(nodeMarkup({type: "group", key: "g", children: []}), "");
  });

  it("wraps nodes in a hidden inline svg", () => {
    const svg = microSvg(
      [{type: "circle", key: "c", cx: 1, cy: 1, r: 1}],
      20,
      10,
    );
    assert.ok(svg.startsWith("<svg"));
    assert.ok(svg.includes('width="20" height="10"'));
    assert.ok(svg.includes('aria-hidden="true"'));
    assert.ok(svg.includes("<circle"));
  });
});
