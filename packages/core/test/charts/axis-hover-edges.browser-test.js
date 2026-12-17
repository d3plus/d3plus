import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {openPage} from "~test/browser/page.js";

/**
    An axis hover badge wider or taller than the room its axis claimed stays
    inside the chart: on a y axis with short tick labels and no title, on a
    right-hand y2 axis, at either end of an x axis, on a top x2 axis, and on a
    horizontal bar chart, on both backends. A badge away from the edges stays
    centered on its value.
*/

/** Opens a page and renders `kind` with `calls` (`[method, ...args]` pairs) into a 600×400 #viz. */
async function chart(kind, calls, renderer) {
  const opened = await openPage(
    '<div id="viz" style="width:600px;height:400px;font-family:sans-serif;"></div>',
  );
  await opened.page.evaluate(
    ([kind, calls, renderer]) =>
      new Promise(resolve => {
        const viz = new window.d3plus[kind]();
        for (const [method, ...args] of JSON.parse(JSON.stringify(calls)))
          viz[method](...args);
        window.__viz = viz;
        window.__surface = renderer === "canvas" ? "canvas" : "svg";
        viz.renderer(renderer).duration(0).select("#viz").render(resolve);
      }),
    [kind, calls, renderer],
  );
  return opened;
}

/**
    Client coordinates of the first mark whose key matches `pattern`: a
    circle's center, a rect's center, or (with `index`) a Line's
    interaction point.
*/
function markPoint(page, pattern, index) {
  return page.evaluate(
    ([pattern, index]) => {
      const viz = window.__viz;
      let found;
      const walk = nodes =>
        nodes.forEach(n => {
          if (
            !found &&
            new RegExp(pattern).test(String(n.key)) &&
            !n.interactionGroup &&
            (n.type === "circle" ||
              n.type === "rect" ||
              (index !== undefined && n.interactionPoints))
          )
            found = n;
          if (n.children) walk(n.children);
        });
      walk(viz._chartScene);
      const t = found.transform || {};
      let x, y;
      if (index !== undefined) ({x, y} = found.interactionPoints[index]);
      else if (found.type === "circle") {
        x = (t.x || 0) + found.cx;
        y = (t.y || 0) + found.cy;
      } else {
        x = (t.x || 0) + found.x + found.width / 2;
        y = (t.y || 0) + found.y + found.height / 2;
      }
      const surface = document
        .querySelector(`#viz ${window.__surface}`)
        .getBoundingClientRect();
      const c = viz._chartTransform || {x: 0, y: 0};
      return [surface.left + c.x + x, surface.top + c.y + y];
    },
    [pattern, index],
  );
}

/**
    After hovering `point`: the surface's size, the plot area, and each
    painted badge's text and box, in surface pixels (from the scene, plus
    from the SVG DOM on that backend).
*/
async function hoverBadges(page, point) {
  await page.mouse.move(5, 5);
  await page.mouse.move(point[0], point[1], {steps: 3});
  await page.waitForTimeout(80);
  return page.evaluate(() => {
    const viz = window.__viz;
    const badges = {};
    const walk = (nodes, o) =>
      nodes.forEach(n => {
        const t = n.transform || {};
        const p = {x: o.x + (t.x || 0), y: o.y + (t.y || 0)};
        const key = String(n.key);
        const box = key.match(/plot-axis-hover-badge-(\w+)-box$/);
        const text = key.match(/plot-axis-hover-badge-(\w+)-text$/);
        if (box)
          badges[box[1]] = {
            ...badges[box[1]],
            x: p.x + n.x,
            y: p.y + n.y,
            width: n.width,
            height: n.height,
          };
        if (text)
          badges[text[1]] = {
            ...badges[text[1]],
            text: n.lines[0].text,
            cx: p.x,
            cy: p.y,
          };
        if (n.children) walk(n.children, p);
      });
    walk([viz._paintedScene.root], {x: 0, y: 0});
    const surface = document
      .querySelector(`#viz ${window.__surface}`)
      .getBoundingClientRect();
    if (window.__surface === "svg")
      for (const [axis, badge] of Object.entries(badges)) {
        const el = document.querySelector(
          `#viz svg [data-key$="plot-axis-hover-badge-${axis}-box"]`,
        );
        const r = el.getBoundingClientRect();
        badge.dom = {
          x: r.left - surface.left,
          y: r.top - surface.top,
          width: r.width,
          height: r.height,
        };
      }
    const c = viz._chartTransform || {x: 0, y: 0};
    const a = viz._plotArea;
    return {
      left: surface.left,
      top: surface.top,
      width: surface.width,
      height: surface.height,
      area: {x: c.x + a.x, y: c.y + a.y, width: a.width, height: a.height},
      badges,
    };
  });
}

