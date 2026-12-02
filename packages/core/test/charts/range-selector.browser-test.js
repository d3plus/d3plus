import {it} from "vitest";
import {commands, userEvent} from "vitest/browser";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `rangeSelector`: radio items (a group labeled "Range") in the Zoom
    section of the zoom panel's "More Controls" menu, below Brush Zoom, that
    zoom a time axis to a recent window. A real
    click and the keyboard both pick them, the checked item follows the
    chart's zoom however it changes, the y axis refits (the zoom runs along
    the time axis alone), labels and spoken labels follow the locale, a
    choice covering all the data is hidden, and with `zoomControls: false`
    the panel keeps just the menu button. Both backends.
*/

const box = "<div id='viz' style='width:640px;height:400px'></div>";
const DAY = 864e5;

/** Draws a daily LinePlot with a range selector, leaving it on `window.chart`. */
function draw(renderer, config = {}) {
  return render(
    box,
    async ({renderer, config}) => {
      const daily = [];
      for (let i = 0; i < 1000; i++)
        daily.push({
          id: "price",
          date: new Date(2021, 0, 1 + i),
          value: 100 + i / 4 + 30 * Math.sin(i / 45),
        });
      window.daily = daily;
      const chart = new window.d3plus.LinePlot()
        .data(config.data ? config.data : daily)
        .groupBy("id")
        .x("date")
        .time("date")
        .y("value")
        .timeline(false)
        .legend(false)
        .duration(0)
        .rangeSelector(true)
        .config(config.extra || {})
        .renderer(renderer);
      window.chart = chart;
      await new Promise(resolve => chart.select("#viz").render(resolve));
    },
    {renderer, config},
  );
}

const frames = () =>
  new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const items = () => [...document.querySelectorAll("#viz .zoom-menu-range")];
const checked = () =>
  items()
    .filter(b => b.getAttribute("aria-checked") === "true")
    .map(b => b.textContent);
const more = () => document.querySelector("#viz .zoom-more");
const menuOpen = () =>
  getComputedStyle(document.querySelector("#viz .d3plus-zoom-menu")).display ===
  "flex";
const dots = () => more().querySelectorAll("circle").length === 3;
const xDomain = () => window.chart._xAxis._d3Scale.domain().map(Number);
const yDomain = () => window.chart._yAxis._d3Scale.domain().map(Number);
const span = d => Math.abs(d[1] - d[0]);

/** Clicks an element with the real pointer. */
async function realClick(el) {
  const r = el.getBoundingClientRect();
  await commands.mouseClick(r.left + r.width / 2, r.top + r.height / 2);
  await frames();
}

