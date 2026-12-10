import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {withPage} from "~test/browser/page.js";
import {render} from "~test/browser/render.js";

/**
    Network's `clusterCollapse` in Chromium, on SVG and Canvas: each
    cluster drawn as one node, named for its cluster; clicking it (or its
    legend entry) opens it and shows Back, which closes it again, as do
    zooming back out and a click on its hull or name (but not on a
    member); hovering a hull dims what lies outside its cluster; and a
    collapsed node's tooltip and accessible name.
*/

const groups = [
  ["Ada", "Ben", "Cleo", "Dev", "Eli"],
  ["Fay", "Gus", "Hana", "Ivo", "Jun"],
  ["Kai", "Lea", "Mo", "Nia", "Omar"],
];
const nodes = groups.flat().map(id => ({id}));
const links = [
  ...groups.flatMap(g =>
    g.flatMap((a, i) => g.slice(i + 1).map(b => ({source: a, target: b}))),
  ),
  // Each ring's first node has one more link, so it names its cluster.
  {source: "Ada", target: "Fay"},
  {source: "Fay", target: "Kai"},
  {source: "Kai", target: "Ada"},
];

const box = "<div id='viz' style='width:900px;height:560px'></div>";

/**
    Runs in the page: draws the chart, then `action` ("click", "legend",
    "back", "zoom" or "legend zoom"), and reads back the nodes drawn after each step.
*/
const draw = ([data, config, renderer, action]) =>
  new Promise((resolve, reject) => {
    const viz = new window.d3plus.Network()
      .select("#viz")
      .renderer(renderer)
      .duration(0)
      .nodes(data.nodes)
      .links(data.links)
      .clusterCollapse(true)
      .config(config);
    const drawn = () => {
      const out = [];
      const walk = n => {
        (n.children ?? []).forEach(walk);
        if (n.type === "circle" && /^network-Circle-/.test(`${n.key}`))
          out.push({
            key: `${n.key}`.replace("network-Circle-", ""),
            r: n.r,
            aria: n.aria?.label,
          });
      };
      walk(viz._paintedScene.root);
      return out.sort((a, b) => a.key.localeCompare(b.key));
    };
    const rendered = () =>
      new Promise(done => setTimeout(() => requestAnimationFrame(done), 250));
    const backShown = () =>
      !!document.querySelector("#viz .back-control") &&
      getComputedStyle(document.querySelector("#viz .back-control")).display !==
        "none";
    viz.render(async () => {
      try {
        const steps = {collapsed: drawn(), backBefore: backShown()};
        const node = viz._chartScene.find(
          n => n.key === "network-Circle-Ada,Ben,Cleo,Dev,Eli",
        );
        const event = new MouseEvent("mousemove", {clientX: 20, clientY: 20});
        viz.schema.on["mousemove.shape"](node.datum, 0, undefined, event);
        await rendered();
        steps.tooltip = Array.from(document.querySelectorAll(".d3plus-tooltip"))
          .map(el => el.textContent.replace(/\s+/g, " "))
          .join("|");
        viz.schema.on["mouseleave.shape"](node.datum, 0);
        if (action.startsWith("legend")) {
          const entries = viz._legendClass._data;
          const entry = entries.find(e => [].concat(e.id).includes("Ada"));
          viz.schema.on["click.legend"](entry, 0, undefined, event);
        } else {
          const click = new MouseEvent("click", {clientX: 20, clientY: 20});
          viz.schema.on["click.shape"](node.datum, 0, undefined, click);
        }
        await rendered();
        steps.opened = drawn();
        steps.backOpen = backShown();
        steps.announce = viz._keyboardNav?.live?.textContent;
        const flat = list =>
          list.flatMap(n => (n.children ? [n, ...flat(n.children)] : [n]));
        const scene = flat(viz._chartScene);
        steps.hulls = scene.filter(n => /cluster-hull/.test(`${n.key}`)).length;
        if (action === "member") {
          const member = scene.find(n => n.key === "network-Circle-Ben");
          viz.schema.on["click.shape"](member.datum, 0, undefined, event);
          await rendered();
          steps.focus = viz._focus;
        }
        if (action === "hull" || action === "name") {
          const target =
            action === "hull"
              ? scene.find(n => /cluster-hull/.test(`${n.key}`))
              : scene.find(
                  n =>
                    /cluster-label/.test(`${n.key}`) &&
                    n.type === "text" &&
                    n.interactive,
                );
          steps.targetAria = target.aria?.label;
          viz.schema.on["mousemove.shape"](target.datum, 0, undefined, event);
          steps.hullTooltip = Array.from(
            document.querySelectorAll(".d3plus-tooltip"),
          )
            .filter(el => getComputedStyle(el).opacity !== "0")
            .map(el => el.textContent)
            .join("");
          viz.schema.on["click.shape"](target.datum, 0, undefined, event);
          await rendered();
          steps.announceClose = viz._keyboardNav?.live?.textContent;
        }
        if (action === "back") {
          document.querySelector("#viz .back-control").click();
          await rendered();
        }
        if (action.endsWith("zoom")) {
          for (let k = 0; k < 4; k++) {
            document.querySelector("#viz button.zoom-out")?.click();
            await rendered();
          }
        }
        steps.closed = drawn();
        steps.backAfter = backShown();
        resolve(steps);
      } catch (e) {
        reject(e);
      }
    });
  });

