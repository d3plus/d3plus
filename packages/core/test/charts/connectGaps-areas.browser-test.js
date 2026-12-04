import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `connectGaps: "zero"` on areas, on both renderers: an unstacked area runs
    down to zero across each step it skips inside its run, and stays open
    before its first value and after its last. Its hover points stay on its
    own rows. A stack reads a band's missing value straight across, so the
    bands above keep their shape: the band draws across the gap by default,
    leaves it open with `false`, and pinches to zero with `"zero"`.
*/

/**
    Alpha has no value at x = 3 (a null row) and Gamma none at x = 4 (no
    row); Gamma starts at x = 2 and ends at x = 5. Beta has every step.
*/
const rows = () => {
  const out = [];
  [1, 2, 3, 4, 5, 6].forEach(x => {
    out.push({id: "Alpha", x, y: x === 3 ? null : 10 + x * 3});
    out.push({id: "Beta", x, y: 50 + x});
    if (x > 1 && x < 6 && x !== 4) out.push({id: "Gamma", x, y: 30 + x});
  });
  return out;
};

/** Draws a chart and reads each area's outline, in absolute pixels. */
const draw = ([renderer, chart, {data, ...config}]) =>
  new Promise(resolve => {
    const el = document.createElement("div");
    el.id = "viz";
    el.style.cssText = "width:600px;height:400px";
    document.body.appendChild(el);
    const viz = new window.d3plus[chart]()
      .data(data)
      .groupBy("id")
      .x("x")
      .y("y")
      .shapeConfig({Area: {curve: "linear", label: false}})
      .config(config)
      .renderer(renderer)
      .legend(false)
      .duration(0)
      .detectVisible(false)
      .select(el);
    viz.render(() => {
      const flat = ns =>
        ns.flatMap(n => [n, ...(n.children ? flat(n.children) : [])]);
      const areas = {};
      flat(viz._chartScene)
        .filter(n => n.type === "path" && n.shapeType === "Area")
        .forEach(n => {
          const tx = n.transform?.x ?? 0,
            ty = n.transform?.y ?? 0;
          const coords = n.d
            .split(/[MLZ]/)
            .filter(Boolean)
            .map(p => p.split(",").map(Number))
            .map(([x, y]) => [x + tx, y + ty]);
          areas[n.key] = {
            d: n.d,
            subpaths: (n.d.match(/M/g) || []).length,
            coords,
            points: (n.interactionPoints || []).map(p => p.datum.x),
          };
        });
      resolve({
        areas,
        xs: [1, 2, 3, 4, 5, 6].map(x => viz._xAxis._getPosition(x)),
        ys: [1, 2, 3, 4, 5, 6].map(y => viz._yAxis._getPosition(y)),
        zeroX: viz._xAxis._getPosition(0),
        zeroY: viz._yAxis._getPosition(0),
        y19: viz._yAxis._getPosition(19),
      });
    });
  });

const probe = (renderer, chart, config = {}) =>
  render("", draw, [renderer, chart, {data: rows(), ...config}]);

const near = (a, b, msg, by = 0.05) =>
  assert.ok(Math.abs(a - b) < by, `${msg} (${a} vs ${b})`);

/** The area's outline points at a pixel x, top first. */
const at = (area, x) =>
  area.coords.filter(([px]) => Math.abs(px - x) < 0.05).map(([, y]) => y);