/** Opens the More Controls menu and picks a range choice, with the real pointer. */
async function pick(index) {
  if (!menuOpen()) await realClick(more());
  await realClick(items()[index]);
}

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] the More Controls menu's Range choices zoom the dates to their window, and read as checked while it shows`, async () => {
    await draw(renderer);
    assert.strictEqual(
      document.querySelector(
        "#viz .d3plus-top-left-controls-item .zoom-menu-range",
      ),
      null,
      "nothing in the top-left controls",
    );
    const group = items()[0].closest("[role=group]");
    assert.strictEqual(group.getAttribute("aria-label"), "Range");
    assert.strictEqual(
      group.querySelector(".zoom-menu-heading"),
      null,
      "with no heading of its own",
    );
    const section = group.parentElement.closest("[role=group]");
    assert.strictEqual(section.getAttribute("aria-label"), "Zoom");
    assert.ok(
      group.previousElementSibling.classList.contains("zoom-brush"),
      "right below Brush Zoom, with no divider between",
    );
    assert.deepStrictEqual(
      items().map(b => [
        b.textContent,
        b.getAttribute("aria-label"),
        b.getAttribute("role"),
      ]),
      [
        ["1M", "Last month", "menuitemradio"],
        ["6M", "Last 6 months", "menuitemradio"],
        ["YTD", "Year to date", "menuitemradio"],
        ["1Y", "Last year", "menuitemradio"],
        ["All", "Full range", "menuitemradio"],
      ],
    );
    assert.deepStrictEqual(checked(), ["All"], "All shows at first");
    assert.deepStrictEqual(
      Object.keys(window.chart._plotZoomBase.scales),
      ["x"],
      "the zoom runs along the time axis alone",
    );
    const baseY = yDomain();
    const last = +window.daily[window.daily.length - 1].date;

    await pick(1);
    const six = xDomain();
    const start = new Date(last);
    start.setMonth(start.getMonth() - 6);
    assert.ok(
      Math.abs(six[0] - +start) < DAY && Math.abs(six[1] - last) < DAY,
      `6M shows the last six months (${six.map(d => new Date(d).toISOString())})`,
    );
    assert.deepStrictEqual(checked(), ["6M"]);
    assert.strictEqual(menuOpen(), false, "picking closes the menu");
    assert.strictEqual(more().getAttribute("aria-expanded"), "false");
    assert.ok(
      items()[1].classList.contains("active"),
      "the checked choice is active",
    );
    assert.ok(
      dots() && !more().classList.contains("active"),
      "a checked range leaves the menu button's dots",
    );
    assert.ok(span(yDomain()) < span(baseY), "y refits to the months in view");

    // Zooming another way leaves nothing checked.
    document.querySelector("#viz .zoom-in").click();
    await frames();
    assert.deepStrictEqual(checked(), []);

    // "All" puts the natural view back.
    await pick(4);
    assert.deepStrictEqual(checked(), ["All"]);
    assert.deepStrictEqual(yDomain(), baseY);
  });

  it(`[${renderer}] the checked choice follows a wheel zoom and the reset button`, async () => {
    await draw(renderer);
    await pick(0);
    assert.deepStrictEqual(checked(), ["1M"]);
    const surface = window.chart._zoomEventTarget.node();
    const r = surface.getBoundingClientRect();
    surface.dispatchEvent(
      new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        ctrlKey: true,
        deltaY: -200,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
      }),
    );
    await frames();
    assert.deepStrictEqual(checked(), [], "a wheel zoom unchecks it");
    await realClick(document.querySelector("#viz .zoom-reset"));
    assert.deepStrictEqual(checked(), ["All"], "the reset checks All");
  });

  it(`[${renderer}] a tool that is on shows on the menu button; a range doesn't replace it`, async () => {
    await draw(renderer);
    await realClick(more());
    await realClick(
      document.querySelector("#viz .zoom-menu-item.select-lasso"),
    );
    assert.ok(more().classList.contains("active"), "the lasso is on");
    assert.ok(!dots(), "showing its icon");
    await pick(1);
    assert.deepStrictEqual(checked(), ["6M"]);
    assert.ok(
      more().classList.contains("active") && !dots(),
      "still the lasso's icon",
    );
  });

  it(`[${renderer}] the keyboard moves through the menu's items, skipping its headings, and picks a range`, async () => {
    await draw(renderer);
    // Park the pointer away from the menu, since hovering an item focuses it.
    await commands.mouseMove(1, 700);
    const focused = () => document.activeElement.textContent;
    more().focus();
    await userEvent.keyboard("{ArrowDown}");
    const order = [focused()];
    for (let i = 0; i < 8; i++) {
      await userEvent.keyboard("{ArrowDown}");
      assert.ok(
        document.activeElement.classList.contains("zoom-menu-item"),
        "focus lands on items only",
      );
      order.push(focused());
    }
    assert.deepStrictEqual(order, [
      "Brush Zoom",
      "1M",
      "6M",
      "YTD",
      "1Y",
      "All",
      "Box Select",
      "Lasso Select",
      "Brush Zoom",
    ]);
    await userEvent.keyboard("{End}");
    assert.strictEqual(focused(), "Lasso Select");
    await userEvent.keyboard("{Home}{ArrowDown}");
    assert.strictEqual(focused(), "1M");
    await userEvent.keyboard("{Enter}");
    await frames();
    assert.deepStrictEqual(checked(), ["1M"], "Enter picks the focused choice");
    assert.strictEqual(menuOpen(), false, "and closes the menu");
    assert.strictEqual(document.activeElement, more(), "focus goes back");
    const month = xDomain();
    assert.ok(
      span(month) > 27 * DAY && span(month) < 32 * DAY,
      "and shows a month",
    );
    await userEvent.keyboard("{ArrowUp}");
    assert.strictEqual(
      focused(),
      "Lasso Select",
      "ArrowUp opens on the last item",
    );
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}");
    assert.strictEqual(focused(), "YTD");
    await userEvent.keyboard(" ");
    await frames();
    assert.deepStrictEqual(checked(), ["YTD"], "Space picks it too");
    const ytd = xDomain();
    const last = new Date(+window.daily[window.daily.length - 1].date);
    assert.ok(
      Math.abs(ytd[0] - +new Date(last.getFullYear(), 0, 1)) < DAY,
      "YTD starts on January 1",
    );
  });

  it(`[${renderer}] with zoomControls: false, the panel keeps just the menu button, holding the range`, async () => {
    await draw(renderer, {extra: {zoomControls: false}});
    assert.deepStrictEqual(
      [...document.querySelectorAll("#viz button.zoom-control")].map(
        b => b.classList[1],
      ),
      ["zoom-more"],
    );
    assert.deepStrictEqual(
      [...document.querySelectorAll("#viz .zoom-menu-heading")].map(
        h => h.textContent,
      ),
      ["Zoom"],
      "only a Zoom section of the ranges",
    );
    await pick(1);
    assert.deepStrictEqual(checked(), ["6M"]);
    const top = window.chart._margin.top;
    const bottom =
      more().getBoundingClientRect().bottom -
      document.querySelector("#viz").getBoundingClientRect().top;
    assert.ok(top >= bottom, "the chart starts below the button");
    await draw(renderer, {extra: {zoomControls: false, rangeSelector: false}});
    assert.strictEqual(
      document.querySelector("#viz .d3plus-zoom-control"),
      null,
      "no panel without a range",
    );
  });
}

