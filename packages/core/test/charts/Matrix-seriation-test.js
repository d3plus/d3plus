import {describe, it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {
  branchPath,
  DENDROGRAM_DEFAULTS,
  dendrogramBranches,
  dendrogramConfig,
  dendrogramNode,
  dendrogramRoom,
  matrixCellValue,
  matrixLocaleCompare,
  matrixOrder,
  matrixVectors,
  showsDendrogram,
} from "../../internal.ts";
import accessor from "../../src/utils/accessor.ts";
import {fieldAccessor} from "../../src/utils/fieldAccessor.ts";

useJsdom();

/** A stand-in viz holding what the seriation helpers read. */
const fake = (schema = {}, rest = {}) => ({
  schema: {
    row: accessor("row"),
    column: accessor("column"),
    dendrogram: true,
    dendrogramConfig: {},
    ...schema,
  },
  ...rest,
});

/** Rows of a small matrix: a, c alike; b unlike both. */
const rows = [
  {row: "a", column: "x", v: 1},
  {row: "a", column: "y", v: 9},
  {row: "b", column: "x", v: 9},
  {row: "b", column: "y", v: 1},
  {row: "c", column: "x", v: 2},
  {row: "c", column: "y", v: 8},
];

describe("matrixCellValue", () => {
  it("reads the colorScale value first", () => {
    const value = matrixCellValue(
      fake({colorScale: d => d.v}, {_size: fieldAccessor("s")}),
    );
    assert.strictEqual(value({v: 3, s: 7}, 0), 3);
  });

  it("falls back to size, then to 1 for every cell", () => {
    assert.strictEqual(
      matrixCellValue(fake({}, {_size: fieldAccessor("s")}))({s: 7}, 0),
      7,
    );
    assert.strictEqual(matrixCellValue(fake())({}, 0), 1);
  });

  it("counts non-numbers and pairs as missing", () => {
    const value = matrixCellValue(fake({colorScale: d => d.v}));
    assert.ok(Number.isNaN(value({v: "n/a"}, 0)));
    assert.ok(Number.isNaN(value({v: null}, 0)));
    assert.ok(Number.isNaN(value({v: [1, 2]}, 0)));
  });
});

describe("matrixVectors", () => {
  it("builds one vector per value, summing a cell's rows", () => {
    const viz = fake({colorScale: d => d.v});
    const data = [...rows, {row: "a", column: "x", v: 4}];
    assert.deepStrictEqual(
      matrixVectors(viz, data, "row", ["a", "b"], ["x", "y"]),
      [
        [5, 9],
        [9, 1],
      ],
    );
  });

  it("leaves a cell without a value as NaN, and reads columns too", () => {
    const viz = fake({colorScale: d => d.v});
    const vectors = matrixVectors(
      viz,
      rows.slice(1),
      "column",
      ["x", "y"],
      ["a", "b", "c"],
    );
    assert.ok(Number.isNaN(vectors[0][0]));
    assert.deepStrictEqual(vectors[1], [9, 1, 8]);
  });
});

describe("matrixOrder", () => {
  const viz = fake({colorScale: d => d.v});

  it("runs a comparator", () => {
    const desc = (a, b) => matrixLocaleCompare(b, a);
    assert.deepStrictEqual(
      matrixOrder(viz, rows, "row", ["a", "b", "c"], ["x", "y"], desc).values,
      ["c", "b", "a"],
    );
  });

  it("orders by total, largest first, ties by name", () => {
    const data = [...rows, {row: "b", column: "y", v: 2}];
    assert.deepStrictEqual(
      matrixOrder(viz, data, "row", ["c", "b", "a"], ["x", "y"], "total")
        .values,
      ["b", "a", "c"],
    );
  });

  it("clusters, keeping alike values together, and returns the tree", () => {
    const order = matrixOrder(
      viz,
      rows,
      "row",
      ["b", "a", "c"],
      ["x", "y"],
      "cluster",
    );
    assert.strictEqual(order.values.length, 3);
    // b, the odd one out, sits at an end.
    assert.notStrictEqual(order.values[1], "b");
    assert.deepStrictEqual(order.input, ["a", "b", "c"]);
    assert.strictEqual(order.tree.size, 3);
  });

  it("orders by name for anything else", () => {
    assert.deepStrictEqual(
      matrixOrder(viz, rows, "row", ["c", "a", "b"], ["x"], "bogus").values,
      ["a", "b", "c"],
    );
  });

  it("does not reorder the list it is given", () => {
    const list = ["c", "a", "b"];
    matrixOrder(viz, rows, "row", list, ["x"], matrixLocaleCompare);
    assert.deepStrictEqual(list, ["c", "a", "b"]);
  });
});

describe("dendrogram geometry", () => {
  // ((0, 1) at 1, 2) at 4
  const tree = {
    height: 4,
    size: 3,
    children: [
      {
        height: 1,
        size: 2,
        children: [
          {index: 0, height: 0, size: 1},
          {index: 1, height: 0, size: 1},
        ],
      },
      {index: 2, height: 0, size: 1},
    ],
  };

  it("dendrogramBranches places each merge by its height", () => {
    const branches = dendrogramBranches(tree, k => k * 10);
    assert.strictEqual(branches.length, 2);
    const [inner, outer] = branches;
    assert.deepStrictEqual(inner.along, [0, 10]);
    assert.deepStrictEqual(inner.across, [1, 1]);
    assert.strictEqual(inner.at, 0.75);
    assert.deepStrictEqual(outer.along, [5, 20]);
    assert.deepStrictEqual(outer.across, [0.75, 1]);
    assert.strictEqual(outer.at, 0);
  });

  it("dendrogramBranches spaces levels evenly when every height is 0", () => {
    const flat = {
      height: 0,
      size: 2,
      children: [
        {index: 0, height: 0, size: 1},
        {index: 1, height: 0, size: 1},
      ],
    };
    const [branch] = dendrogramBranches(flat, k => k);
    assert.strictEqual(branch.at, 0);
    assert.deepStrictEqual(branch.across, [1, 1]);
  });

  it("branchPath draws an elbow for rows and for columns", () => {
    const branch = {along: [0, 10], across: [1, 1], at: 0.5};
    assert.strictEqual(branchPath(branch, "row", 5, 20), "M25,0H15V10H25");
    assert.strictEqual(branchPath(branch, "column", 0, 20), "M0,20V10H10V20");
  });
});

describe("dendrogram config", () => {
  const order = {values: ["a", "b"], input: ["a", "b"], tree: {children: []}};

  it("dendrogramConfig merges over the defaults", () => {
    assert.deepStrictEqual(
      dendrogramConfig(fake({dendrogramConfig: {size: 30}})),
      {...DENDROGRAM_DEFAULTS, size: 30},
    );
  });

  it("showsDendrogram follows `dendrogram` and needs a clustered order", () => {
    assert.strictEqual(showsDendrogram(fake(), "row", order), true);
    assert.strictEqual(
      showsDendrogram(fake({dendrogram: "column"}), "row", order),
      false,
    );
    assert.strictEqual(
      showsDendrogram(fake({dendrogram: "row"}), "row", order),
      true,
    );
    assert.strictEqual(
      showsDendrogram(fake({dendrogram: false}), "row", order),
      false,
    );
    assert.strictEqual(
      showsDendrogram(fake(), "row", {values: ["a", "b"]}),
      false,
    );
  });

  it("dendrogramRoom claims its size and padding", () => {
    assert.strictEqual(dendrogramRoom(fake(), "row", order), 64);
    assert.strictEqual(
      dendrogramRoom(fake({dendrogram: false}), "row", order),
      0,
    );
  });

  it("dendrogramNode draws one inert path per merge", () => {
    const viz = fake({dendrogramConfig: {stroke: "red"}});
    const node = dendrogramNode(
      viz,
      "row",
      {
        values: ["p", "q"],
        input: ["p", "q"],
        tree: {
          height: 2,
          size: 2,
          children: [
            {index: 0, height: 0, size: 1},
            {index: 1, height: 0, size: 1},
          ],
        },
      },
      v => (v === "p" ? 10 : 30),
      0,
    );
    assert.strictEqual(node.key, "matrix-row-dendrogram");
    assert.strictEqual(node.interactive, false);
    assert.strictEqual(node.children.length, 1);
    assert.strictEqual(node.children[0].d, "M60,10H0V30H60");
    assert.strictEqual(node.children[0].paint.stroke, "red");
    assert.strictEqual(dendrogramNode(viz, "row", {values: []}), null);
  });
});