const keys = list => list.map(n => n.key);

for (const renderer of ["svg", "canvas"]) {
  it(`Network clusterCollapse (${renderer}): one node per cluster, named for it`, async () => {
    const r = await render(box, draw, [{nodes, links}, {}, renderer, "back"]);
    assert.deepStrictEqual(keys(r.collapsed), [
      "Ada,Ben,Cleo,Dev,Eli",
      "Fay,Gus,Hana,Ivo,Jun",
      "Kai,Lea,Mo,Nia,Omar",
    ]);
    if (renderer === "svg")
      assert.strictEqual(r.collapsed[0].aria, "Ada cluster, 5 nodes.");
    assert.match(r.tooltip, /Ada cluster/);
    assert.match(r.tooltip, /Nodes ?5/);
    assert.match(r.tooltip, /\+2 more/);
    assert.match(r.tooltip, /Click to Expand/);
    assert.strictEqual(r.backBefore, false);
  });

  it(`Network clusterCollapse (${renderer}): a click opens a cluster, Back closes it`, async () => {
    const r = await render(box, draw, [{nodes, links}, {}, renderer, "back"]);
    assert.deepStrictEqual(keys(r.opened), [
      "Ada",
      "Ben",
      "Cleo",
      "Dev",
      "Eli",
      "Fay,Gus,Hana,Ivo,Jun",
      "Kai,Lea,Mo,Nia,Omar",
    ]);
    assert.strictEqual(r.backOpen, true);
    assert.strictEqual(r.announce, "Ada cluster expanded");
    assert.deepStrictEqual(keys(r.closed), keys(r.collapsed));
    assert.strictEqual(r.backAfter, false);
  });

  it(`Network clusterCollapse (${renderer}): a legend click opens a cluster, zooming out closes it`, async () => {
    const r = await render(box, draw, [
      {nodes, links},
      {},
      renderer,
      "legend zoom",
    ]);
    assert.strictEqual(r.opened.length, 7);
    assert.deepStrictEqual(keys(r.closed), keys(r.collapsed));
    assert.strictEqual(r.backAfter, false);
  });

  it(`Network clusterCollapse (${renderer}): collapseZoom false keeps it open when zooming out`, async () => {
    const r = await render(box, draw, [
      {nodes, links},
      {clusterConfig: {collapseZoom: false}},
      renderer,
      "zoom",
    ]);
    assert.strictEqual(r.opened.length, 7);
    assert.strictEqual(r.closed.length, 7);
    assert.strictEqual(r.backAfter, true);
  });
}

