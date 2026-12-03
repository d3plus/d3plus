import {it} from "vitest";
import {commands, userEvent} from "vitest/browser";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `rangeSelector`: a row of buttons at an overview chart's top-right, in
    place of its zoom buttons, that move its band (and so the linked charts'
    window) to a recent window. An overview on a time axis shows the default
    buttons unasked; a real click and the keyboard both press them, the
    pressed button follows the window however it changes (a band key, a
    linked chart's zoom or reset), labels and spoken labels follow the
    locale, a button covering all the data is hidden, and the overview's
    plot starts below the row. Every other chart (a lone chart, a linked
    follower, small multiples) ignores the option. Both backends.
*/

const box = `
  <div id='main' style='width:640px;height:280px'></div>
  <div id='ov' style='width:640px;height:140px'></div>`;
const DAY = 864e5;

/** Daily rows: `days` of them from `start`. */
function series(start = new Date(2021, 0, 1), days = 1000) {
  const rows = [];
  for (let i = 0; i < days; i++)
    rows.push({
      id: "s",
      date: new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + i,
      ),
      value: 100 + i / 4 + 30 * Math.sin(i / 45),
    });
  return rows;
}

/**
    Draws a main LinePlot linked to an overview AreaPlot, on `window.main`
    and `window.ov`: the main chart first (it draws before the overview joins
    the group), or the overview first with `config.overviewFirst`.
    `config.ov` and `config.main` add to each chart's config; `config.days`
    shortens the data.
*/
function draw(renderer, config = {}) {
  return render(
    config.ovWidth
      ? box.replace(
          "id='ov' style='width:640px",
          `id='ov' style='width:${config.ovWidth}px`,
        )
      : box,
    async ({renderer, config, rows}) => {
      window.rows = rows.map(r => ({...r, date: new Date(r.date)}));
      const group = "range-" + Math.random();
      const make = (Chart, sel, extra) =>
        new Promise(resolve => {
          const chart = new window.d3plus[Chart]()
            .data(window.rows)
            .groupBy("id")
            .x("date")
            .time("date")
            .y("value")
            .timeline(false)
            .legend(false)
            .duration(0)
            .config(extra)
            .renderer(renderer);
          chart.select(sel).render(() => resolve(chart));
        });
      const main = () =>
        make("LinePlot", "#main", {link: group, ...config.main});
      const ov = () =>
        make("AreaPlot", "#ov", {
          link: {group, zoom: "overview"},
          ...config.ov,
        });
      if (config.overviewFirst) {
        window.ov = await ov();
        window.main = await main();
      } else {
        window.main = await main();
        window.ov = await ov();
      }
    },
    {
      renderer,
      config,
      rows: series(undefined, config.days).map(r => ({...r, date: +r.date})),
    },
  );
}

const frames = () =>
  new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const buttons = (sel = "#ov") => [
  ...document.querySelectorAll(`${sel} .d3plus-range-button`),
];
const pressed = () =>
  buttons()
    .filter(b => b.getAttribute("aria-pressed") === "true")
    .map(b => b.textContent);
const xOf = chart => chart._xAxis._d3Scale.domain().map(Number);
const span = d => Math.abs(d[1] - d[0]);
const lastDate = () => +window.rows[window.rows.length - 1].date;

/** Clicks an element with the real pointer. */
async function realClick(el) {
  const r = el.getBoundingClientRect();
  await commands.mouseClick(r.left + r.width / 2, r.top + r.height / 2);
  await frames();
}

