import {it} from "vitest";
import {commands} from "vitest/browser";
import assert from "~test/browser/assert.js";
import {render} from "~test/browser/render.js";

/**
    `controls`, drawn on SVG and Canvas: a control in the "More Controls"
    menu, at the top-left and at the top-right changes the chart's config
    and keeps showing its value across redraws; a filter applies on top of
    the chart's own; the controls reach the menu's arrow keys; a chart
    without zoom shows the menu for them; and a Dashboard's controls drive
    every chart in it.
*/

const rows = [];
for (const [c, region] of [
  ["Brazil", "Americas"],
  ["Canada", "Americas"],
  ["France", "Europe"],
  ["Japan", "Asia"],
])
  for (const year of [2020, 2021, 2022])
    rows.push({
      country: c,
      region,
      year,
      gdp: 100 + c.length * 10 + year - 2020,
      population: 10 + c.length,
    });

const measure = {
  type: "buttons",
  label: "Measure",
  options: [
    {label: "GDP", config: {y: "gdp"}},
    {label: "Population", config: {y: "population"}},
  ],
};

/** The page's controls, set up in the page (functions don't cross into it). */
const setup = `
  window.controls = {
    measure: ${JSON.stringify(measure)},
    region: {
      type: "select",
      label: "Region",
      options: [
        {label: "All", config: {filter: () => true}},
        {label: "Europe", config: {filter: d => d.region === "Europe"}},
        {label: "Asia", config: {filter: d => d.region === "Asia"}},
      ],
    },
    year: {
      type: "slider",
      label: "Year",
      min: 2020,
      max: 2022,
      value: 2022,
      config: v => ({filter: d => d.year === v}),
    },
    search: {
      type: "text",
      label: "Country",
      config: t => ({filter: d => d.country.toLowerCase().includes(t)}),
    },
    regions: {
      type: "checkbox",
      label: "Regions",
      options: ["Americas", "Europe", "Asia"].map(r => ({
        label: r,
        config: {filter: d => d.region === r},
      })),
    },
  };
  window.settle = () =>
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))));
  window.drawn = viz => viz._filteredData.length;
`;

const page = fn => new Function("arg", `${setup}; return (${fn})(arg);`);

