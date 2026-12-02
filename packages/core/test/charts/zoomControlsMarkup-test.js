import {afterEach, it} from "vitest";
import assert from "assert";
import {select} from "d3-selection";
import {useJsdom} from "~test/jsdom.js";
import {LinePlot, Treemap} from "../../index.ts";
import {
  buttonHtml,
  minimapAnchor,
  moreButtonHtml,
  registerZoomMenuRange,
  showsZoomPanel,
  syncMoreButton,
  syncSelectButtons,
  ZOOM_MORE_ICON,
  ZOOM_PANEL_BUTTONS,
  ZOOM_PANEL_STYLE,
  zoomButtonSpecs,
  zoomControlsBox,
  zoomMenuRange,
} from "../../src/charts/drawSteps/zoomControlsMarkup.ts";
import {
  syncZoomMenuRange,
  zoomControlsHtml,
  zoomMenuHtml,
  zoomMenuSections,
} from "../../src/charts/drawSteps/zoomControlsMenuMarkup.ts";
import {
  paintZoomMenuItem,
  styleText,
  zoomMenuItemStyle,
  ZOOM_MENU_ITEM_ACTIVE_STYLE,
} from "../../src/charts/drawSteps/zoomMenuStyle.ts";
import {
  rangeMenuItems,
  rangeSelectorMenu,
} from "../../src/charts/drawSteps/rangeSelector.ts";

useJsdom();

/** A stand-in range selector with two choices, "1M" checked. */
const RANGE = {
  items: () => [
    {index: 0, label: "1M", ariaLabel: "Last month"},
    {index: 2, label: "All", ariaLabel: "Full range"},
  ],
  active: () => 0,
  select: () => undefined,
};

// A test that swaps in a stand-in puts the pipeline's back.
afterEach(() => registerZoomMenuRange(rangeSelectorMenu));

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

it("zoomMenuSections — Zoom (folded buttons, Brush Zoom, ranges) then Select; empty sections left out", () => {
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
  registerZoomMenuRange(RANGE);
  assert.deepStrictEqual(
    keys(zoomMenuSections(viz, 0)),
    [
      ["zoom", "Zoom", 5],
      ["select", "Select", 2],
    ],
    "three zoom buttons, Brush Zoom, and the range group",
  );
  viz.zoomControls(false);
  assert.deepStrictEqual(
    keys(zoomMenuSections(viz)),
    [["zoom", "Zoom", 1]],
    "only the range group without the zoom controls",
  );
});