for (const renderer of ["svg", "canvas"]) {
  it(`Network clusterCollapse (${renderer}): an open cluster's hull closes it`, async () => {
    const r = await render(box, draw, [{nodes, links}, {}, renderer, "hull"]);
    assert.strictEqual(r.hulls, 1);
    assert.strictEqual(r.targetAria, "Collapse Ada cluster");
    assert.match(r.hullTooltip, /Ada cluster.*Click to Collapse/);
    assert.deepStrictEqual(keys(r.closed), keys(r.collapsed));
    assert.strictEqual(r.backAfter, false);
    assert.strictEqual(r.announceClose, "Ada cluster collapsed");
  });

  it(`Network clusterCollapse (${renderer}): an open cluster's name closes it`, async () => {
    const r = await render(box, draw, [{nodes, links}, {}, renderer, "name"]);
    assert.deepStrictEqual(keys(r.closed), keys(r.collapsed));
    assert.strictEqual(r.backAfter, false);
  });

  it(`Network clusterCollapse (${renderer}): a member's click focuses it, the cluster stays open`, async () => {
    const r = await render(box, draw, [{nodes, links}, {}, renderer, "member"]);
    assert.strictEqual(r.focus, "Ben");
    assert.strictEqual(r.closed.length, 7);
    assert.strictEqual(r.backAfter, true);
  });

  it(`Network clusterCollapse (${renderer}): a real click on the hull closes it, one on a member doesn't`, () =>
    withPage(box, async page => {
      await page.evaluate(
        ([data, r]) =>
          new Promise(resolve => {
            window.__viz = new window.d3plus.Network()
              .select("#viz")
              .renderer(r)
              .duration(0)
              .nodes(data.nodes)
              .links(data.links)
              .clusterCollapse(true)
              .zoom(false)
              .render(resolve);
          }),
        [{nodes, links}, renderer],
      );
      // Opens Ada's cluster, then finds a point on its hull and one on Ben.
      const spots = () =>
        page.evaluate(
          () =>
            new Promise(resolve => {
              const viz = window.__viz;
              const surface = document.querySelector("#viz canvas, #viz svg");
              const rect = surface.getBoundingClientRect();
              const find = test => {
                for (let y = 4; y < rect.height; y += 6)
                  for (let x = 4; x < rect.width; x += 6) {
                    const pick = viz._sceneRenderer.pick([x, y]);
                    if (pick && test(`${pick.node.key}`))
                      return [rect.left + x, rect.top + y];
                  }
                return null;
              };
              setTimeout(
                () =>
                  resolve({
                    hull: find(k => /cluster-hull/.test(k)),
                    ben: find(k => k === "network-Circle-Ben"),
                    open: [...viz.ctx.clusterOpen.keys()],
                  }),
                // Once any transition is done: a click during one is ignored.
                Math.max(250, (viz._transitionEndsAt ?? 0) - Date.now() + 100),
              );
            }),
        );
      await page.evaluate(() => {
        const viz = window.__viz;
        const node = viz._chartScene.find(
          n => n.key === "network-Circle-Ada,Ben,Cleo,Dev,Eli",
        );
        viz.schema.on["click.shape"](
          node.datum,
          0,
          undefined,
          new MouseEvent("click"),
        );
      });
      const opened = await spots();
      assert.deepStrictEqual(opened.open, ["Ada"]);
      assert.ok(opened.hull && opened.ben, JSON.stringify(opened));
      await page.mouse.click(...opened.ben);
      const afterMember = await spots();
      assert.deepStrictEqual(afterMember.open, ["Ada"], "a member click");
      await page.mouse.click(...afterMember.hull);
      const afterHull = await spots();
      assert.deepStrictEqual(afterHull.open, [], "a hull click");
    }));
}

// The link from Ada weighs more, so tooltips list each node's links.
const weighted = links.map(l => ({...l, w: l.source === "Ada" ? 3 : 1}));

