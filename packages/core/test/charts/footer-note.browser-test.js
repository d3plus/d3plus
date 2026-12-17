import {it} from "vitest";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `note` and `footer` in Chromium, on both renderers: the note under the
    subtitle and above the total; the footer under the timeline at the very
    bottom; both themed, kept in saved files, and drawn once for small
    multiples and a Dashboard; the attribution stays beside the footer.
*/

const box = "<div id='viz' style='width:640px;height:400px'></div>";

const PRELUDE = `
  const done = chart => new Promise(resolve => chart.select("#viz").duration(0).render(resolve));
  const settle = () => new Promise(r => setTimeout(r, 400));
  const entries = chart => {
    const out = [];
    const walk = (list, ox, oy) => list.forEach(n => {
      const t = n.transform || {};
      const x = ox + (t.x || 0), y = oy + (t.y || 0);
      out.push({n, x, y});
      if (n.children) walk(n.children, x, y);
    });
    walk(chart._sceneRenderer._scene.root.children, 0, 0);
    return out;
  };
  const block = (chart, key) => {
    const found = entries(chart).filter(e => e.n.key === key);
    return found.map(e => ({y: e.y, text: e.n.lines.map(l => l.text).join(" "), fill: e.n.paint.fill, size: e.n.font.size, anchor: e.n.font.anchor, center: e.x + e.n.x + e.n.lines[0].x}));
  };
  const rows = [];
  ["A", "B"].forEach((id, k) => [2021, 2022, 2023].forEach(year => rows.push({id, year, value: 10 + k * 5 + year - 2021})));
`;

function page(body, arg) {
  return render(
    box,
    new Function("arg", `return (async () => { ${PRELUDE} ${body} })()`),
    arg,
  );
}

for (const renderer of ["svg", "canvas"]) {
  it(`note sits between the subtitle and the total; footer under the timeline (${renderer})`, async () => {
    const res = await page(
      `const chart = new d3plus.BarChart()
        .renderer(arg)
        .data(rows).groupBy("id").x("year").y("value").time("year")
        .title("Title").subtitle("Subtitle").total(d => d.value)
        .note("Millions of dollars")
        .footer(data => "Source: Agency, " + data.length + " rows");
      await done(chart);
      await settle();
      return {
        title: block(chart, "viz-title"),
        subtitle: block(chart, "viz-subtitle"),
        total: block(chart, "viz-total"),
        note: block(chart, "viz-note"),
        footer: block(chart, "viz-footer"),
        top: chart._margin.top,
        bottom: chart._margin.bottom,
        timeline: chart._timelineClass.outerBounds().height,
      };`,
      renderer,
    );
    assert.strictEqual(res.note.length, 1);
    assert.strictEqual(res.note[0].text, "Millions of dollars");
    assert.ok(res.note[0].y > res.subtitle[0].y, "below the subtitle");
    assert.ok(res.note[0].y < res.total[0].y, "above the total");
    assert.ok(res.note[0].y < res.top, "above the chart body");
    assert.strictEqual(res.footer.length, 1);
    assert.ok(res.footer[0].text.includes("Source: Agency"));
    assert.ok(res.footer[0].text.includes("rows"), "a function of the data");
    assert.ok(res.footer[0].y > 400 - res.bottom, "in the bottom margin");
    assert.ok(res.timeline > 0, "draws a timeline");
    assert.ok(
      res.footer[0].y > 400 - res.bottom + res.timeline,
      `under the timeline, at the very bottom: ${res.footer[0].y}`,
    );
    for (const key of ["note", "footer"]) {
      const [line] = res[key];
      assert.strictEqual(line.anchor, "middle", `the ${key} is centered`);
      assert.ok(
        Math.abs(line.center - res.title[0].center) < 2,
        `the ${key} centers under the title: ${line.center} vs ${res.title[0].center}`,
      );
    }
  });
}

it("footer and note are kept in a saved SVG, on both renderers", async () => {
  for (const renderer of ["svg", "canvas"]) {
    const text = await page(
      `const chart = new d3plus.Treemap()
        .renderer(arg)
        .data(rows).groupBy("id").sum("value")
        .note("Units: dollars").footer("Source: Agency");
      await done(chart);
      return d3plus.svgForSave(chart, false).textContent;`,
      renderer,
    );
    assert.ok(text.includes("Units: dollars"), `${renderer} keeps the note`);
    assert.ok(text.includes("Source: Agency"), `${renderer} keeps the footer`);
  }
});

it("the footer and note follow the theme", async () => {
  const res = await page(
    `const chart = new d3plus.Pie()
      .theme("dark")
      .data(rows).groupBy("id").value("value")
      .note("Units").footer("Source");
    await done(chart);
    return {
      note: block(chart, "viz-note")[0].fill,
      footer: block(chart, "viz-footer")[0].fill,
      text: chart._theme.text,
      muted: chart._theme.textMuted,
    };`,
  );
  assert.strictEqual(res.footer, res.muted, "the footer is muted");
  assert.strictEqual(res.note, res.text, "the note takes the text color");
});

it("the attribution sits above the footer", async () => {
  const res = await page(
    `const chart = new d3plus.Treemap()
      .data(rows).groupBy("id").sum("value")
      .attribution("Data credit").footer("Source: Agency");
    await done(chart);
    const credit = document.querySelector("#viz .d3plus-attribution").getBoundingClientRect();
    const host = document.querySelector("#viz").getBoundingClientRect();
    return {creditBottom: credit.bottom - host.top, footer: block(chart, "viz-footer")[0].y};`,
  );
  assert.ok(
    res.creditBottom <= res.footer,
    `credit ${res.creditBottom} above the footer ${res.footer}`,
  );
});

it("small multiples and a Dashboard draw the note and footer once", async () => {
  const res = await page(
    `const facets = new d3plus.BarChart()
      .data(rows).groupBy("id").x("year").y("value").facet("id")
      .note("Units").footer("Source");
    await done(facets);
    const faceted = {note: block(facets, "viz-note").length, footer: block(facets, "viz-footer").length};
    document.querySelector("#viz").innerHTML = "";
    const dashboard = new d3plus.Dashboard()
      .note("Units").footer("Source")
      .charts([
        {chart: "BarChart", config: {data: rows, groupBy: "id", x: "year", y: "value"}},
        {chart: "Pie", config: {data: rows, groupBy: "id", value: "value"}},
      ]);
    await done(dashboard);
    await settle();
    await settle();
    const saved = dashboard.toSVGString();
    const count = (s, t) => s.split(t).length - 1;
    const keys = node => [node.key, ...(node.children || []).flatMap(keys)];
    const footers = chart => keys(chart.toScene().root).filter(k => k === "viz-footer").length;
    return {
      faceted,
      dashboard: {note: block(dashboard, "viz-note").length, footer: block(dashboard, "viz-footer").length},
      children: dashboard._dashboard.children.map(c => footers(c.chart)),
      saved: count(saved, ">Source<"),
    };`,
  );
  assert.deepStrictEqual(res.faceted, {note: 1, footer: 1});
  assert.deepStrictEqual(res.dashboard, {note: 1, footer: 1});
  assert.strictEqual(res.children.length, 2);
  assert.ok(
    res.children.every(n => !n),
    "the dashboard's charts draw none",
  );
  assert.strictEqual(res.saved, 1, "the saved dashboard holds the footer once");
});