it("zoomMenuHtml — labeled sections under headings that aren't items, divided, the ranges a nested group, in the chart's language", () => {
  registerZoomMenuRange(RANGE);
  const viz = new Treemap().locale("es-ES");
  const host = document.createElement("div");
  host.innerHTML = zoomMenuHtml(viz, zoomMenuSections(viz, 2));
  const menu = host.querySelector(".d3plus-zoom-menu");
  assert.strictEqual(menu.getAttribute("role"), "menu");
  const groups = [...menu.children].map(el => [
    el.getAttribute("role"),
    el.getAttribute("aria-label"),
  ]);
  assert.deepStrictEqual(groups, [
    ["group", "Zoom"],
    ["separator", null],
    ["group", "Selección"],
  ]);
  const headings = [...menu.querySelectorAll(".zoom-menu-heading")];
  assert.deepStrictEqual(
    headings.map(h => [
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
  const zoom = menu.children[0];
  assert.deepStrictEqual(
    [...zoom.children].map(el => el.className.split(" ").slice(0, 2).join(" ")),
    [
      "zoom-menu-heading",
      "zoom-menu-item zoom-reset",
      "zoom-menu-item zoom-brush",
      "zoom-menu-range-group",
    ],
    "the ranges follow Brush Zoom, with no heading or divider between",
  );
  const range = zoom.querySelector(".zoom-menu-range-group");
  assert.deepStrictEqual(
    [range.getAttribute("role"), range.getAttribute("aria-label")],
    ["group", "Rango"],
  );
  assert.deepStrictEqual(
    [...menu.querySelectorAll(".zoom-menu-item")].map(item =>
      item.getAttribute("role"),
    ),
    [
      "menuitem",
      "menuitemcheckbox",
      "menuitemradio",
      "menuitemradio",
      "menuitemcheckbox",
      "menuitemcheckbox",
    ],
    "the headings, dividers, and groups aren't items",
  );
});

it("zoomControlsHtml — range choices are text-only radio items, unchecked until the panel syncs them", () => {
  registerZoomMenuRange(RANGE);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(new Treemap());
  const items = [...host.querySelectorAll(".zoom-menu-range")];
  assert.deepStrictEqual(
    items.map(i => [
      i.getAttribute("role"),
      i.dataset.range,
      i.textContent,
      i.getAttribute("aria-label"),
      i.getAttribute("aria-checked"),
      i.querySelector("svg"),
    ]),
    [
      ["menuitemradio", "0", "1M", "Last month", "false", null],
      ["menuitemradio", "2", "All", "Full range", "false", null],
    ],
  );
  const space = items[0].querySelector(".zoom-menu-icon-space");
  assert.ok(space, "an icon-sized space keeps the text in line with labels");
  assert.deepStrictEqual(
    [space.style.width, space.getAttribute("aria-hidden")],
    ["12px", "true"],
  );
});

it("zoomControlsHtml — with zoomControls: false, a range selector keeps just the More Controls button", () => {
  registerZoomMenuRange(RANGE);
  const host = document.createElement("div");
  host.innerHTML = zoomControlsHtml(new Treemap().zoomControls(false));
  assert.deepStrictEqual(
    [...host.querySelectorAll("button.zoom-control")].map(b => b.classList[1]),
    ["zoom-more"],
  );
  assert.strictEqual(host.querySelectorAll(".zoom-menu-item").length, 2);
  assert.deepStrictEqual(
    [...host.querySelectorAll(".zoom-menu-heading")].map(h => h.textContent),
    ["Zoom"],
    "a Zoom section of the ranges alone",
  );
  registerZoomMenuRange(rangeSelectorMenu);
  host.innerHTML = zoomControlsHtml(new Treemap().zoomControls(false));
  assert.strictEqual(host.innerHTML, "", "nothing without a range");
});

it("syncZoomMenuRange — checks the choice in view, and follows it", () => {
  let active = 2;
  registerZoomMenuRange({...RANGE, active: () => active});
  const viz = new Treemap();
  const panel = mount(viz);
  syncZoomMenuRange(viz, panel);
  const state = () =>
    [...panel.querySelectorAll(".zoom-menu-range")].map(i => [
      i.textContent,
      i.getAttribute("aria-checked"),
      i.classList.contains("active"),
    ]);
  assert.deepStrictEqual(state(), [
    ["1M", "false", false],
    ["All", "true", true],
  ]);
  const all = panel.querySelector(".zoom-menu-range.active");
  assert.strictEqual(all.style.fontWeight, "600", "in the checked style");
  active = -1;
  syncZoomMenuRange(viz, panel);
  assert.deepStrictEqual(state(), [
    ["1M", "false", false],
    ["All", "false", false],
  ]);
  assert.notStrictEqual(all.style.fontWeight, "600");
});

it("syncMoreButton — a tool that is on swaps in its icon; a checked range doesn't", () => {
  registerZoomMenuRange(RANGE);
  const viz = new Treemap();
  const panel = mount(viz);
  syncZoomMenuRange(viz, panel);
  const more = panel.querySelector(".zoom-more");
  syncMoreButton(viz);
  assert.ok(panel.querySelector(".zoom-menu-range.active"), "1M is checked");
  assert.ok(dots(more), "still the dots");
  assert.ok(!more.classList.contains("active"));
  viz._selectTool = "lasso";
  syncSelectButtons(viz);
  assert.ok(more.classList.contains("active"));
  assert.ok(more.innerHTML.includes("<ellipse"), "the lasso's icon");
  const lasso = panel.querySelector(".zoom-menu-item.select-lasso");
  assert.strictEqual(lasso.getAttribute("aria-checked"), "true");
  assert.strictEqual(lasso.style.fontWeight, "600", "in the checked style");
});

it("showsZoomPanel — the zoom controls, or with zoomControls: false, a range selector", () => {
  const viz = new Treemap();
  assert.strictEqual(showsZoomPanel(viz), true);
  viz.zoomControls(false);
  assert.strictEqual(showsZoomPanel(viz), false);
  registerZoomMenuRange(RANGE);
  assert.strictEqual(showsZoomPanel(viz), true);
  viz.zoom(false);
  assert.strictEqual(showsZoomPanel(viz), false, "not without zoom");
});

it("zoomControlsBox — the zoom buttons and More Controls; just More Controls for a range alone", () => {
  const viz = new Treemap();
  const box = zoomControlsBox(viz);
  assert.deepStrictEqual(
    [box.width, box.height, box.visible, box.zoomWidth],
    [96, 24, 3, 96],
    "three 20px buttons and More Controls, 4px apart",
  );
  assert.deepStrictEqual(minimapAnchor(viz), {width: 96, height: 24});
  registerZoomMenuRange(RANGE);
  viz.zoomControls(false);
  const alone = zoomControlsBox(viz);
  assert.deepStrictEqual([alone.width, alone.visible], [24, 0]);
  viz._margin = {top: 40, right: 0, bottom: 0, left: 0};
  assert.deepStrictEqual(
    minimapAnchor(viz),
    {width: 96, height: 40},
    "the minimap hangs below the chart area's top, clear of the button",
  );
});

it("zoomMenuRange and registerZoomMenuRange — the pipeline's range selector, unless swapped", () => {
  assert.strictEqual(zoomMenuRange(), rangeSelectorMenu);
  registerZoomMenuRange(RANGE);
  assert.strictEqual(zoomMenuRange(), RANGE);
});

it("rangeMenuItems and rangeSelectorMenu — a time Plot's choices, translated", () => {
  const chart = new LinePlot().rangeSelector(["1M", "All"]).locale("es-ES");
  assert.strictEqual(rangeMenuItems(chart), null, "no time axis yet");
  chart._xTime = true;
  assert.deepStrictEqual(rangeMenuItems(chart), [
    {index: 0, label: "1 m", ariaLabel: "Último mes"},
    {index: 1, label: "Todo", ariaLabel: "Rango completo"},
  ]);
  chart.zoom(false);
  assert.strictEqual(rangeMenuItems(chart), null, "not without zoom");
  assert.strictEqual(rangeSelectorMenu.items, rangeMenuItems);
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