for (const renderer of ["svg", "canvas"])
  it(`Network clusterCollapse (${renderer}): the hull's tooltip is its closed node's, a member's its own, none while dragging`, () =>
    withPage(box, async page => {
      await page.evaluate(
        ([data, r]) =>
          new Promise(resolve => {
            window.__viz = new window.d3plus.Network()
              .select("#viz")
              .renderer(r)
              .duration(0)
              .nodes(data.nodes)
              .links(data.links)
              .linkSize(d => d.w)
              .clusterCollapse(true)
              .render(resolve);
          }),
        [{nodes, links: weighted}, renderer],
      );
      await page.evaluate(() => {
        const viz = window.__viz;
        const node = viz._chartScene.find(
          n => n.key === "network-Circle-Ada,Ben,Cleo,Dev,Eli",
        );
        viz.schema.on["click.shape"](
          node.datum,
          0,
          undefined,
          new MouseEvent("click"),
        );
      });
      // Once any transition is done, a point on the hull and one on Ben.
      const spots = await page.evaluate(
        () =>
          new Promise(resolve => {
            const viz = window.__viz;
            const wait = Math.max(
              300,
              (viz._transitionEndsAt ?? 0) - Date.now() + 100,
            );
            setTimeout(() => {
              const surface = document.querySelector("#viz canvas, #viz svg");
              const rect = surface.getBoundingClientRect();
              const find = test => {
                for (let y = 4; y < rect.height; y += 6)
                  for (let x = 4; x < rect.width; x += 6) {
                    const pick = viz._sceneRenderer.pick([x, y]);
                    if (pick && test(`${pick.node.key}`))
                      return [rect.left + x, rect.top + y];
                  }
                return null;
              };
              resolve({
                hull: find(k => /cluster-hull/.test(k)),
                ben: find(k => k === "network-Circle-Ben"),
              });
            }, wait);
          }),
      );
      assert.ok(spots.hull && spots.ben, JSON.stringify(spots));
      const tip = () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll(".d3plus-tooltip"))
            .filter(el => getComputedStyle(el).opacity !== "0")
            .map(el => el.textContent.replace(/\s+/g, " "))
            .join("|"),
        );
      const cursor = () =>
        page.evaluate(
          () =>
            document.querySelector("#viz canvas")?.style.cursor ||
            getComputedStyle(document.querySelector("#viz svg")).cursor,
        );
      await page.mouse.move(spots.hull[0] - 2, spots.hull[1]);
      await page.mouse.move(...spots.hull, {steps: 2});
      await page.waitForTimeout(200);
      const hull = await tip();
      assert.match(hull, /Ada cluster/);
      assert.match(hull, /Nodes ?5/);
      assert.match(hull, /\+2 more/);
      assert.match(hull, /Fay cluster/, "its connection rows");
      assert.match(hull, /Click to Collapse/);
      assert.doesNotMatch(hull, /Click to Expand/);
      assert.strictEqual(await cursor(), "pointer");
      // A member's own circle shows the member's tooltip.
      await page.mouse.move(...spots.ben, {steps: 4});
      await page.waitForTimeout(200);
      const ben = await tip();
      assert.match(ben, /Ben/);
      assert.doesNotMatch(ben, /Click to Collapse|Nodes ?5/);
      // Back on the hull, then dragging from it (a pan): no tooltip.
      await page.mouse.move(...spots.hull, {steps: 4});
      await page.waitForTimeout(200);
      assert.match(await tip(), /Click to Collapse/);
      await page.mouse.down();
      for (let i = 1; i <= 6; i++) {
        await page.mouse.move(spots.hull[0] + i * 8, spots.hull[1] + i * 4);
        await page.waitForTimeout(20);
      }
      await page.waitForTimeout(100);
      assert.strictEqual(await tip(), "", "no tooltip while panning");
      await page.mouse.up();
      // Dragging a member: no tooltip either.
      await page.waitForTimeout(300);
      const benNow = await page.evaluate(() => {
        const viz = window.__viz;
        const surface = document.querySelector("#viz canvas, #viz svg");
        const rect = surface.getBoundingClientRect();
        for (let y = 4; y < rect.height; y += 6)
          for (let x = 4; x < rect.width; x += 6) {
            const pick = viz._sceneRenderer.pick([x, y]);
            if (pick && pick.node.key === "network-Circle-Ben")
              return [rect.left + x, rect.top + y];
          }
        return null;
      });
      await page.mouse.move(...benNow, {steps: 2});
      await page.mouse.down();
      for (let i = 1; i <= 6; i++) {
        await page.mouse.move(benNow[0] + i * 8, benNow[1] + i * 4);
        await page.waitForTimeout(20);
      }
      await page.waitForTimeout(100);
      assert.strictEqual(await tip(), "", "no tooltip while dragging");
      await page.mouse.up();
    }));