/** Asserts `box` lies inside a `width`×`height` surface, within half a pixel. */
function assertInside(box, width, height, message) {
  const e = 0.5;
  const at = `[${box.x}, ${box.y}, ${box.x + box.width}, ${box.y + box.height}]`;
  assert.ok(box.x >= -e, `${message}: ${at} crosses the left edge`);
  assert.ok(box.y >= -e, `${message}: ${at} crosses the top edge`);
  assert.ok(
    box.x + box.width <= width + e,
    `${message}: ${at} crosses the right edge (${width})`,
  );
  assert.ok(
    box.y + box.height <= height + e,
    `${message}: ${at} crosses the bottom edge (${height})`,
  );
}

/** Asserts the `axis` badge reads `text` and lies inside the surface, by the scene and (on SVG) the DOM. */
function assertBadgeInside(result, axis, text) {
  const badge = result.badges[axis];
  assert.ok(badge, `a ${axis} badge is drawn`);
  assert.strictEqual(badge.text, text);
  assertInside(badge, result.width, result.height, `${axis} scene`);
  if (badge.dom)
    assertInside(badge.dom, result.width, result.height, `${axis} svg`);
  assert.ok(
    Math.abs(badge.cx - (badge.x + badge.width / 2)) < 0.5 &&
      Math.abs(badge.cy - (badge.y + badge.height / 2)) < 0.5,
    `the ${axis} badge's text stays centered in its box`,
  );
}

/**
    Each label of `axis` in the last paint, by text: its box in surface
    pixels, its paint opacity, and (on SVG) its element's opacity.
*/
function axisLabels(page, axis) {
  return page.evaluate(axis => {
    const viz = window.__viz;
    const out = {};
    const walk = (nodes, o) =>
      nodes.forEach(n => {
        const t = n.transform || {};
        const p = {x: o.x + (t.x || 0), y: o.y + (t.y || 0), axis: o.axis};
        if (String(n.key).endsWith(`plot-${axis}-axis`)) p.axis = true;
        if (p.axis && n.type === "text" && n.datum?.data && n.lines.length) {
          const line = n.lines[0];
          const shift =
            n.font.anchor === "end"
              ? line.width
              : n.font.anchor === "middle"
                ? line.width / 2
                : 0;
          out[line.text] = {
            x: p.x + n.x + line.x - shift,
            y: p.y + n.y + line.y - n.font.size * 0.8,
            width: line.width,
            height: n.font.size,
            tick: n.datum.data.tick,
            opacity: n.paint?.opacity ?? 1,
          };
        }
        if (n.children) walk(n.children, p);
      });
    walk([viz._paintedScene.root], {x: 0, y: 0, axis: false});
    if (window.__surface === "svg")
      for (const el of document.querySelectorAll(
        `#viz svg [data-key$="plot-${axis}-axis"] text`,
      ))
        if (out[el.textContent])
          out[el.textContent].dom =
            Number(getComputedStyle(el).opacity ?? 1) *
            Number(el.getAttribute("opacity") ?? 1);
    return out;
  }, axis);
}

/** Whether two boxes overlap by more than half a pixel each way. */
const overlaps = (a, b) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.5 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.5;

/** A scatter whose y ticks read single digits, with values wider than any of them. */
const scatter = [
  {id: "a", x: 0.25, y: 0},
  {id: "b", x: 2, y: 7.35},
  {id: "c", x: 3.75, y: 9},
];
const yConfig = {domain: [0, 9], ticks: [0, 3, 6, 9]};

