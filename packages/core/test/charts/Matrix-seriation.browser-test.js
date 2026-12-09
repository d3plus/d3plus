import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    Matrix seriation in Chromium on both backends: `"cluster"` rows and
    columns draw dendrograms that claim the margin beside their labels,
    `"total"` orders by sum, and `dendrogram: false` hides the trees.
*/

const box = "<div id='viz' style='width:600px;height:400px'></div>";

/** Two alike row pairs (r1/r3, r2/r4) over three columns. */
const data = [];
["r1", "r2", "r3", "r4"].forEach((row, a) =>
  ["c1", "c2", "c3"].forEach((column, b) =>
    data.push({row, column, v: (a % 2) * 6 + b * (a % 2 ? -1 : 1)}),
  ),
);

const draw = async (config, renderer) =>
  render(
    box,
    ({config, renderer}) =>
      new Promise(resolve => {
        const viz = new window.d3plus.Matrix()
          .select("#viz")
          .duration(0)
          .renderer(renderer)
          .config({groupBy: ["row", "column"], colorScale: "v", ...config});
        viz.render(() => {
          const scene = viz._chartScene;
          const find = key => scene.find(n => n.key === key);
          const cells = scene.filter(n => n.type === "rect" && n.datum);
          resolve({
            margin: viz._margin,
            rowTree: find("matrix-row-dendrogram")?.children.length ?? 0,
            columnTree: find("matrix-column-dendrogram")?.children.length ?? 0,
            rowAxisX: find("matrix-row-axis")?.transform.x,
            columnAxisY: find("matrix-column-axis")?.transform.y,
            minX: Math.min(...cells.map(n => n.x)),
            minY: Math.min(...cells.map(n => n.y)),
            rows: [
              ...new Set(cells.sort((a, b) => a.y - b.y).map(n => n.datum.row)),
            ],
            painted:
              renderer === "canvas"
                ? !!document.querySelector("#viz canvas")
                : document.querySelectorAll("#viz path").length > 0,
          });
        });
      }),
    {config: {data, ...config}, renderer},
  );

for (const renderer of ["svg", "canvas"]) {
  it(`Matrix [${renderer}]: clustered axes draw dendrograms in the margins`, async () => {
    const out = await draw(
      {rowSort: "cluster", columnSort: "cluster"},
      renderer,
    );
    assert.strictEqual(out.rowTree, 3);
    assert.strictEqual(out.columnTree, 2);
    // Each tree claims its size and padding before the labels.
    assert.strictEqual(out.rowAxisX, out.margin.left + 64);
    assert.strictEqual(out.columnAxisY, 64);
    assert.ok(out.minX >= out.margin.left + 64);
    assert.ok(out.minY >= 64);
    // Alike rows sit together.
    const at = r => out.rows.indexOf(r);
    assert.strictEqual(Math.abs(at("r1") - at("r3")), 1);
    assert.strictEqual(Math.abs(at("r2") - at("r4")), 1);
    assert.ok(out.painted);
  });
}

it("Matrix: total sorts the largest sum first", async () => {
  const out = await draw({rowSort: "total"}, "svg");
  assert.deepStrictEqual(out.rows, ["r2", "r4", "r1", "r3"]);
  assert.strictEqual(out.rowTree, 0);
});

it("Matrix: dendrogram false keeps the order and hides the trees", async () => {
  const out = await draw(
    {rowSort: "cluster", columnSort: "cluster", dendrogram: false},
    "svg",
  );
  assert.strictEqual(out.rowTree, 0);
  assert.strictEqual(out.columnTree, 0);
  assert.strictEqual(out.columnAxisY, 0);
  const at = r => out.rows.indexOf(r);
  assert.strictEqual(Math.abs(at("r1") - at("r3")), 1);
});

it("Matrix: dendrogram names one axis", async () => {
  const out = await draw(
    {rowSort: "cluster", columnSort: "cluster", dendrogram: "column"},
    "svg",
  );
  assert.strictEqual(out.rowTree, 0);
  assert.strictEqual(out.columnTree, 2);
});
