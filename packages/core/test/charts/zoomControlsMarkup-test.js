import {afterEach, it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";
import {useJsdom} from "~test/jsdom.js";
import {LinePlot, Treemap} from "../../index.ts";
import {
  buttonHtml,
  fitZoomPanel,
  minimapAnchor,
  moreButtonHtml,
  panelZoomButtons,
  registerZoomRange,
  showsZoomPanel,
  syncMoreButton,
  syncSelectButtons,
  ZOOM_MORE_ICON,
  ZOOM_PANEL_BUTTONS,
  ZOOM_PANEL_STYLE,
  zoomButtonSpecs,
  zoomControlsBox,
  zoomRange,
  zoomRangeItems,
} from "../../src/charts/drawSteps/zoomControlsMarkup.ts";
import {
  zoomControlsHtml,
  zoomMenuHtml,
  zoomMenuSections,
} from "../../src/charts/drawSteps/zoomControlsMenuMarkup.ts";
import {
  estimatedRangeRowWidth,
  paintRangeButton,
  RANGE_BUTTON_LAYOUT,
  rangeRowHtml,
  syncRangeRow,
} from "../../src/charts/drawSteps/zoomRangeRow.ts";
import {
  paintZoomMenuItem,
  styleText,
  zoomMenuItemStyle,
  ZOOM_MENU_ITEM_ACTIVE_STYLE,
} from "../../src/charts/drawSteps/zoomMenuStyle.ts";
import {
  rangeChoices,
  rangeSelectorRange,
} from "../../src/charts/drawSteps/rangeSelector.ts";

useJsdom();

/** A stand-in range selector with two buttons, "1M" in view. */
const RANGE = {
  items: () => [
    {index: 0, label: "1M", ariaLabel: "Last month"},
    {index: 2, label: "All", ariaLabel: "Full range"},
  ],
  active: () => 0,
  select: () => undefined,
};

// A test that swaps in a stand-in puts the pipeline's back.
afterEach(() => registerZoomRange(rangeSelectorRange));

/** Whether a button shows the three dots of `ZOOM_MORE_ICON`. */
const dots = el =>
  ZOOM_MORE_ICON.includes("<circle") &&
  el.querySelectorAll("circle").length === 3;

/** The panel's markup, mounted in a chart-like host the sync helpers find. */
function mount(viz, visible) {
  const host = document.createElement("div");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const panel = document.createElement("div");
  panel.className = "d3plus-zoom-control";
  panel.innerHTML = zoomControlsHtml(viz, visible);
  host.append(svg, panel);
  document.body.appendChild(host);
  viz._select = select(svg);
  return panel;
}

it("ZOOM_PANEL_STYLE — the full-width panel lets the pointer through", () => {
  assert.strictEqual(ZOOM_PANEL_STYLE.pointerEvents, "none");
});

it("zoomControlsHtml — the three zoom buttons, then More Controls, each taking the pointer back", () => {
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(new Treemap());
  const buttons = [...host.querySelectorAll("button.zoom-control")];
  assert.deepStrictEqual(
    buttons.map(button => button.classList[1]),
    ["zoom-in", "zoom-out", "zoom-reset", "zoom-more"],
  );
  for (const button of buttons)
    assert.strictEqual(button.style.pointerEvents, "auto", button.className);
  assert.deepStrictEqual(
    [...host.querySelectorAll(".d3plus-zoom-menu .zoom-menu-item")].map(
      item => item.classList[1],
    ),
    ["zoom-brush", "select-box", "select-lasso"],
    "the tools sit in the menu",
  );
});

it("zoomButtonSpecs — the zoom buttons first, then the three tools", () => {
  const specs = zoomButtonSpecs(new Treemap());
  assert.strictEqual(ZOOM_PANEL_BUTTONS, 3);
  assert.deepStrictEqual(
    specs.map(spec => [spec.cls, spec.pressed]),
    [
      ["zoom-in", undefined],
      ["zoom-out", undefined],
      ["zoom-reset", undefined],
      ["zoom-brush", false],
      ["select-box", false],
      ["select-lasso", false],
    ],
  );
});

it("buttonHtml and moreButtonHtml — a toggle reports its state; More Controls shows an active tool's icon", () => {
  const viz = new Treemap();
  const [zoomIn, , , brush] = zoomButtonSpecs(viz);
  const host = document.createElement("div");
  host.innerHTML = buttonHtml(viz, zoomIn) + buttonHtml(viz, brush);
  assert.strictEqual(host.children[0].getAttribute("aria-pressed"), null);
  assert.strictEqual(host.children[1].getAttribute("aria-pressed"), "false");
  host.innerHTML = moreButtonHtml(viz);
  const more = host.firstElementChild;
  assert.ok(dots(more), "three dots");
  assert.ok(!more.classList.contains("active"));
  host.innerHTML = moreButtonHtml(viz, brush);
  assert.ok(host.firstElementChild.classList.contains("active"));
  assert.ok(
    host.firstElementChild.querySelector("rect[rx]"),
    "the brush's icon",
  );
});

it("zoomMenuSections — Zoom (folded buttons, Brush Zoom) then Select; empty sections left out", () => {
  const viz = new Treemap();
  const keys = sections => sections.map(s => [s.key, s.label, s.items.length]);
  assert.deepStrictEqual(keys(zoomMenuSections(viz)), [
    ["zoom", "Zoom", 1],
    ["select", "Select", 2],
  ]);
  assert.deepStrictEqual(
    keys(zoomMenuSections(viz, 1)),
    [
      ["zoom", "Zoom", 3],
      ["select", "Select", 2],
    ],
    "Zoom Out and Reset Zoom fold in before Brush Zoom",
  );
  registerZoomRange(RANGE);
  assert.ok(
    !zoomMenuHtml(viz, zoomMenuSections(viz, 0)).includes("data-range"),
    "range buttons never sit in the menu",
  );
  viz.zoomControls(false);
  assert.deepStrictEqual(keys(zoomMenuSections(viz)), [], "no menu");
});

it("zoomMenuHtml — labeled sections under headings that aren't items, divided, in the chart's language", () => {
  const viz = new Treemap().locale("es-ES");
  const host = document.createElement("div");
  host.innerHTML = zoomMenuHtml(viz, zoomMenuSections(viz, 2));
  const menu = host.querySelector(".d3plus-zoom-menu");
  assert.strictEqual(menu.getAttribute("role"), "menu");
  assert.deepStrictEqual(
    [...menu.children].map(el => [
      el.getAttribute("role"),
      el.getAttribute("aria-label"),
    ]),
    [
      ["group", "Zoom"],
      ["separator", null],
      ["group", "Selección"],
    ],
  );
  assert.deepStrictEqual(
    [...menu.querySelectorAll(".zoom-menu-heading")].map(h => [
      h.textContent,
      h.getAttribute("role"),
      h.getAttribute("aria-hidden"),
      h.classList.contains("zoom-menu-item"),
    ]),
    [
      ["Zoom", "presentation", "true", false],
      ["Selección", "presentation", "true", false],
    ],
  );
  assert.deepStrictEqual(
    [...menu.querySelectorAll(".zoom-menu-item")].map(item => [
      item.classList[1],
      item.getAttribute("role"),
    ]),
    [
      ["zoom-reset", "menuitem"],
      ["zoom-brush", "menuitemcheckbox"],
      ["select-box", "menuitemcheckbox"],
      ["select-lasso", "menuitemcheckbox"],
    ],
  );
});

it("zoomControlsHtml — an overview's range buttons sit left of the zoom buttons, which fold into the menu as on any chart", () => {
  registerZoomRange(RANGE);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(new Treemap());
  const row = host.querySelector(".d3plus-range-selector");
  assert.strictEqual(host.firstElementChild, row, "the row comes first");
  assert.deepStrictEqual(
    [...host.querySelectorAll("button.zoom-control")].map(b => b.classList[1]),
    ["zoom-in", "zoom-out", "zoom-reset", "zoom-more"],
  );
  assert.deepStrictEqual(
    [...host.querySelectorAll(".zoom-menu-zoom-section .zoom-menu-item")].map(
      i => i.classList[1],
    ),
    ["zoom-brush"],
  );
  host.innerHTML = zoomControlsHtml(new Treemap(), 1);
  assert.deepStrictEqual(
    [...host.querySelectorAll("button.zoom-control")].map(b => b.classList[1]),
    ["zoom-in", "zoom-more"],
    "on a narrow overview the zoom buttons fold first",
  );
  assert.ok(host.querySelector(".d3plus-range-selector"), "the row stays");
  assert.deepStrictEqual(
    [...row.querySelectorAll("button")].map(b => b.textContent),
    ["1M", "All"],
  );
});

it("zoomControlsHtml — with zoomControls: false, an overview keeps just its range buttons", () => {
  registerZoomRange(RANGE);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(new Treemap().zoomControls(false));
  assert.strictEqual(host.querySelectorAll("button.zoom-control").length, 0);
  assert.strictEqual(host.querySelectorAll(".d3plus-range-button").length, 2);
  registerZoomRange(rangeSelectorRange);
  host.innerHTML = zoomControlsHtml(new Treemap().zoomControls(false));
  assert.strictEqual(host.innerHTML, "", "nothing without a range");
});

it("rangeRowHtml — a group labeled Range of real buttons with spelled-out labels, unpressed until synced", () => {
  const viz = new Treemap().locale("es-ES").zoomControlClassName("btn");
  const host = document.createElement("div");
  host.innerHTML = rangeRowHtml(viz, RANGE.items());
  const row = host.firstElementChild;
  assert.deepStrictEqual(
    [row.getAttribute("role"), row.getAttribute("aria-label")],
    ["group", "Rango"],
  );
  assert.deepStrictEqual(
    [...row.children].map(b => [
      b.tagName,
      b.className,
      b.dataset.range,
      b.textContent,
      b.getAttribute("aria-label"),
      b.getAttribute("aria-pressed"),
    ]),
    [
      ["BUTTON", "d3plus-range-button btn", "0", "1M", "Last month", "false"],
      ["BUTTON", "d3plus-range-button btn", "2", "All", "Full range", "false"],
    ],
  );
});

it("paintRangeButton — the zoom buttons' style, as wide as the text, pressed in the active style", () => {
  const viz = new Treemap();
  const btn = document.createElement("button");
  paintRangeButton(viz, btn);
  assert.deepStrictEqual(
    [btn.style.width, btn.style.minWidth, btn.style.height],
    ["auto", RANGE_BUTTON_LAYOUT["min-width"], "20px"],
  );
  assert.strictEqual(btn.style.backgroundColor, "");
  btn.classList.add("active");
  paintRangeButton(viz, btn);
  assert.strictEqual(btn.style.backgroundColor, "accentcolor");
});

it("syncRangeRow — presses the button in view, and follows it", () => {
  const viz = new Treemap();
  const host = document.createElement("div");
  host.innerHTML = rangeRowHtml(viz, RANGE.items());
  const state = () =>
    [...host.querySelectorAll(".d3plus-range-button")].map(b => [
      b.textContent,
      b.getAttribute("aria-pressed"),
      b.classList.contains("active"),
    ]);
  syncRangeRow(viz, host, 2);
  assert.deepStrictEqual(state(), [
    ["1M", "false", false],
    ["All", "true", true],
  ]);
  syncRangeRow(viz, host, -1);
  assert.deepStrictEqual(state(), [
    ["1M", "false", false],
    ["All", "false", false],
  ]);
  const one = host.querySelector(".d3plus-range-button");
  one.dispatchEvent(new window.MouseEvent("mouseenter"));
  assert.strictEqual(one.dataset.hovered, "1", "hover is bound once");
});

it("estimatedRangeRowWidth — about 7px a character and 10px of padding, 20px at least, 2px apart", () => {
  assert.strictEqual(estimatedRangeRowWidth([]), 0);
  assert.strictEqual(
    estimatedRangeRowWidth([{label: "1M"}, {label: "YTD"}, {label: "A"}]),
    24 + 31 + 20 + 4,
  );
});

it("syncMoreButton — a tool that is on swaps in its icon", () => {
  const viz = new Treemap();
  const panel = mount(viz);
  const more = panel.querySelector(".zoom-more");
  syncMoreButton(viz);
  assert.ok(dots(more), "the dots");
  assert.ok(!more.classList.contains("active"));
  viz._selectTool = "lasso";
  syncSelectButtons(viz);
  assert.ok(more.classList.contains("active"));
  assert.ok(more.innerHTML.includes("<ellipse"), "the lasso's icon");
  const lasso = panel.querySelector(".zoom-menu-item.select-lasso");
  assert.strictEqual(lasso.getAttribute("aria-checked"), "true");
  assert.strictEqual(lasso.style.fontWeight, "600", "in the checked style");
});

it("showsZoomPanel — the zoom controls, or with zoomControls: false, an overview's range buttons", () => {
  const viz = new Treemap();
  assert.strictEqual(showsZoomPanel(viz), true);
  viz.zoomControls(false);
  assert.strictEqual(showsZoomPanel(viz), false);
  registerZoomRange(RANGE);
  assert.strictEqual(showsZoomPanel(viz), true);
  viz.zoom(false);
  assert.strictEqual(showsZoomPanel(viz), false, "not without zoom");
});

it("panelZoomButtons and zoomRangeItems — three zoom buttons, range buttons or not; none with zoomControls: false", () => {
  const viz = new Treemap();
  assert.deepStrictEqual(zoomRangeItems(viz), []);
  assert.strictEqual(panelZoomButtons(viz), 3);
  registerZoomRange(RANGE);
  assert.strictEqual(zoomRangeItems(viz).length, 2);
  assert.strictEqual(panelZoomButtons(viz), 3);
  registerZoomRange(rangeSelectorRange);
  viz.zoomControls(false);
  assert.strictEqual(panelZoomButtons(viz), 0);
});

it("zoomControlsBox — the zoom buttons and More Controls, after an overview's range row", () => {
  const viz = new Treemap();
  const box = zoomControlsBox(viz);
  assert.deepStrictEqual(
    [box.width, box.height, box.visible, box.zoomWidth],
    [96, 24, 3, 96],
    "three 20px buttons and More Controls, 4px apart",
  );
  assert.deepStrictEqual(minimapAnchor(viz), {width: 96, height: 24});
  registerZoomRange(RANGE);
  const row = estimatedRangeRowWidth(RANGE.items());
  const overview = zoomControlsBox(new Treemap());
  assert.deepStrictEqual(
    [overview.width, overview.visible],
    [row + 4 + 96, 3],
    "the row, then the zoom buttons and More Controls",
  );
  const alone = zoomControlsBox(new Treemap().zoomControls(false));
  assert.deepStrictEqual([alone.width, alone.visible], [row + 4, 0]);
});

it("fitZoomPanel — a range row leads and never folds; no More Controls button takes no room", () => {
  const m = {
    lead: 50,
    widths: [],
    more: 20,
    gap: 4,
    padLeft: 0,
    padRight: 4,
    height: 24,
  };
  assert.deepStrictEqual(fitZoomPanel(m, 500), {
    width: 78,
    height: 24,
    visible: 0,
    zoomWidth: 78,
  });
  assert.strictEqual(fitZoomPanel({...m, more: 0}, 500).width, 54);
  assert.strictEqual(
    fitZoomPanel({...m, lead: 0, widths: [20, 20], more: 20}, 500).width,
    72,
  );
});

it("zoomRange and registerZoomRange — the pipeline's range selector, unless swapped", () => {
  assert.strictEqual(zoomRange(), rangeSelectorRange);
  registerZoomRange(RANGE);
  assert.strictEqual(zoomRange(), RANGE);
});

it("rangeChoices and rangeSelectorRange — an overview's buttons by default, translated; none on other charts", () => {
  const overview = () =>
    new LinePlot().link({group: "g", zoom: "overview"}).locale("es-ES");
  const chart = overview();
  assert.strictEqual(rangeChoices(chart), null, "no time axis yet");
  chart._xTime = true;
  assert.deepStrictEqual(
    rangeChoices(chart).map(c => c.label),
    ["1 m", "6 m", "En el año", "1 a", "Todo"],
    "the defaults without asking",
  );
  chart.rangeSelector(["1M", "All"]);
  assert.deepStrictEqual(rangeChoices(chart), [
    {index: 0, label: "1 m", ariaLabel: "Último mes"},
    {index: 1, label: "Todo", ariaLabel: "Rango completo"},
  ]);
  chart.rangeSelector(false);
  assert.strictEqual(rangeChoices(chart), null, "false turns them off");
  const lone = new LinePlot().rangeSelector(["1M", "All"]);
  lone._xTime = true;
  assert.strictEqual(rangeChoices(lone), null, "a lone chart ignores it");
  const follower = new LinePlot().link("g").rangeSelector(true);
  follower._xTime = true;
  assert.strictEqual(rangeChoices(follower), null, "so does a follower");
  const facets = overview().facet("id");
  facets._xTime = true;
  assert.strictEqual(rangeChoices(facets), null, "and small multiples");
  assert.strictEqual(rangeSelectorRange.items, rangeChoices);
});

it("styleText and zoomMenuItemStyle — inline style text, with the checked style when checked", () => {
  assert.strictEqual(
    styleText({fontWeight: 600, gap: false}, {color: "red"}),
    "font-weight:600;color:red",
  );
  assert.ok(!zoomMenuItemStyle(false).includes("font-weight:600"));
  assert.ok(zoomMenuItemStyle(true).includes("font-weight:600"));
  assert.ok(
    zoomMenuItemStyle(true).includes(
      `box-shadow:${ZOOM_MENU_ITEM_ACTIVE_STYLE["box-shadow"]}`,
    ),
  );
});

it("paintZoomMenuItem — the hover style while focused, the checked style while active", () => {
  const item = document.createElement("button");
  paintZoomMenuItem(item, false);
  assert.strictEqual(item.style.cursor, "pointer");
  assert.notStrictEqual(item.style.fontWeight, "600");
  paintZoomMenuItem(item, true);
  assert.ok(item.style.background.includes("rgba(128, 128, 128, 0.2)"));
  item.classList.add("active");
  paintZoomMenuItem(item, false);
  assert.strictEqual(item.style.fontWeight, "600");
  assert.ok(!item.style.background.includes("0.2"));
});