for (const renderer of ["svg", "canvas"])
  it(`Network clusterCollapse (${renderer}): hovering the hull dims what lies outside the cluster`, () =>
    withPage(box, async page => {
      await page.evaluate(
        ([data, r]) =>
          new Promise(resolve => {
            window.__viz = new window.d3plus.Network()
              .select("#viz")
              .renderer(r)
              .duration(0)
              .nodes(data.nodes)
              .links(data.links)
              .clusterCollapse(true)
              .render(resolve);
          }),
        [{nodes, links}, renderer],
      );
      await page.evaluate(() => {
        const viz = window.__viz;
        const node = viz._chartScene.find(
          n => n.key === "network-Circle-Ada,Ben,Cleo,Dev,Eli",
        );
        viz.schema.on["click.shape"](
          node.datum,
          0,
          undefined,
          new MouseEvent("click"),
        );
      });
      const settle = () =>
        page.evaluate(
          () =>
            new Promise(resolve => {
              const viz = window.__viz;
              const wait = Math.max(
                250,
                (viz._transitionEndsAt ?? 0) - Date.now() + 100,
              );
              setTimeout(resolve, wait);
            }),
        );
      await settle();
      // A point on the hull, and on Ben.
      const spots = await page.evaluate(() => {
        const viz = window.__viz;
        const surface = document.querySelector("#viz canvas, #viz svg");
        const rect = surface.getBoundingClientRect();
        const find = test => {
          for (let y = 4; y < rect.height; y += 6)
            for (let x = 4; x < rect.width; x += 6) {
              const pick = viz._sceneRenderer.pick([x, y]);
              if (pick && test(`${pick.node.key}`))
                return [rect.left + x, rect.top + y];
            }
          return null;
        };
        return {
          hull: find(k => /cluster-hull/.test(k)),
          ben: find(k => k === "network-Circle-Ben"),
          away: [rect.right + 40, rect.top + 20],
        };
      });
      // Each painted mark's opacity, by key.
      const opacity = () =>
        page.evaluate(() => {
          const out = {};
          const walk = n => {
            (n.children ?? []).forEach(walk);
            const key = `${n.key}`;
            if (
              /^network-(Circle-|link-)/.test(key) ||
              /cluster-hull/.test(key)
            )
              out[key] = n.paint?.opacity ?? 1;
          };
          walk(window.__viz.toScene().root);
          return out;
        });
      const pick = (o, test) =>
        Object.entries(o)
          .filter(([k]) => test(k))
          .map(([, v]) => v);
      const inside = k =>
        /^network-link-(Ada|Ben|Cleo|Dev|Eli)-(Ada|Ben|Cleo|Dev|Eli)-/.test(k);
      const outsideLink = k => /^network-link-.*(Fay,Gus|Kai,Lea)/.test(k);
      await page.mouse.move(spots.hull[0] - 2, spots.hull[1]);
      await page.mouse.move(...spots.hull, {steps: 2});
      await page.waitForTimeout(250);
      const lit = await opacity();
      assert.strictEqual(lit["network-Circle-Ben"], 1);
      assert.ok(
        pick(lit, inside).length > 0 && pick(lit, inside).every(v => v === 1),
      );
      assert.ok(
        lit["network-Circle-Fay,Gus,Hana,Ivo,Jun"] < 1,
        "outside node dims",
      );
      assert.ok(
        pick(lit, outsideLink).every(v => v < 1),
        "outside links dim",
      );
      assert.strictEqual(pick(lit, k => /cluster-hull/.test(k))[0], 1);
      // Straight from the hull onto a member: the member's own hover.
      await page.mouse.move(...spots.hull, {steps: 2});
      await page.waitForTimeout(100);
      await page.mouse.move(...spots.ben);
      await page.waitForTimeout(250);
      const member = await opacity();
      assert.strictEqual(member["network-Circle-Ben"], 1);
      assert.ok(member["network-Circle-Kai,Lea,Mo,Nia,Omar"] < 1);
      // Off the chart: nothing dims.
      await page.mouse.move(...spots.away, {steps: 3});
      await page.waitForTimeout(250);
      const off = await opacity();
      assert.ok(
        Object.values(off).every(v => v === 1),
        JSON.stringify(off),
      );
      // A click on the hull closes it, and nothing stays dimmed.
      await page.mouse.move(...spots.hull, {steps: 3});
      await page.waitForTimeout(250);
      await page.mouse.click(...spots.hull);
      await settle();
      const closed = await opacity();
      assert.ok(!("network-Circle-Ben" in closed), "closed");
      assert.ok(
        Object.values(closed).every(v => v === 1),
        JSON.stringify(closed),
      );
    }));
