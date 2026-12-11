import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";
import {render} from "~test/browser/render.js";

/**
    Matrix seriation in Chromium on both backends: `"cluster"` rows and
    columns draw dendrograms that claim the margin beside their labels,
    `"total"` orders by sum, `dendrogram: false` hides the trees, and a
    real pointer on a branch lights its cluster.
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
          // A tree's branches, less their hit paths.
          const branches = key =>
            (find(key)?.children ?? []).filter(
              n => !`${n.key}`.endsWith("::hit"),
            ).length;
          const cells = scene.filter(n => n.type === "rect" && n.datum);
          resolve({
            margin: viz._margin,
            rowTree: branches("matrix-row-dendrogram"),
            columnTree: branches("matrix-column-dendrogram"),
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

/** Draws a clustered Matrix on a fresh page; resolves with its hit paths' client points. */
const hoverPage = `
  window.drawTree = (config, renderer) => new Promise(resolve => {
    const viz = new window.d3plus.Matrix()
      .select("#viz")
      .duration(0)
      .renderer(renderer)
      .config(config);
    window.__viz = viz;
    viz.render(() => resolve(viz));
  });
  window.hitPoint = (viz, key) => {
    const host =
      document.querySelector("#viz svg") ||
      document.querySelector("#viz canvas");
    const rect = host.getBoundingClientRect();
    const t = viz._chartTransform;
    const group = viz._chartScene.find(n =>
      (n.children ?? []).some(c => c.key === key),
    );
    const hit = group.children.find(c => c.key === key);
    // An elbow's middle run: down its rows' tree, along its columns' tree.
    const [x0, y0, a, b] = hit.d.match(/-?[0-9.]+/g).map(Number);
    const row = key.startsWith("matrix-row");
    const x = row ? a : x0 + (b - x0) / 4;
    const y = row ? y0 + (b - y0) / 4 : a;
    return [rect.left + t.x + x, rect.top + t.y + y];
  };
  window.lit = viz => {
    const out = {rows: [], branches: [], dim: []};
    const cells = viz._chartScene.filter(n => n.type === "rect" && n.datum);
    for (const n of cells)
      if (viz._hover && viz._hover(n.datum.data ?? n.datum, n.index ?? 0))
        out.rows.push(\`\${n.datum.row}/\${n.datum.column}\`);
    const walk = n => {
      const key = \`\${n.key}\`;
      if (n.type === "path" && key.includes("-dendrogram-") && !key.endsWith("::hit")) {
        if (n.paint.strokeOpacity === 1) out.branches.push(key);
        if (n.paint.opacity < 1) out.dim.push(key);
      }
      (n.children ?? []).forEach(walk);
    };
    walk(viz.toScene().root);
    out.rows.sort();
    return out;
  };
`;

for (const renderer of ["svg", "canvas"]) {
  it(`Matrix [${renderer}]: pointing at a dendrogram branch lights its cluster, and moving off clears it`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      const config = {
        data,
        groupBy: ["row", "column"],
        colorScale: "v",
        rowSort: "cluster",
        columnSort: "cluster",
      };
      const found = await page.evaluate(
        async ([src, config, renderer]) => {
          eval(src);
          const viz = await window.drawTree(JSON.parse(config), renderer);
          const entries = [...viz._dendrogramHits.entries()];
          const pick = (axis, size) =>
            entries.find(([, h]) => h.axis === axis && h.members.size === size);
          const [rowKey, rowHit] = pick("row", 2);
          const [columnKey, columnHit] = pick("column", 2);
          return {
            row: {
              point: window.hitPoint(viz, rowKey),
              members: [...rowHit.members].sort(),
              keys: [...rowHit.keys].map(k => k.replace("::hit", "")),
            },
            column: {
              point: window.hitPoint(viz, columnKey),
              members: [...columnHit.members].sort(),
            },
          };
        },
        [hoverPage, JSON.stringify(config), renderer],
      );
      assert.deepStrictEqual(found.row.members, ["r1", "r3"]);
      const read = () => page.evaluate(() => window.lit(window.__viz));

      await page.mouse.move(found.row.point[0] - 3, found.row.point[1] - 3);
      await page.mouse.move(found.row.point[0], found.row.point[1], {steps: 3});
      await page.waitForTimeout(150);
      const row = await read();
      assert.deepStrictEqual(
        row.rows,
        ["r1/c1", "r1/c2", "r1/c3", "r3/c1", "r3/c2", "r3/c3"],
        "the cluster's rows light",
      );
      assert.deepStrictEqual(row.branches, found.row.keys);
      assert.ok(row.dim.length > 0, "the tree's other branches dim");
      assert.ok(
        row.dim.every(k => k.startsWith("matrix-row")),
        "the column tree stays as drawn",
      );

      await page.mouse.move(found.column.point[0], found.column.point[1], {
        steps: 4,
      });
      await page.waitForTimeout(150);
      const column = await read();
      const columns = [...new Set(column.rows.map(r => r.split("/")[1]))];
      assert.deepStrictEqual(columns.sort(), found.column.members);
      assert.strictEqual(column.rows.length, 8, "every row of those columns");

      await page.mouse.move(2, 2, {steps: 4});
      await page.waitForTimeout(150);
      const off = await read();
      assert.deepStrictEqual(off, {rows: [], branches: [], dim: []});
      assert.deepStrictEqual(errors, []);
    } finally {
      await close();
    }
  });
}
