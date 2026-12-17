import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";
import {render} from "~test/browser/render.js";

/**
    Callout cards draw over everything else in the chart, on both
    renderers: over enclosures, connectors and marks, off Plot and on it,
    while marks fade, zoom or hover; and the pointer still reaches the
    marks beneath them.
*/

const box = "<div id='viz' style='width:640px;height:400px'></div>";

const PRELUDE = `
  const done = chart => new Promise(resolve => chart.select("#viz").duration(0).render(resolve));
  const settle = (ms = 400) => new Promise(r => setTimeout(r, ms));
  const isCard = n => String(n.key).endsWith("-callout-card");
  const isLayer = n => ["annotation-cards", "viz-annotations-cards"].some(k => String(n.key).endsWith(k));
  /**
      Each leaf of a subtree in paint order, its place, whether it is on a
      card, and whether it is in the cards layer on top.
  */
  const leaves = (root, ox = 0, oy = 0, k = 1, card = false, top = false, out = []) => {
    for (const n of root.children || []) {
      const t = n.transform || {};
      const x = ox + (t.x || 0) * k, y = oy + (t.y || 0) * k, s = k * (t.scale ?? 1);
      const on = card || isCard(n), up = top || isLayer(n);
      if (n.type === "group") leaves(n, x, y, s, on, up, out);
      else out.push({n, x, y, k: s, card: on && up, back: on && !up});
    }
    return out;
  };
  const find = (list, key) => {
    for (const n of list) {
      if (n.key === key) return n;
      const inner = n.children && find(n.children, key);
      if (inner) return inner;
    }
    return null;
  };
  /** Whether every card leaf paints after every other leaf under \`key\`. */
  const order = (chart, key) => {
    const root = find(chart._sceneRenderer._scene.root.children, key);
    const all = leaves(root);
    const cards = all.filter(e => e.card);
    const first = all.findIndex(e => e.card);
    const firstMark = all.findIndex(e => e.n.datum && !String(e.n.key).endsWith("::hit"));
    return {
      cards: cards.length,
      boxes: cards.filter(e => String(e.n.key).endsWith("-box")).length,
      last: first >= 0 && all.slice(first).every(e => e.card),
      enclosures: all.filter(e => String(e.n.key).endsWith("-enclosure")).length,
      connectors: all.filter(e => /-connector(-curve)?$/.test(String(e.n.key))).length,
      // Whether there are cards behind the data, all painted before its first mark.
      behind: all.some(e => e.back) && all.every((e, i) => !e.back || i < firstMark),
    };
  };
  /** In an SVG, whether each box in the cards layer follows every enclosure and connector in the document. */
  const domOrder = () => {
    const els = [...document.querySelectorAll("#viz svg [data-key]")];
    const at = re => els.filter(el => re.test(el.getAttribute("data-key")));
    const layer = '[data-key="annotation-cards"], [data-key="viz-annotations-cards"]';
    const boxes = at(/-box$/).filter(el => el.closest(layer));
    const under = at(/-(enclosure|connector|connector-curve)$/);
    return boxes.length > 0 && boxes.every(b => under.every(u => u.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
  };
  const people = ["Ada","Bo","Cy","Di","Ed","Flo","Gus","Hal","Ivy","Jo","Kai","Lu"];
  const ties = [["Ada","Bo"],["Ada","Cy"],["Bo","Cy"],["Cy","Di"],["Di","Ed"],["Ed","Flo"],["Flo","Gus"],["Gus","Hal"],["Hal","Ed"],["Ivy","Jo"],["Jo","Kai"],["Kai","Lu"],["Lu","Ivy"],["Di","Ivy"],["Bo","Hal"]];
  const network = renderer => new d3plus.Network()
    .renderer(renderer)
    .nodes(people.map(id => ({id})))
    .links(ties.map(([source, target]) => ({source, target})))
    .groupBy("id").legend(false)
    .annotations([
      {shape: "Callout", data: [{id: "Di", label: "Di bridges the two teams"}, {id: "Ivy", label: "Ivy is the other end"}]},
      {shape: "Enclose", ids: ["Ivy", "Jo", "Kai", "Lu"], label: "Night shift", strokeWidth: 3},
    ]);
  const sales = [];
  ["North", "South", "East"].forEach((region, k) => [2019, 2020, 2021, 2022, 2023, 2024].forEach((year, y) => sales.push({id: region, year, sales: 20 + k * 12 + y * (4 + k)})));
  const plot = renderer => new d3plus.LinePlot()
    .renderer(renderer)
    .data(sales).groupBy("id").x("year").y("sales").legend(false)
    .annotations([
      {shape: "Callout", data: [{id: "North", label: "North: steady growth"}]},
      {shape: "Callout", data: [{x: 2021, y: 50, dx: 0, dy: -20, label: "A card the enclosure crosses"}]},
      {shape: "Callout", data: [{x: 2023, y: 50, dx: 0, dy: 0, label: "Behind the data"}], layer: "back"},
      {shape: "Enclose", filter: d => d.year >= 2020 && d.year <= 2022, type: "rect", label: "Middle years", strokeWidth: 3},
    ]);
`;