/** The band's left and right edges as dates, from the overview's own x axis. */
function bandDates() {
  const {ov} = window;
  const band = document
    .querySelector("#ov .d3plus-overview-band")
    .getBoundingClientRect();
  const host = ov._select.node().getBoundingClientRect();
  const at = x =>
    +ov._xAxis._d3Scale.invert(x - host.left - ov._chartTransform.x);
  return [at(band.left), at(band.right)];
}

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] an overview shows the default buttons at its top-right, left of its zoom buttons, and a button moves the band and the linked chart`, async () => {
    await draw(renderer);
    const row = document.querySelector("#ov .d3plus-range-selector");
    assert.strictEqual(row.getAttribute("role"), "group");
    assert.strictEqual(row.getAttribute("aria-label"), "Range");
    assert.deepStrictEqual(
      buttons().map(b => [
        b.tagName,
        b.textContent,
        b.getAttribute("aria-label"),
      ]),
      [
        ["BUTTON", "1M", "Last month"],
        ["BUTTON", "6M", "Last 6 months"],
        ["BUTTON", "YTD", "Year to date"],
        ["BUTTON", "1Y", "Last year"],
        ["BUTTON", "All", "Full range"],
      ],
    );
    const chart = document.querySelector("#ov").getBoundingClientRect();
    const all = buttons().map(b => b.getBoundingClientRect());
    const more = document.querySelector("#ov .zoom-more");
    assert.ok(
      more.getBoundingClientRect().right > chart.right - 10 &&
        all[0].top - chart.top < 10,
      "in the top-right corner, More Controls last",
    );
    const zoomIn = document.querySelector("#ov .zoom-in");
    assert.ok(
      all.at(-1).right <= zoomIn.getBoundingClientRect().left,
      "left of the zoom buttons",
    );
    assert.deepStrictEqual(
      [...document.querySelectorAll("#ov button.zoom-control")].map(
        b => b.classList[1],
      ),
      ["zoom-in", "zoom-out", "zoom-reset", "zoom-more"],
      "the zoom buttons stay",
    );
    assert.strictEqual(
      buttons("#main").length,
      0,
      "the linked chart shows none",
    );
    assert.deepStrictEqual(pressed(), ["All"], "All shows at first");
    const ovDomain = xOf(window.ov);

    await realClick(buttons()[1]);
    const six = xOf(window.main);
    const start = new Date(lastDate());
    start.setMonth(start.getMonth() - 6);
    assert.ok(
      Math.abs(six[0] - +start) < DAY && Math.abs(six[1] - lastDate()) < DAY,
      `6M shows the last six months on the linked chart (${six.map(d => new Date(d).toISOString())})`,
    );
    assert.deepStrictEqual(pressed(), ["6M"]);
    assert.ok(buttons()[1].classList.contains("active"));
    const band = bandDates();
    assert.ok(
      Math.abs(band[0] - six[0]) < 3 * DAY &&
        Math.abs(band[1] - six[1]) < 3 * DAY,
      "the band spans the same dates",
    );
    assert.deepStrictEqual(
      xOf(window.ov),
      ovDomain,
      "the overview keeps its view",
    );

    await realClick(buttons()[4]);
    assert.deepStrictEqual(pressed(), ["All"]);
    assert.strictEqual(
      span(xOf(window.main)),
      span(ovDomain),
      "All shows everything",
    );
  });

  it(`[${renderer}] the pressed button follows the band's keys and the linked chart's zoom and reset`, async () => {
    await draw(renderer);
    await realClick(buttons()[0]);
    assert.deepStrictEqual(pressed(), ["1M"]);
    const band = document.querySelector("#ov .d3plus-overview-band");
    band.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await frames();
    assert.deepStrictEqual(pressed(), [], "moving the band releases it");
    await realClick(buttons()[1]);
    assert.deepStrictEqual(pressed(), ["6M"]);
    document.querySelector("#main .zoom-in").click();
    await frames();
    assert.deepStrictEqual(pressed(), [], "zooming the linked chart too");
    document.querySelector("#main .zoom-reset").click();
    await frames();
    assert.deepStrictEqual(pressed(), ["All"], "its reset presses All");
    await realClick(buttons()[2]);
    const o = document
      .querySelector("#ov .d3plus-overview")
      .getBoundingClientRect();
    document.querySelector("#ov .d3plus-overview").dispatchEvent(
      new MouseEvent("dblclick", {
        bubbles: true,
        cancelable: true,
        clientX: o.left + 20,
        clientY: o.top + o.height / 2,
      }),
    );
    await frames();
    assert.deepStrictEqual(pressed(), ["All"], "so does a double-click");
  });

  it(`[${renderer}] the keyboard reaches and presses the buttons`, async () => {
    await draw(renderer);
    buttons()[0].focus();
    await userEvent.keyboard("{Enter}");
    await frames();
    assert.deepStrictEqual(
      pressed(),
      ["1M"],
      "Enter presses the focused button",
    );
    const month = xOf(window.main);
    assert.ok(
      span(month) > 27 * DAY && span(month) < 32 * DAY,
      "and shows a month",
    );
    await userEvent.keyboard("{Tab}{Tab}");
    assert.strictEqual(document.activeElement, buttons()[2], "Tab moves along");
    await userEvent.keyboard(" ");
    await frames();
    assert.deepStrictEqual(pressed(), ["YTD"], "Space presses it too");
    const last = new Date(lastDate());
    assert.ok(
      Math.abs(xOf(window.main)[0] - +new Date(last.getFullYear(), 0, 1)) < DAY,
      "YTD starts on January 1",
    );
  });

  it(`[${renderer}] a short overview's plot starts below the row, and zoomControls: false keeps just the row`, async () => {
    await draw(renderer, {ov: {zoomControls: false}});
    assert.strictEqual(
      document.querySelector("#ov .zoom-more"),
      null,
      "no More Controls",
    );
    assert.strictEqual(buttons().length, 5);
    const host = document.querySelector("#ov").getBoundingClientRect();
    const bottom =
      Math.max(...buttons().map(b => b.getBoundingClientRect().bottom)) -
      host.top;
    assert.ok(
      window.ov._margin.top >= bottom,
      `the plot starts below the buttons (${window.ov._margin.top} vs ${bottom})`,
    );
    const overlay = document
      .querySelector("#ov .d3plus-overview")
      .getBoundingClientRect();
    assert.ok(overlay.top - host.top >= bottom, "and so does the band");
    await realClick(buttons()[1]);
    assert.deepStrictEqual(pressed(), ["6M"]);
  });
}

