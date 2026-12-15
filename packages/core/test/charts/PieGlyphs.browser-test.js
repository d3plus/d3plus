import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";
import {render} from "~test/browser/render.js";

/**
    Pie and donut glyphs in Chromium on both backends: a Plot's or Matrix's
    `"Pie"`/`"Donut"` marks draw a wedge per value of the level below (or
    `glyphBy`), sized and placed as the chart's circles, the legend keys the
    wedge values and hides one across every glyph, hovering a wedge lights
    its value everywhere, a real pointer's tooltip names the glyph and the
    wedge, and keyboard focus walks the wedges.
*/

const box = "<div id='viz' style='width:700px;height:500px'></div>";

/** Three glyphs of three wedge values (one glyph lacks "z"). */
const data = [
  {id: "A", cat: "x", v: 1, px: 1, py: 2},
  {id: "A", cat: "y", v: 2, px: 1, py: 2},
  {id: "A", cat: "z", v: 3, px: 1, py: 2},
  {id: "B", cat: "x", v: 4, px: 5, py: 1},
  {id: "B", cat: "y", v: 4, px: 5, py: 1},
  {id: "C", cat: "y", v: 1, px: 3, py: 6},
  {id: "C", cat: "z", v: 1, px: 3, py: 6},
];

const base = {
  data,
  groupBy: ["id", "cat"],
  depth: 0,
  x: "px",
  y: "py",
  size: "v",
  shape: "Pie",
};

/** Page helpers: `draw` resolves with the viz; `marks` lists the scene's marks. */
const src = `
  window.draw = (type, config, renderer) => new Promise(resolve => {
    const viz = new window.d3plus[type]()
      .select("#viz")
      .duration(0)
      .renderer(renderer)
      .config(config);
    window.__viz = viz;
    viz.render(() => resolve(viz));
  });
  window.marks = (viz, type) => {
    const out = [];
    const walk = (n, x, y) => {
      if (n.type === type && n.datum && (type !== "path" || n.arc))
        out.push({...n, abs: [x, y]});
      const t = n.transform || {};
      const kids = n.children || [];
      kids.forEach(k => walk(k, x + (n.type === "group" ? t.x || 0 : 0), y + (n.type === "group" ? t.y || 0 : 0)));
    };
    const t = viz._chartTransform || {};
    (viz._chartScene || []).forEach(n => walk(n, t.x || 0, t.y || 0));
    return out;
  };
  window.settle = () =>
    new Promise(r => requestAnimationFrame(() => setTimeout(r, 60)));
`;