it("labels follow the locale, and a choice that would show all the data is hidden", async () => {
  await render(box, () => {});
  const rows = [];
  for (let i = 0; i < 120; i++)
    rows.push({
      id: "t",
      date: new Date(2024, 6, 1 + i),
      value: 20 + Math.sin(i / 5),
    });
  await draw("svg", {
    data: rows,
    extra: {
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
    items().map(b => [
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
    items()[0].closest("[role=group]").getAttribute("aria-label"),
    "Rango",
  );
  assert.deepStrictEqual(
    [...document.querySelectorAll("#viz .zoom-menu-heading")].map(
      h => h.textContent,
    ),
    ["Zoom", "Selección"],
  );
  await pick(0);
  const two = xDomain();
  assert.ok(
    Math.abs(span(two) - 14 * DAY) < DAY,
    "the custom button shows two weeks",
  );
});

it("hides without a time axis or with zoom off; an explicit zoomAxes wins", async () => {
  await render(box, async () => {
    const chart = new window.d3plus.LinePlot()
      .data([
        {id: "a", x: 1, y: 2},
        {id: "a", x: 2, y: 3},
      ])
      .groupBy("id")
      .legend(false)
      .rangeSelector(true)
      .duration(0);
    await new Promise(resolve => chart.select("#viz").render(resolve));
  });
  assert.strictEqual(items().length, 0, "no time axis");
  assert.strictEqual(
    document.querySelector("#viz .zoom-menu-range-group"),
    null,
    "nor a Range group",
  );
  await draw("svg", {extra: {zoom: false}});
  assert.strictEqual(items().length, 0, "zoom off");
  assert.strictEqual(
    document.querySelector("#viz .d3plus-zoom-control"),
    null,
    "no panel at all with zoom off",
  );
  await draw("svg", {extra: {zoomAxes: ["x", "y"]}});
  assert.strictEqual(items().length, 5, "shows with zoomAxes set");
  assert.deepStrictEqual(
    Object.keys(window.chart._plotZoomBase.scales),
    ["x", "y"],
    "an explicit zoomAxes wins",
  );
});

it("the minimap carries on from a button's window", async () => {
  await draw("svg");
  await pick(1);
  const six = xDomain();
  const viewport = document.querySelector("#viz .d3plus-minimap-viewport");
  viewport.focus();
  viewport.dispatchEvent(
    new KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true}),
  );
  await new Promise(r => setTimeout(r, 50));
  await frames();
  const nudged = xDomain();
  assert.ok(
    nudged[0] < six[0],
    "the minimap's arrow key pans to earlier dates",
  );
  assert.ok(Math.abs(span(nudged) - span(six)) < 1000, "at the same zoom");
  assert.deepStrictEqual(checked(), [], "so 6M no longer reads as checked");
});

it("hides altogether when only All would be left", async () => {
  await draw("svg", {extra: {rangeSelector: ["1Y", "All"]}});
  assert.strictEqual(items().length, 2, "1Y fits in 1000 days of data");
  await render(box, () => {});
  const rows = [];
  for (let i = 0; i < 20; i++)
    rows.push({id: "t", date: new Date(2024, 0, 1 + i), value: i});
  await draw("svg", {data: rows, extra: {rangeSelector: ["1M", "1Y", "All"]}});
  assert.strictEqual(items().length, 0);
  assert.strictEqual(
    document.querySelector("#viz .zoom-menu-range-group"),
    null,
    "no Range group",
  );
  assert.ok(
    document.querySelector("#viz .zoom-menu-select-section"),
    "the Select section stays",
  );
});

/** Each small-multiples panel's line: the span of its points, and the panel's width. */
const panelLines = () =>
  window.chart._facetPanels.map(p => {
    let pts = [];
    const walk = n => {
      if (n.interactionPoints && n.interactionPoints.length > pts.length)
        pts = n.interactionPoints;
      (n.children || []).forEach(walk);
    };
    p.scene.forEach(walk);
    const xs = pts.map(q => q.x);
    return {span: Math.max(...xs) - Math.min(...xs), width: p.area.width};
  });

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] small multiples apply a choice to each panel's own data, and All resets them`, async () => {
    await render(box, () => {});
    const rows = [];
    ["a", "b"].forEach((id, p) => {
      // Panel b has 300 days of data, panel a 400.
      for (let i = 0; i < 400 - p * 100; i++)
        rows.push({
          id,
          date: new Date(2023, 0, 1 + i),
          value: 50 + Math.sin(i / 9) * 10 + p * 30,
        });
    });
    await draw(renderer, {
      data: rows,
      extra: {
        facet: "id",
        facetConfig: {scales: "independent"},
        rangeSelector: ["1M", "All"],
      },
    });
    assert.deepStrictEqual(checked(), ["All"]);
    const before = panelLines();
    assert.ok(
      before.every(l => l.span <= l.width + 1),
      "unzoomed lines fit",
    );
    await pick(0);
    await frames();
    await frames();
    assert.deepStrictEqual(checked(), ["1M"], "1M reads as checked");
    const [a, b] = panelLines();
    // A month of each panel's own data fills its width: 400 and 300 days.
    assert.ok(
      a.span > a.width * 8,
      `panel a zooms in (${a.span} / ${a.width})`,
    );
    assert.ok(
      Math.abs(a.span / b.span - 400 / 300) < 0.15,
      `each panel windows its own data (${a.span} vs ${b.span})`,
    );
    await pick(1);
    await frames();
    await frames();
    assert.deepStrictEqual(checked(), ["All"]);
    assert.ok(
      panelLines().every(l => l.span <= l.width + 1),
      "All resets them",
    );
  });
}