it("every chart but an overview ignores rangeSelector; a lone chart's zoom runs along both axes", async () => {
  await draw("svg", {
    main: {rangeSelector: ["1M", "All"]},
    ov: {rangeSelector: false},
  });
  assert.strictEqual(buttons("#main").length, 0, "a linked follower");
  assert.strictEqual(
    buttons().length,
    0,
    "rangeSelector: false on the overview",
  );
  await render(
    "<div id='lone' style='width:640px;height:300px'></div><div id='facets' style='width:640px;height:300px'></div><div id='bare' style='width:640px;height:300px'></div>",
    async rows => {
      const data = rows.map(r => ({...r, date: new Date(r.date)}));
      const make = (sel, config) =>
        new Promise(resolve => {
          const chart = new window.d3plus.LinePlot()
            .data(data)
            .groupBy("id")
            .x("date")
            .time("date")
            .y("value")
            .timeline(false)
            .legend(false)
            .duration(0)
            .rangeSelector(true)
            .config(config);
          chart.select(sel).render(() => resolve(chart));
        });
      window.lone = await make("#lone", {});
      await make("#facets", {
        data: data.map(r => ({...r, panel: r.date.getFullYear()})),
        facet: "panel",
      });
      await make("#bare", {zoomControls: false});
    },
    series().map(r => ({...r, date: +r.date})),
  );
  assert.strictEqual(buttons("#lone").length, 0, "a lone chart");
  assert.strictEqual(
    document.querySelectorAll("#lone [data-range]").length,
    0,
    "nor in its menu",
  );
  assert.deepStrictEqual(Object.keys(window.lone._plotZoomBase.scales).sort(), [
    "x",
    "y",
  ]);
  assert.strictEqual(buttons("#facets").length, 0, "small multiples");
  assert.strictEqual(
    document.querySelector("#bare .d3plus-zoom-control"),
    null,
    "with zoomControls: false, no panel at all",
  );
});