function page(body, arg) {
  return render(
    box,
    new Function("arg", `return (async () => { ${PRELUDE} ${body} })()`),
    arg,
  );
}

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] Network: callout cards paint over the enclosure, the connectors and the nodes, lit or faded`, async () => {
    const r = await page(
      `const chart = network(arg);
      await done(chart);
      await settle();
      const drawn = order(chart, "viz-chart-cells");
      const dom = arg === "svg" ? domOrder() : true;
      chart.active(d => d.id === "Ada");
      await done(chart);
      await settle();
      const faded = order(chart, "viz-chart-cells");
      chart.zoomIn();
      await settle(1000);
      const zoomed = order(chart, "viz-chart-cells");
      return {drawn, dom, faded, zoomed};`,
      renderer,
    );
    assert.strictEqual(r.drawn.boxes, 2, "both cards drawn");
    assert.ok(r.drawn.enclosures > 0 && r.drawn.connectors > 0);
    assert.ok(r.drawn.last, "the cards paint last");
    assert.ok(
      r.dom,
      "each card follows the enclosure and connectors in the SVG",
    );
    assert.ok(r.faded.cards > 0 && r.faded.last, "and while marks fade");
    assert.ok(r.zoomed.cards > 0 && r.zoomed.last, "and while zoomed");
  });

  it(`[${renderer}] LinePlot: callout cards paint over an enclosure, the lines, the axes and a hover; a back one stays behind the lines`, async () => {
    const r = await page(
      `const chart = plot(arg);
      await done(chart);
      await settle();
      const drawn = order(chart, "viz-chart-body");
      const dom = arg === "svg" ? domOrder() : true;
      chart.active(d => d.id === "East");
      await done(chart);
      await settle();
      const faded = order(chart, "viz-chart-body");
      chart.active(false).hover(d => d.id === "North");
      await settle();
      const hovered = order(chart, "viz-chart-body");
      const body = find(chart._sceneRenderer._scene.root.children, "viz-chart-body");
      const lastKey = body.children[body.children.length - 1].key;
      return {drawn, dom, faded, hovered, lastKey};`,
      renderer,
    );
    assert.strictEqual(r.drawn.boxes, 2, "both front cards drawn on top");
    assert.ok(r.drawn.enclosures > 0 && r.drawn.connectors > 0);
    assert.ok(r.drawn.last, "the cards paint last");
    assert.ok(
      r.drawn.behind,
      "the back callout's card paints before the lines",
    );
    assert.ok(r.faded.behind, "and while marks fade");
    assert.strictEqual(r.lastKey, "annotation-cards", "in one layer on top");
    assert.ok(
      r.dom,
      "each card follows the enclosure and connectors in the SVG",
    );
    assert.ok(r.faded.cards > 0 && r.faded.last, "and while marks fade");
    assert.ok(r.hovered.cards > 0 && r.hovered.last, "and on hover");
  });

  it(`[${renderer}] a zoomed LinePlot clips its cards to the plot, still on top`, async () => {
    const r = await page(
      `const chart = plot(arg).zoom(true);
      await done(chart);
      chart.zoomIn();
      await settle(1000);
      const body = find(chart._sceneRenderer._scene.root.children, "viz-chart-body");
      const cards = body.children.find(n => n.key === "annotation-cards");
      return {order: order(chart, "viz-chart-body"), clip: !!(cards && cards.clip)};`,
      renderer,
    );
    assert.ok(r.order.last, "on top while zoomed");
    assert.ok(r.clip, "clipped as the plot's content is");
  });

  it(`[${renderer}] the pointer reaches the mark under a callout card`, async () => {
    const r = await page(
      `const chart = new d3plus.Treemap()
        .renderer(arg)
        .data([{id: "A", value: 60}, {id: "B", value: 30}, {id: "C", value: 10}])
        .groupBy("id").sum("value").legend(false)
        .annotations([{shape: "Callout", data: [{id: "A", label: "A card over a tile", dx: 0, dy: 0}]}]);
      await done(chart);
      await settle();
      const cells = find(chart._sceneRenderer._scene.root.children, "viz-chart-cells");
      const card = leaves(cells).find(e => String(e.n.key).endsWith("-box"));
      const x = card.x + (card.n.x + card.n.width / 2) * card.k;
      const y = card.y + (card.n.y + card.n.height / 2) * card.k;
      const hit = chart._sceneRenderer.pick([x, y]);
      return {key: hit && String(hit.node.key), id: hit && hit.datum && (hit.datum.data || hit.datum).id};`,
      renderer,
    );
    assert.ok(
      r.key && !r.key.includes("annotation"),
      `picks the tile: ${r.key}`,
    );
    assert.strictEqual(r.id, "A");
  });
}

for (const [renderer, zoom] of [
  ["svg", true],
  ["canvas", true],
  ["svg", false],
  ["canvas", false],
]) {
  it(`[${renderer}${zoom ? "" : ", no zoom"}] a shared hover's markers stay under the callout cards`, async () => {
    const {page, errors, close} = await openPage(box);
    try {
      const point = await page.evaluate(
        ([renderer, zoom]) =>
          new Promise(resolve => {
            const data = [];
            ["North", "South"].forEach((id, k) =>
              ["2021", "2022", "2023"].forEach((year, y) =>
                data.push({id, year, sales: 20 + k * 10 + y * 5}),
              ),
            );
            const viz = new window.d3plus.LinePlot()
              .select("#viz")
              .duration(0)
              .renderer(renderer)
              .data(data)
              .groupBy("id")
              .x("year")
              .y("sales")
              .legend(false)
              .zoom(zoom)
              .annotations([
                {
                  shape: "Callout",
                  data: [{id: "North", label: "North leads"}],
                },
              ]);
            window.__viz = viz;
            viz.render(() => {
              const host =
                document.querySelector("#viz svg") ||
                document.querySelector("#viz canvas");
              const rect = host.getBoundingClientRect();
              const t = viz._chartTransform;
              resolve([
                rect.left + t.x + viz._xAxis._getPosition("2022"),
                rect.top + t.y + viz._yAxis._getPosition(35),
              ]);
            });
          }),
        [renderer, zoom],
      );
      await page.mouse.move(point[0] - 6, point[1] - 6);
      await page.mouse.move(point[0], point[1], {steps: 3});
      await page.waitForTimeout(200);
      const keys = await page.evaluate(() => {
        const find = (n, key) =>
          n.key === key
            ? n
            : (n.children || []).reduce((hit, c) => hit || find(c, key), null);
        const body = find(window.__viz._paintedScene.root, "viz-chart-body");
        const keys = body.children.map(n => String(n.key));
        return {
          keys,
          markers: body.children.findIndex(n => find(n, "plot-shared-markers")),
          cards: keys.indexOf("annotation-cards"),
        };
      });
      assert.deepStrictEqual(errors, []);
      assert.ok(keys.markers >= 0, `the hover draws markers: ${keys.keys}`);
      assert.ok(keys.cards >= 0, "the cards are drawn");
      assert.ok(
        keys.markers < keys.cards,
        "the hover's markers under the cards",
      );
      assert.ok(
        keys.keys.slice(keys.cards + 1).every(k => k.includes("badge")),
        `only the axis hover's badges follow the cards: ${keys.keys}`,
      );
    } finally {
      await close();
    }
  });
}