for (const renderer of ["svg", "canvas"]) {
  it(`[${renderer}] menu controls: a Controls section after the tools, each control changing the chart and keeping its value`, async () => {
    const out = await render(
      "<div id='viz' style='width:600px;height:360px'></div>",
      page(async ({rows, renderer}) => {
        const c = window.controls;
        const viz = new window.d3plus.BarChart()
          .select("#viz")
          .renderer(renderer)
          .duration(0)
          .config({
            data: rows,
            groupBy: "country",
            x: "country",
            y: "gdp",
            controls: [c.measure, c.region, c.year, c.search],
          });
        await new Promise(r => viz.render(r));
        const q = s => document.querySelector(`#viz ${s}`);
        const out = {
          sections: [
            ...document.querySelectorAll("#viz .zoom-menu-section"),
          ].map(s => s.getAttribute("aria-label")),
          first: [window.drawn(viz), viz._yKey],
          labels: [
            ...document.querySelectorAll(
              "#viz .zoom-menu-controls-section .zoom-menu-control-label",
            ),
          ].map(l => l.textContent),
        };
        q('.d3plus-control-option[data-option="Population"]').click();
        await window.settle();
        out.measure = [
          viz._controls.values[0],
          viz._yKey,
          q('.d3plus-control-option[data-option="Population"]').getAttribute(
            "aria-checked",
          ),
          q('.d3plus-control-option[data-option="GDP"]').getAttribute(
            "aria-checked",
          ),
        ];
        const select = q(".d3plus-control-select");
        select.value = "Asia";
        select.dispatchEvent(new Event("change", {bubbles: true}));
        await window.settle();
        out.region = [window.drawn(viz), q(".d3plus-control-select").value];
        const slider = q(".d3plus-control-slider");
        slider.value = "2020";
        slider.dispatchEvent(new Event("input", {bubbles: true}));
        await window.settle();
        out.dragging = [
          viz._filteredData.map(d => d.year)[0],
          q(".d3plus-control-output").textContent,
        ];
        q(".d3plus-control-slider").dispatchEvent(
          new Event("change", {bubbles: true}),
        );
        await window.settle();
        out.year = [
          viz._filteredData.map(d => d.year),
          q(".d3plus-control-slider").value,
          q(".d3plus-control-slider").getAttribute("aria-valuetext"),
        ];
        const text = q(".d3plus-control-text");
        text.value = "zz";
        text.dispatchEvent(new Event("input", {bubbles: true}));
        text.dispatchEvent(new Event("change", {bubbles: true}));
        await window.settle();
        out.text = [window.drawn(viz), q(".d3plus-control-text").value];
        const live = () =>
          document.querySelector("#viz .d3plus-keyboard-nav [aria-live]")
            .textContent;
        out.announced = live();
        viz.render();
        await window.settle();
        out.redrawn = [
          q('.d3plus-control-option[data-option="Population"]').getAttribute(
            "aria-checked",
          ),
          q(".d3plus-control-select").value,
          q(".d3plus-control-slider").value,
          q(".d3plus-control-text").value,
        ];
        q(".back-control").click();
        await window.settle();
        out.back = [q(".d3plus-control-text").value, window.drawn(viz), live()];
        q(".back-control").click();
        await window.settle();
        out.back2 = [q(".d3plus-control-slider").value, live()];
        q(".back-control").click();
        q(".back-control").click();
        await window.settle();
        out.back4 = [
          viz._yKey,
          !!q(".back-control"),
          q('.d3plus-control-option[data-option="GDP"]').getAttribute(
            "aria-checked",
          ),
        ];
        return out;
      }),
      {rows, renderer},
    );
    assert.deepStrictEqual(out.sections, ["Zoom", "Select", "Controls"]);
    assert.deepStrictEqual(out.labels, [
      "Measure",
      "Region",
      "Year",
      "Country",
    ]);
    assert.deepStrictEqual(
      out.first,
      [4, "gdp"],
      "the slider's 2022 applies at once",
    );
    assert.deepStrictEqual(out.measure, [
      "Population",
      "population",
      "true",
      "false",
    ]);
    assert.deepStrictEqual(out.region, [1, "Asia"]);
    assert.deepStrictEqual(
      out.dragging,
      [2022, "2020"],
      "dragging shows the value without applying it",
    );
    assert.strictEqual(out.announced, "Country: zz");
    assert.deepStrictEqual(out.back, ["", 1, "Country: "]);
    assert.deepStrictEqual(out.back2, ["2022", "Year: 2022"]);
    assert.deepStrictEqual(
      out.back4,
      ["gdp", false, "true"],
      "Back undoes every change in turn",
    );
    assert.deepStrictEqual(out.year, [[2020], "2020", "2020"]);
    assert.deepStrictEqual(out.text, [0, "zz"]);
    assert.deepStrictEqual(
      out.redrawn,
      ["true", "Asia", "2020", "zz"],
      "a redraw keeps every value",
    );
  });

  it(`[${renderer}] top-left and top-right controls: buttons beside the panels, their filter on top of the chart's`, async () => {
    const out = await render(
      "<div id='l' style='width:600px;height:320px'></div><div id='r' style='width:600px;height:320px'></div>",
      page(async ({rows, renderer}) => {
        const c = window.controls;
        const make = (sel, position) =>
          new window.d3plus.BarChart()
            .select(sel)
            .renderer(renderer)
            .duration(0)
            .config({
              data: rows,
              groupBy: "country",
              x: "country",
              y: "gdp",
              filter: d => d.year === 2021,
              controls: [c.measure, c.region],
              controlsConfig: {position},
            });
        const left = make("#l", "top-left");
        const right = make("#r", "top-right");
        await new Promise(r => left.render(r));
        await new Promise(r => right.render(r));
        const out = {
          left: document.querySelectorAll(
            "#l .d3plus-top-left-controls-item .d3plus-control",
          ).length,
          right: document.querySelectorAll(
            "#r .d3plus-zoom-control > .d3plus-control",
          ).length,
          order: [
            ...document.querySelector("#r .d3plus-zoom-control").children,
          ].map(el => el.className.split(" ")[0]),
        };
        const select = document.querySelector("#r .d3plus-control-select");
        select.value = "Europe";
        select.dispatchEvent(new Event("change", {bubbles: true}));
        await window.settle();
        out.filtered = right._filteredData.map(d => [d.country, d.year]);
        const button = document.querySelector(
          '#l .d3plus-control-option[data-option="Population"]',
        );
        const r = button.getBoundingClientRect();
        await window.commands.mouseClick(
          r.left + r.width / 2,
          r.top + r.height / 2,
        );
        await window.settle();
        out.clicked = [
          left._controls.values[0],
          document
            .querySelector(
              '#l .d3plus-control-option[data-option="Population"]',
            )
            .getAttribute("aria-pressed"),
        ];
        return out;
      }),
      {rows, renderer},
    );
    assert.strictEqual(out.left, 2);
    assert.strictEqual(out.right, 2);
    assert.deepStrictEqual(
      out.order.slice(0, 2),
      ["d3plus-control", "d3plus-control"],
      "left of the zoom buttons",
    );
    assert.deepStrictEqual(out.filtered, [["France", 2021]]);
    assert.deepStrictEqual(out.clicked, ["Population", "true"]);
  });

  it(`[${renderer}] a chart without zoom shows More Controls for its controls; arrow keys reach them, a checkbox keeps the menu open`, async () => {
    const out = await render(
      "<div id='viz' style='width:600px;height:360px'></div>",
      page(async ({rows, renderer}) => {
        const c = window.controls;
        const viz = new window.d3plus.Treemap()
          .select("#viz")
          .renderer(renderer)
          .duration(0)
          .config({
            data: rows.filter(d => d.year === 2022),
            groupBy: ["region", "country"],
            sum: "gdp",
            zoom: false,
            controls: [c.regions, {...c.region, label: "Only"}],
          });
        await new Promise(r => viz.render(r));
        const more = document.querySelector("#viz .zoom-more");
        const out = {
          buttons: [
            ...document.querySelectorAll("#viz button.zoom-control"),
          ].map(b => b.classList[1]),
          all: window.drawn(viz),
        };
        more.focus();
        more.dispatchEvent(
          new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true}),
        );
        await window.settle();
        const focused = () => document.activeElement;
        out.first = [focused().getAttribute("role"), focused().textContent];
        focused().click();
        await window.settle();
        out.afterCheck = [
          document.querySelector("#viz .d3plus-zoom-menu").style.display !==
            "none",
          focused()?.getAttribute("aria-checked"),
          viz.ctx ? window.drawn(viz) : 0,
        ];
        const keys = [];
        for (let i = 0; i < 3; i++) {
          focused().dispatchEvent(
            new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true}),
          );
          keys.push(
            focused().className.includes("zoom-menu-field")
              ? focused().tagName
              : focused().textContent,
          );
        }
        out.keys = keys;
        return out;
      }),
      {rows, renderer},
    );
    assert.deepStrictEqual(out.buttons, ["zoom-more"]);
    assert.strictEqual(out.all, 4);
    assert.deepStrictEqual(out.first, ["menuitemcheckbox", "Americas"]);
    assert.deepStrictEqual(out.afterCheck, [true, "true", 2]);
    assert.deepStrictEqual(out.keys, ["Europe", "Asia", "SELECT"]);
  });

  it(`[${renderer}] a Dashboard's controls drive every chart: chartConfig wins over each chart's own y, a filter filters them all`, async () => {
    const out = await render(
      "<div id='dash' style='width:900px;height:400px'></div>",
      page(async ({rows, renderer}) => {
        const c = window.controls;
        const dash = new window.d3plus.Dashboard()
          .select("#dash")
          .renderer(renderer)
          .duration(0)
          .config({
            charts: [
              {
                chart: "BarChart",
                config: {
                  data: rows,
                  groupBy: "country",
                  x: "country",
                  y: "gdp",
                },
              },
              {
                chart: "LinePlot",
                config: {
                  data: rows,
                  groupBy: "country",
                  x: "year",
                  y: "gdp",
                },
              },
            ],
            chartConfig: {legend: false},
            controls: [
              {
                type: "buttons",
                label: "Measure",
                position: "top-left",
                options: [
                  {label: "GDP", config: {chartConfig: {y: "gdp"}}},
                  {
                    label: "Population",
                    config: {chartConfig: {y: "population"}},
                  },
                ],
              },
              {...c.region, position: "top-left"},
            ],
          });
        await new Promise(r => dash.render(r));
        await window.settle();
        const charts = () => dash._dashboard.children.map(ch => ch.chart);
        const ys = () => charts().map(ch => ch._yKey);
        const out = {first: ys()};
        document
          .querySelector(
            '#dash .d3plus-control-option[data-option="Population"]',
          )
          .click();
        await window.settle();
        await window.settle();
        out.measure = ys();
        out.said = charts()[0]._keyboardNav.live.textContent;
        const select = document.querySelector("#dash .d3plus-control-select");
        select.value = "Asia";
        select.dispatchEvent(new Event("change", {bubbles: true}));
        await window.settle();
        await window.settle();
        out.filtered = charts().map(ch => [
          ...new Set(ch._filteredData.map(d => d.country)),
        ]);
        document.querySelector("#dash .back-control").click();
        document.querySelector("#dash .back-control").click();
        await window.settle();
        await window.settle();
        out.back = ys();
        return out;
      }),
      {rows, renderer},
    );
    assert.deepStrictEqual(out.first, ["gdp", "gdp"]);
    assert.deepStrictEqual(out.measure, ["population", "population"]);
    assert.strictEqual(out.said, "Measure: Population", "announced");
    assert.deepStrictEqual(out.filtered, [["Japan"], ["Japan"]]);
    assert.deepStrictEqual(out.back, ["gdp", "gdp"], "Back on the dashboard");
  });
}

it("controls follow the dark theme: the menu's fields take the dark color scheme", async () => {
  const out = await render(
    "<div id='viz' style='width:600px;height:360px'></div>",
    page(async ({rows}) => {
      const c = window.controls;
      const viz = new window.d3plus.BarChart()
        .select("#viz")
        .duration(0)
        .config({
          data: rows,
          groupBy: "country",
          x: "country",
          y: "gdp",
          theme: "dark",
          controls: [{...c.region, position: "top-right"}],
        });
      await new Promise(r => viz.render(r));
      const select = document.querySelector("#viz .d3plus-control-select");
      return getComputedStyle(select).colorScheme;
    }),
    {rows},
  );
  assert.ok(out.includes("dark"), out);
});

// `commands` reaches the page for the real clicks above.
window.commands = commands;