it("labels follow the locale, a button that would show all the data is hidden, and the row hides when only All is left", async () => {
  await draw("svg", {
    days: 120,
    ov: {
      locale: "es-ES",
      rangeSelector: [
        {step: "week", count: 2, label: "2S"},
        "1M",
        "YTD",
        "1Y",
        "All",
      ],
    },
  });
  assert.deepStrictEqual(
    buttons().map(b => [
      b.textContent,
      b.getAttribute("aria-label"),
      b.dataset.range,
    ]),
    [
      ["2S", "Últimas 2 semanas", "0"],
      ["1 m", "Último mes", "1"],
      ["Todo", "Rango completo", "4"],
    ],
    "YTD and 1Y would show everything, so they're hidden",
  );
  assert.strictEqual(
    document
      .querySelector("#ov .d3plus-range-selector")
      .getAttribute("aria-label"),
    "Rango",
  );
  await realClick(buttons()[0]);
  assert.ok(
    Math.abs(span(xOf(window.main)) - 14 * DAY) < DAY,
    "the custom button shows two weeks",
  );
  await draw("svg", {days: 20, ov: {rangeSelector: ["1M", "1Y", "All"]}});
  assert.strictEqual(buttons().length, 0);
  assert.strictEqual(
    document.querySelector("#ov .d3plus-range-selector"),
    null,
  );
});

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] a follower with no zoomAxes zooms its dates alone and follows the overview, whichever draws first`, async () => {
    for (const overviewFirst of [false, true]) {
      await draw(renderer, {overviewFirst});
      const label = overviewFirst ? "overview first" : "follower first";
      assert.deepStrictEqual(
        Object.keys(window.main._plotZoomBase.scales),
        ["x"],
        `${label}: the follower zooms its time axis`,
      );
      await realClick(buttons()[0]);
      const month = xOf(window.main);
      assert.ok(
        span(month) > 27 * DAY && span(month) < 32 * DAY,
        `${label}: it shows the overview's month`,
      );
      document.querySelector("#main .zoom-in").click();
      await frames();
      assert.ok(
        span(bandDates()) < 20 * DAY,
        `${label}: the band follows the follower's own zoom`,
      );
    }
  });

  it(`[${renderer}] a follower with zoomAxes: ["x", "y"] keeps its own two-axis zoom`, async () => {
    await draw(renderer, {main: {zoomAxes: ["x", "y"]}});
    assert.deepStrictEqual(
      Object.keys(window.main._plotZoomBase.scales).sort(),
      ["x", "y"],
    );
    const natural = xOf(window.main);
    await realClick(buttons()[0]);
    assert.deepStrictEqual(
      xOf(window.main),
      natural,
      "a window of dates alone leaves it in place, as before",
    );
  });
}

it("a link group with no overview keeps both axes zooming, and still shares its zoom", async () => {
  await render(
    "<div id='a' style='width:640px;height:260px'></div><div id='b' style='width:640px;height:260px'></div>",
    async rows => {
      const data = rows.map(r => ({...r, date: new Date(r.date)}));
      const group = "plain-" + Math.random();
      const make = sel =>
        new Promise(resolve => {
          const chart = new window.d3plus.LinePlot()
            .data(data)
            .groupBy("id")
            .x("date")
            .time("date")
            .y("value")
            .timeline(false)
            .legend(false)
            .duration(0)
            .link(group);
          chart.select(sel).render(() => resolve(chart));
        });
      window.a = await make("#a");
      window.b = await make("#b");
    },
    series().map(r => ({...r, date: +r.date})),
  );
  assert.deepStrictEqual(Object.keys(window.a._plotZoomBase.scales).sort(), [
    "x",
    "y",
  ]);
  const natural = xOf(window.b);
  document.querySelector("#a .zoom-in").click();
  await frames();
  assert.ok(span(xOf(window.b)) < span(natural), "zooming one zooms the other");
  assert.deepStrictEqual(Object.keys(window.b._plotZoomBase.scales).sort(), [
    "x",
    "y",
  ]);
});

/** The overview's panel: the zoom buttons shown, the range buttons in its row, and what its menu holds. */
const panel = () => ({
  zoom: [...document.querySelectorAll("#ov button.zoom-control")].map(
    b => b.classList[1],
  ),
  row: buttons().map(b => b.textContent),
  headings: [...document.querySelectorAll("#ov .zoom-menu-heading")].map(
    h => h.textContent,
  ),
  foldedZoom: [
    ...document.querySelectorAll("#ov .zoom-menu-zoom-section .zoom-menu-item"),
  ].map(i => i.classList[1]),
  foldedRange: [...document.querySelectorAll("#ov .zoom-menu-range")].map(
    i => i.textContent,
  ),
});
const checkedItems = () =>
  [...document.querySelectorAll("#ov .zoom-menu-range")]
    .filter(i => i.getAttribute("aria-checked") === "true")
    .map(i => i.textContent);
const labels = ["1M", "6M", "YTD", "1Y", "All"];