for (const renderer of ["svg", "canvas"]) {
  it(`connectGaps areas ${renderer}: "zero" runs an area down to zero across its gap`, async () => {
    const plain = await probe(renderer, "AreaPlot");
    const r = await probe(renderer, "AreaPlot", {connectGaps: "zero"});
    const alpha = r.areas.Alpha;
    // Without "zero" the outline skips x = 3; with it the top dips to zero there.
    assert.deepStrictEqual(at(plain.areas.Alpha, r.xs[2]), []);
    const dip = at(alpha, r.xs[2]);
    assert.strictEqual(dip.length, 2, "a top and a bottom point at x = 3");
    // Areas sit half a pixel up, on their baseline.
    near(dip[0], dip[1], "top meets bottom");
    near(dip[0], r.zeroY, "at zero", 1);
    assert.strictEqual(alpha.coords.length, 12, "six steps, top and bottom");
    // Hover stays on the area's own rows.
    assert.deepStrictEqual(alpha.points, [1, 2, 4, 5, 6]);
    // Beta has no gap and is left as is.
    assert.strictEqual(r.areas.Beta.d, plain.areas.Beta.d);
  });

  it(`connectGaps areas ${renderer}: "zero" leaves an area's leading and trailing edges open`, async () => {
    const r = await probe(renderer, "AreaPlot", {connectGaps: "zero"});
    const gamma = r.areas.Gamma;
    // Gamma dips to zero at x = 4, inside its run…
    at(gamma, r.xs[3]).forEach(y => near(y, r.zeroY, "x = 4 at zero", 1));
    // …but draws nothing before x = 2 or after x = 5.
    const xs = gamma.coords.map(([x]) => x);
    near(Math.min(...xs), r.xs[1], "starts at x = 2");
    near(Math.max(...xs), r.xs[4], "ends at x = 5");
    assert.strictEqual(gamma.coords.length, 8, "four steps, top and bottom");
  });

  it(`connectGaps areas ${renderer}: "zero" runs a horizontal area to zero along x`, async () => {
    // The same rows on their side: the steps run down y.
    const data = rows().map(d => ({id: d.id, x: d.y, y: d.x}));
    const r = await probe(renderer, "AreaPlot", {
      connectGaps: "zero",
      discrete: "y",
      data,
    });
    const alpha = r.areas.Alpha;
    const dip = alpha.coords
      .filter(([, y]) => Math.abs(y - r.ys[2]) < 0.05)
      .map(([x]) => x);
    assert.strictEqual(dip.length, 2, "a point each side at y = 3");
    dip.forEach(x => near(x, r.zeroX, "at zero", 1));
    assert.strictEqual(alpha.points.length, 5, "hover on its own rows");
  });

  it(`connectGaps areas ${renderer}: a stack draws a band across its gap by default`, async () => {
    const r = await probe(renderer, "StackedArea");
    const alpha = r.areas.Alpha;
    assert.strictEqual(alpha.subpaths, 1, "one band");
    // Read across from 16 at x = 2 to 22 at x = 4: 19 at x = 3.
    const [top, bottom] = at(alpha, r.xs[2]);
    near(Math.abs(bottom - top), Math.abs(r.y19 - r.zeroY), "19 thick", 1);
    // Its hover finds its own rows only.
    assert.deepStrictEqual(alpha.points, [1, 2, 4, 5, 6]);
    // A band stacks 0 before its first value and after its last.
    const [gTop, gBottom] = at(r.areas.Gamma, r.xs[0]);
    near(gTop, gBottom, "Gamma is flat at x = 1");
  });

  it(`connectGaps areas ${renderer}: false leaves a stack's gap open, the bands above unchanged`, async () => {
    const through = await probe(renderer, "StackedArea");
    const r = await probe(renderer, "StackedArea", {connectGaps: false});
    assert.strictEqual(r.areas.Alpha.subpaths, 2, "the band breaks");
    assert.deepStrictEqual(at(r.areas.Alpha, r.xs[2]), [], "nothing at x = 3");
    assert.deepStrictEqual(r.areas.Alpha.points, [1, 2, 4, 5, 6]);
    // Gamma, with no row at x = 4, breaks there too; Beta has no gap.
    assert.strictEqual(r.areas.Gamma.subpaths, 2);
    assert.strictEqual(r.areas.Beta.d, through.areas.Beta.d);
  });

  it(`connectGaps areas ${renderer}: "zero" pinches a stack's band to zero`, async () => {
    const r = await probe(renderer, "StackedArea", {connectGaps: "zero"});
    assert.strictEqual(r.areas.Alpha.subpaths, 1);
    const [top, bottom] = at(r.areas.Alpha, r.xs[2]);
    near(top, bottom, "Alpha is flat at x = 3");
  });
}