for (const renderer of ["svg", "canvas"]) {
  it(`Plot [${renderer}]: a Pie draws a wedge per value, where and as big as its circle`, async () => {
    const out = await render(
      box,
      async ({src, config, renderer}) => {
        eval(src);
        const circles = window
          .marks(
            await window.draw(
              "Plot",
              {
                ...config,
                // One row per glyph, at its place and with its total size.
                data: [
                  {id: "A", v: 6, px: 1, py: 2},
                  {id: "B", v: 8, px: 5, py: 1},
                  {id: "C", v: 2, px: 3, py: 6},
                ],
                groupBy: "id",
                legend: false,
                shape: "Circle",
              },
              renderer,
            ),
            "circle",
          )
          .map(n => ({
            id: n.datum.data.id,
            x: n.transform.x,
            y: n.transform.y,
            r: n.r,
          }));
        const viz = await window.draw(
          "Plot",
          {...config, legend: false},
          renderer,
        );
        const wedges = window.marks(viz, "path").map(n => ({
          id: n.datum.id,
          cat: n.datum.cat,
          shapeType: n.shapeType,
          x: n.transform.x,
          y: n.transform.y,
          arc: n.arc,
        }));
        return {
          circles,
          wedges,
          painted:
            renderer === "canvas"
              ? !!document.querySelector("#viz canvas")
              : document.querySelectorAll("#viz svg path[data-key*='-wedge-']")
                  .length,
        };
      },
      {src, config: base, renderer},
    );
    assert.strictEqual(out.wedges.length, 7);
    assert.ok(out.wedges.every(w => w.shapeType === "Pie"));
    for (const c of out.circles) {
      const own = out.wedges.filter(w => w.id === c.id);
      assert.ok(own.every(w => Math.abs(w.x - c.x) < 1e-6));
      assert.ok(own.every(w => Math.abs(w.y - c.y) < 1e-6));
      assert.ok(own.every(w => Math.abs(w.arc.outerRadius - c.r) < 1e-6));
      assert.ok(own.every(w => w.arc.innerRadius === 0));
      const turn = own.reduce(
        (s, w) => s + w.arc.endAngle - w.arc.startAngle,
        0,
      );
      assert.ok(Math.abs(turn - 2 * Math.PI) < 1e-9, "a full turn");
    }
    // A's wedges span 1:2:3 of the turn, in the order values first appear.
    const a = out.wedges.filter(w => w.id === "A");
    assert.deepStrictEqual(
      a.map(w => w.cat),
      ["x", "y", "z"],
    );
    const span = w => w.arc.endAngle - w.arc.startAngle;
    assert.ok(Math.abs(span(a[2]) / span(a[0]) - 3) < 1e-9);
    assert.ok(Math.abs(a[0].arc.startAngle) < 1e-9, "from the top");
    if (renderer === "svg") assert.strictEqual(out.painted, 7);
    else assert.ok(out.painted);
  });

  it(`Plot [${renderer}]: every glyph draws its wedges in the legend's order`, async () => {
    const out = await render(
      box,
      async ({src, renderer}) => {
        eval(src);
        const rows = [
          {id: "A", cat: "z", px: 1, py: 1},
          {id: "A", cat: "x", px: 1, py: 1},
          {id: "B", cat: "y", px: 2, py: 2},
          {id: "B", cat: "x", px: 2, py: 2},
          {id: "B", cat: "z", px: 2, py: 2},
        ];
        const read = async extra => {
          const viz = await window.draw(
            "Plot",
            {
              data: rows,
              groupBy: ["id", "cat"],
              depth: 0,
              x: "px",
              y: "py",
              shape: "Pie",
              ...extra,
            },
            renderer,
          );
          const legend = viz._legendClass
            .data()
            .map((d, i) => viz._legendClass.label()(d, i));
          const glyphs = {};
          for (const n of window.marks(viz, "path"))
            (glyphs[n.datum.id] ??= []).push(n.datum.cat);
          return {legend, glyphs};
        };
        const reverse = (a, b) => `${b.cat}`.localeCompare(`${a.cat}`);
        return {
          plain: await read({}),
          reversed: await read({legendSort: reverse}),
          hidden: await read({legend: false, legendSort: reverse}),
        };
      },
      {src, renderer},
    );
    assert.deepStrictEqual(out.plain.legend, ["x", "y", "z"]);
    assert.deepStrictEqual(out.plain.glyphs, {
      A: ["x", "z"],
      B: ["x", "y", "z"],
    });
    assert.deepStrictEqual(out.reversed.legend, ["z", "y", "x"]);
    assert.deepStrictEqual(out.reversed.glyphs, {
      A: ["z", "x"],
      B: ["z", "y", "x"],
    });
    assert.deepStrictEqual(
      out.hidden.glyphs,
      out.reversed.glyphs,
      "the order holds without a legend",
    );
  });

  it(`Plot [${renderer}]: x and y repeated on every wedge row place the glyph there, and wedges share by row count`, async () => {
    const out = await render(
      box,
      async ({src, renderer}) => {
        eval(src);
        const rows = [
          {city: "P", kind: "a", px: 2, py: 5},
          {city: "P", kind: "a", px: 2, py: 5},
          {city: "P", kind: "b", px: 2, py: 5},
          {city: "Q", kind: "a", px: 8, py: 1},
          {city: "Q", kind: "b", px: 8, py: 3},
        ];
        const config = {groupBy: "city", glyphBy: "kind", x: "px", y: "py"};
        const at = viz =>
          Object.fromEntries(
            window
              .marks(viz, "circle")
              .concat(window.marks(viz, "path"))
              .map(n => [
                (n.datum.data ?? n.datum).city,
                [n.transform.x, n.transform.y],
              ]),
          );
        const pies = await window.draw(
          "Plot",
          {...config, data: rows, shape: "Pie"},
          renderer,
        );
        const shares = window
          .marks(pies, "path")
          .map(
            n => `${n.datum.city}${n.datum.kind} ${n.datum.share.toFixed(3)}`,
          );
        const glyphAt = at(pies);
        const dots = await window.draw(
          "Plot",
          {
            ...config,
            data: [
              {city: "P", px: 2, py: 5},
              {city: "Q", px: 8, py: 2},
            ],
            shape: "Circle",
          },
          renderer,
        );
        return {shares, glyphAt, dotAt: at(dots)};
      },
      {src, renderer},
    );
    assert.deepStrictEqual(out.shares, [
      "Pa 0.667",
      "Pb 0.333",
      "Qa 0.500",
      "Qb 0.500",
    ]);
    for (const city of ["P", "Q"])
      out.glyphAt[city].forEach((v, k) =>
        assert.ok(
          Math.abs(v - out.dotAt[city][k]) < 1e-6,
          `${city} sits at its shared (or mean) x and y`,
        ),
      );
  });

  it(`Plot [${renderer}]: the legend keys the wedge values, and hiding one drops it from every glyph`, async () => {
    const out = await render(
      box,
      async ({src, config, renderer}) => {
        eval(src);
        const viz = await window.draw("Plot", config, renderer);
        const entries = viz._legendClass.data();
        const labels = entries.map((d, i) => viz._legendClass.label()(d, i));
        const x = entries.find((d, i) => labels[i] === "x");
        viz.schema.on["click.legend"](x, 0, x, new MouseEvent("click"));
        await window.settle();
        await window.settle();
        const wedges = window.marks(viz, "path");
        return {
          labels,
          hidden: viz._hidden,
          cats: [...new Set(wedges.map(n => n.datum.cat))].sort(),
          a: wedges
            .filter(n => n.datum.id === "A")
            .map(n => +n.datum.share.toFixed(4)),
          legend: viz._legendClass.data().length,
        };
      },
      {src, config: base, renderer},
    );
    assert.deepStrictEqual(out.labels.slice().sort(), ["x", "y", "z"]);
    assert.deepStrictEqual(out.hidden, ["x"]);
    assert.deepStrictEqual(out.cats, ["y", "z"]);
    assert.deepStrictEqual(out.a, [0.4, 0.6], "shares of the visible wedges");
    assert.strictEqual(out.legend, 3, "the hidden entry stays in the legend");
  });

  it(`Plot [${renderer}]: hovering a wedge lights its value in every glyph`, async () => {
    const out = await render(
      box,
      async ({src, config, renderer}) => {
        eval(src);
        const viz = await window.draw("Plot", config, renderer);
        const wedges = window.marks(viz, "path");
        const y = wedges.find(n => n.datum.id === "A" && n.datum.cat === "y");
        viz.schema.on.mouseenter(y.datum, y.index);
        return wedges
          .filter(n => viz._hover(n.datum, n.index))
          .map(n => `${n.datum.id}${n.datum.cat}`)
          .sort();
      },
      {src, config: base, renderer},
    );
    assert.deepStrictEqual(out, ["Ay", "By", "Cy"]);
  });

  it(`Plot [${renderer}]: a pointer's tooltip names the glyph, then the wedge's value and share, and a click selects the wedge`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      const point = await page.evaluate(
        async ([src, config, renderer]) => {
          eval(src);
          const viz = await window.draw("Plot", JSON.parse(config), renderer);
          const host =
            document.querySelector("#viz svg") ||
            document.querySelector("#viz canvas");
          const rect = host.getBoundingClientRect();
          const w = window
            .marks(viz, "path")
            .find(n => n.datum.id === "A" && n.datum.cat === "z");
          const mid = (w.arc.startAngle + w.arc.endAngle) / 2;
          const at = w.arc.outerRadius * 0.6;
          return [
            rect.left + w.abs[0] + w.transform.x + Math.sin(mid) * at,
            rect.top + w.abs[1] + w.transform.y - Math.cos(mid) * at,
          ];
        },
        [src, JSON.stringify(base), renderer],
      );
      await page.mouse.move(point[0] - 3, point[1] - 3);
      await page.mouse.move(point[0], point[1], {steps: 3});
      await page.waitForTimeout(300);
      const tip = await page.evaluate(() =>
        [...document.querySelectorAll(".d3plus-tooltip")]
          .filter(el => getComputedStyle(el).opacity !== "0")
          .map(el => el.textContent)
          .join(" "),
      );
      assert.ok(/^\s*A/.test(tip), `titled by the glyph (${tip})`);
      assert.ok(/z\s*3 \(50%\)/.test(tip), `the wedge (${tip})`);
      // With a select tool on, a click selects the wedge's row.
      await page.evaluate(() => (window.__viz._selectTool = "box"));
      await page.mouse.click(point[0], point[1]);
      await page.waitForTimeout(100);
      const selected = await page.evaluate(() => {
        const viz = window.__viz;
        return window
          .marks(viz, "path")
          .filter(n => viz._selection && viz._selection(n.datum, n.index))
          .map(n => `${n.datum.id}${n.datum.cat}`);
      });
      assert.deepStrictEqual(selected, ["Az"]);
      assert.deepStrictEqual(errors, []);
    } finally {
      await close();
    }
  });

  it(`Plot [${renderer}]: keyboard focus walks the wedges`, async () => {
    const out = await render(
      box,
      async ({src, config, renderer}) => {
        eval(src);
        await window.draw("Plot", config, renderer);
        const host = document.querySelector("#viz .d3plus-keyboard-nav");
        const live = () => host.querySelector("[aria-live]").textContent;
        host.focus();
        await window.settle();
        const seen = [live()];
        for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft"]) {
          host.dispatchEvent(
            new KeyboardEvent("keydown", {key, bubbles: true}),
          );
          await window.settle();
          seen.push(live());
        }
        return seen;
      },
      {src, config: base, renderer},
    );
    const wedge = /^[ABC], [xyz], \d+(\.\d+)?%\.$/;
    assert.ok(
      wedge.test(out[0]) && wedge.test(out[1]) && out[0] !== out[1],
      `focus moves between wedges (${out.join(" | ")})`,
    );
  });

  it(`Matrix [${renderer}]: Pie and Donut cells draw glyphs centered and sized as circles`, async () => {
    const out = await render(
      box,
      async ({src, renderer}) => {
        eval(src);
        const rows = [
          {r: "a", c: "p", k: "x", v: 2},
          {r: "a", c: "p", k: "y", v: 2},
          {r: "a", c: "q", k: "x", v: 1},
          {r: "b", c: "p", k: "y", v: 1},
          {r: "b", c: "q", k: "x", v: 3},
          {r: "b", c: "q", k: "y", v: 1},
        ];
        const config = {
          data: rows,
          groupBy: ["r", "c"],
          glyphBy: "k",
          row: "r",
          column: "c",
          size: "v",
          shape: "Pie",
        };
        const read = viz =>
          window.marks(viz, "path").map(n => ({
            cell: `${n.datum.r}${n.datum.c}`,
            k: n.datum.k,
            x: n.transform.x,
            y: n.transform.y,
            outer: n.arc.outerRadius,
            inner: n.arc.innerRadius,
            center: [
              viz.ctx.columnScale(n.datum.c) + viz.ctx.cellWidth / 2,
              viz.ctx.rowScale(n.datum.r) + viz.ctx.cellHeight / 2,
            ],
          }));
        const pie = await window.draw("Matrix", config, renderer);
        const pies = read(pie);
        const maxRadius = pie.ctx.maxRadius;
        const donuts = read(
          await window.draw(
            "BubbleMatrix",
            {...config, shape: "Donut"},
            renderer,
          ),
        );
        return {pies, donuts, maxRadius};
      },
      {src, renderer},
    );
    assert.strictEqual(out.pies.length, 6);
    assert.ok(
      out.pies.every(
        w =>
          Math.abs(w.x - w.center[0]) < 1e-6 &&
          Math.abs(w.y - w.center[1]) < 1e-6,
      ),
      "centered in their cells",
    );
    const largest = Math.max(...out.pies.map(w => w.outer));
    assert.ok(Math.abs(largest - out.maxRadius) < 1e-6, "the largest fills it");
    assert.ok(out.donuts.every(w => Math.abs(w.inner - w.outer / 2) < 1e-6));
  });
}