it("on a narrow overview the zoom buttons fold into More Controls first, and the row stays", async () => {
  await draw("svg", {ovWidth: 300});
  const p = panel();
  assert.ok(
    p.zoom.length < 4 && p.zoom.at(-1) === "zoom-more",
    `a zoom button folds (${p.zoom})`,
  );
  assert.deepStrictEqual(
    [...p.zoom.slice(0, -1), ...p.foldedZoom],
    ["zoom-in", "zoom-out", "zoom-reset", "zoom-brush"],
    "in order, the rest ahead of Brush Zoom",
  );
  assert.deepStrictEqual(p.row, labels, "every range button stays");
  assert.deepStrictEqual(p.foldedRange, []);
  const host = document.querySelector("#ov").getBoundingClientRect();
  const left = [
    ...document.querySelectorAll("#ov .d3plus-top-left-controls-item button"),
  ].map(b => b.getBoundingClientRect());
  const row = document
    .querySelector("#ov .d3plus-range-selector")
    .getBoundingClientRect();
  assert.ok(row.right <= host.right, "inside the chart");
  assert.ok(
    left.every(b => b.right <= row.left),
    "clear of the top-left controls",
  );
});

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] narrower still, the range buttons fold from the end of the row into a Range section, which moves the band`, async () => {
    await draw(renderer, {ovWidth: 200});
    const p = panel();
    assert.deepStrictEqual(p.zoom, ["zoom-more"], "every zoom button folded");
    assert.ok(p.foldedRange.length > 0, "and some range buttons");
    assert.deepStrictEqual(
      [...p.row, ...p.foldedRange],
      labels,
      "the row keeps its leading buttons; the menu takes the rest in order",
    );
    assert.deepStrictEqual(p.headings, ["Zoom", "Range", "Select"]);
    const section = document.querySelector("#ov .zoom-menu-range-section");
    assert.deepStrictEqual(
      [section.getAttribute("role"), section.getAttribute("aria-label")],
      ["group", "Range"],
    );
    const host = document.querySelector("#ov").getBoundingClientRect();
    const left = [
      ...document.querySelectorAll("#ov .d3plus-top-left-controls-item button"),
    ].map(b => b.getBoundingClientRect());
    const first = document
      .querySelector("#ov .d3plus-range-selector, #ov .zoom-more")
      .getBoundingClientRect();
    assert.ok(
      left.every(b => b.right <= first.left) && first.right <= host.right,
      "clear of the top-left controls, inside the chart",
    );

    // Pick the last folded range ("All" when it folds) after a narrower one.
    const more = document.querySelector("#ov .zoom-more");
    const folded = () => [...document.querySelectorAll("#ov .zoom-menu-range")];
    const target = folded()[0];
    const label = target.textContent;
    await commands.mouseMove(1, 700);
    await realClick(more);
    await realClick(target);
    const menu = document.querySelector("#ov .d3plus-zoom-menu");
    assert.strictEqual(getComputedStyle(menu).display, "none", "it closes");
    assert.strictEqual(more.getAttribute("aria-expanded"), "false");
    assert.deepStrictEqual(
      checkedItems(),
      [label],
      "the item reads as checked",
    );
    assert.deepStrictEqual(pressed(), [], "no row button is pressed");
    assert.ok(
      more.querySelectorAll("circle").length === 3,
      "the menu button keeps its dots",
    );
    if (label !== "All") {
      const band = bandDates();
      const main = xOf(window.main);
      assert.ok(
        Math.abs(band[0] - main[0]) < 3 * DAY &&
          Math.abs(band[1] - main[1]) < 3 * DAY,
        "the band and the linked chart show its window",
      );
      assert.ok(span(main) < span(xOf(window.ov)), "a window of the dates");
    }

    // The check follows the band.
    document.querySelector("#ov .d3plus-overview-band").focus();
    await userEvent.keyboard("{ArrowLeft}");
    await frames();
    assert.deepStrictEqual(checkedItems(), [], "moving the band unchecks it");
  });
}

it("with zoomControls: false, a narrow overview shows More Controls holding only the folded ranges", async () => {
  await draw("svg", {ovWidth: 170, ov: {zoomControls: false}});
  const p = panel();
  assert.deepStrictEqual(p.zoom, ["zoom-more"]);
  assert.deepStrictEqual(p.headings, ["Range"]);
  assert.ok(p.foldedRange.length > 0);
  assert.deepStrictEqual([...p.row, ...p.foldedRange], labels);
  await draw("svg", {ov: {zoomControls: false}});
  assert.strictEqual(
    document.querySelector("#ov .zoom-more"),
    null,
    "none when the row fits",
  );
});