for (const renderer of ["svg", "canvas"]) {
  it(`${renderer}: a y badge wider than the short tick labels stays inside the left edge`, async () => {
    const {page, close} = await chart(
      "Plot",
      [
        ["data", scatter],
        ["groupBy", "id"],
        ["x", "x"],
        ["y", "y"],
        ["yConfig", yConfig],
      ],
      renderer,
    );
    try {
      const point = await markPoint(page, "^b$");
      const result = await hoverBadges(page, point);
      assertBadgeInside(result, "y", "7.35");
      const y = result.badges.y;
      assert.ok(
        y.x + y.width > result.area.x + 0.5,
        "the badge reaches into the plot",
      );
      assert.ok(
        Math.abs(y.y + y.height / 2 - (point[1] - result.top)) < 0.5,
        "and stays centered on its value along the axis",
      );
      const x = result.badges.x;
      assert.ok(
        Math.abs(x.x + x.width / 2 - (point[0] - result.left)) < 0.5,
        "the x badge away from the edges stays centered on its value",
      );
    } finally {
      await close();
    }
  });

  it(`${renderer}: badges at the plot's corners stay inside the chart`, async () => {
    const {page, close} = await chart(
      "Plot",
      [
        ["data", scatter],
        ["groupBy", "id"],
        ["x", "x"],
        ["y", "y"],
        ["xConfig", {domain: [0.25, 3.75]}],
        ["yConfig", yConfig],
      ],
      renderer,
    );
    try {
      const low = await hoverBadges(page, await markPoint(page, "^a$"));
      assertBadgeInside(low, "x", "0.25");
      assertBadgeInside(low, "y", "0");
      const high = await hoverBadges(page, await markPoint(page, "^c$"));
      assertBadgeInside(high, "x", "3.75");
      assertBadgeInside(high, "y", "9");
    } finally {
      await close();
    }
  });

  it(`${renderer}: a y2 badge wider than its tick labels stays inside the right edge`, async () => {
    const data = [
      {id: "alpha", year: 2004, a: 7},
      {id: "alpha", year: 2005, a: 25},
      {id: "alpha", year: 2006, a: 13},
      {id: "beta", year: 2004, b: 3000},
      {id: "beta", year: 2005, b: 7350},
      {id: "beta", year: 2006, b: 9000},
    ];
    const {page, close} = await chart(
      "LinePlot",
      [
        ["data", data],
        ["groupBy", "id"],
        ["x", "year"],
        ["y", "a"],
        ["y2", "b"],
        ["y2Config", {domain: [0, 9000], ticks: [0, 3000, 6000, 9000]}],
        ["tooltipShared", false],
      ],
      renderer,
    );
    try {
      const result = await hoverBadges(page, await markPoint(page, "beta", 1));
      assertBadgeInside(result, "y2", "7.35k");
    } finally {
      await close();
    }
  });

  it(`${renderer}: x2 badges at either end stay inside the chart`, async () => {
    const {page, close} = await chart(
      "Plot",
      [
        [
          "data",
          [
            {id: "a", x: 1, y: 2},
            {id: "b", x: 3, y: 8},
            {id: "c", x2: 0.25, y: 4},
            {id: "d", x2: 3.75, y: 10},
          ],
        ],
        ["groupBy", "id"],
        ["x", "x"],
        ["x2", "x2"],
        ["y", "y"],
        ["x2Config", {domain: [0.25, 3.75]}],
      ],
      renderer,
    );
    try {
      const right = await hoverBadges(page, await markPoint(page, "^d$"));
      assertBadgeInside(right, "x2", "3.75");
      const left = await hoverBadges(page, await markPoint(page, "^c$"));
      assertBadgeInside(left, "x2", "0.25");
    } finally {
      await close();
    }
  });

  it(`${renderer}: a horizontal bar's x badge stays inside the right edge`, async () => {
    const {page, close} = await chart(
      "BarChart",
      [
        [
          "data",
          [
            {id: "alpha", value: 4500},
            {id: "beta", value: 7250},
            {id: "gamma", value: 9750},
          ],
        ],
        ["groupBy", "id"],
        ["discrete", "y"],
        ["x", "value"],
        ["y", "id"],
        ["xConfig", {domain: [0, 9750], ticks: [0, 2000, 4000, 6000, 8000]}],
      ],
      renderer,
    );
    try {
      const result = await hoverBadges(page, await markPoint(page, "gamma"));
      assertBadgeInside(result, "x", "9.75k");
    } finally {
      await close();
    }
  });

  it(`${renderer}: labels drawn between set ticks hide under a moved badge`, async () => {
    const {page, close} = await chart(
      "Plot",
      [
        ["data", scatter],
        ["groupBy", "id"],
        ["x", "x"],
        ["y", "y"],
        ["xConfig", {domain: [0.25, 3.75], ticks: [1, 2, 3]}],
        ["yConfig", yConfig],
      ],
      renderer,
    );
    try {
      const before = await axisLabels(page, "x");
      assert.strictEqual(before["3.6"]?.tick, false, "3.6 is a label only");
      const result = await hoverBadges(page, await markPoint(page, "^c$"));
      assertBadgeInside(result, "x", "3.75");
      const during = await axisLabels(page, "x");
      const label = during["3.6"];
      assert.ok(overlaps(result.badges.x, label), "the badge reaches 3.6");
      assert.strictEqual(label.opacity, 0, "3.6 hides under the badge");
      if (label.dom !== undefined) assert.strictEqual(label.dom, 0, "in svg");
      for (const [text, other] of Object.entries(during))
        if (!overlaps(result.badges.x, other))
          assert.notStrictEqual(other.opacity, 0, `"${text}" still shows`);
      await page.mouse.move(5, 5);
      await page.waitForTimeout(80);
      const after = await axisLabels(page, "x");
      assert.notStrictEqual(after["3.6"].opacity, 0, "3.6 shows again");
    } finally {
      await close();
    }
  });
}
