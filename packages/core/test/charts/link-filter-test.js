import {it} from "vitest";
import assert from "assert";
import {useJsdom} from "~test/jsdom.js";
import {BarChart, LinePlot, Treemap} from "../../index.ts";
import {
  broadcastLink,
  broadcastLinkFilter,
  clickLinkFilter,
  contextMarks,
  drawWithLinkBackdrop,
  joinLinkFilters,
  LINK_BACKDROP_KEY,
  linkBackdropNodes,
  linkFilterSource,
  linkRowFilter,
  resolveLink,
  setLinkFilter,
  unlinkedRows,
  unregisterLink,
} from "../../internal.ts";
import {
  clearLinkFilterPick,
  escapeLinkFilter,
  linkFilterBackgroundClick,
} from "../../src/charts/viz/linkFilter.ts";
import {backgroundClicked} from "../../src/charts/viz/backgroundClick.ts";
import {
  linkLegendEmpty,
  linkLegendIds,
} from "../../src/charts/viz/linkLegend.ts";
import {
  computeFilteredData,
  dataFilter,
} from "../../src/charts/pipeline/preDrawData.ts";
import {themeLight} from "../../src/utils/theme.ts";
import {rowLegend} from "../../src/charts/features/sharedFields.ts";

useJsdom();

/**
    Linked charts' filter mode (`link: {group, filter: true}`): a chart's
    `active` marks or selection filter the rows of the group's other charts
    in filter mode, crossfilter-style, and a filtered Plot draws its
    unfiltered marks faded behind (`filterBackdrop`).
*/

const rows = [
  {region: "Americas", country: "Brazil", value: 10},
  {region: "Americas", country: "Chile", value: 5},
  {region: "Europe", country: "France", value: 8},
  {region: "Europe", country: "Spain", value: 6},
];

let created = [];

/** A chart with a fake painted scene over `data`, linked under `link`; `reset` unregisters it. */
function make(Chart, link, data = rows) {
  const viz = new Chart().link(link);
  viz._chartScene = data.map((row, index) => ({
    type: "rect",
    datum: row,
    index,
  }));
  viz._data = data;
  viz._id = d => d.country;
  created.push(viz);
  return viz;
}

function reset() {
  created.forEach(viz => unregisterLink(viz));
  created = [];
}

const filterLink = {group: "f", filter: true, by: "country"};

it("resolveLink: filter mode is off by default, and the backdrop on", () => {
  reset();
  const viz = new Treemap();
  viz.schema.link = "dash";
  assert.strictEqual(resolveLink(viz).filter, false);
  assert.deepStrictEqual(resolveLink(viz).backdrop, {opacity: 0.25});
  viz.schema.link = {group: "dash", filter: true, filterBackdrop: false};
  assert.strictEqual(resolveLink(viz).filter, true);
  assert.strictEqual(resolveLink(viz).backdrop, undefined);
  viz.schema.link = {
    group: "dash",
    filterBackdrop: {opacity: 0.4, color: "red"},
  };
  assert.deepStrictEqual(resolveLink(viz).backdrop, {
    opacity: 0.4,
    color: "red",
  });
});

it("linkFilterSource: `active`, else the selection, else nothing", () => {
  const active = () => true,
    selection = () => false;
  assert.strictEqual(
    linkFilterSource({_active: active, _selection: selection}),
    active,
  );
  assert.strictEqual(
    linkFilterSource({_active: false, _selection: selection}),
    selection,
  );
  assert.strictEqual(
    linkFilterSource({_active: false, _selection: false}),
    null,
  );
  assert.strictEqual(linkFilterSource({}), null);
});

it("setLinkFilter stores, replaces, and clears a chart's keys, reporting changes", () => {
  const target = {};
  const source = {};
  assert.strictEqual(
    setLinkFilter(target, source, null),
    false,
    "nothing to clear",
  );
  assert.strictEqual(setLinkFilter(target, source, new Set(["a"])), true);
  assert.deepStrictEqual([...target._linkFilters.get(source)], ["a"]);
  assert.strictEqual(
    setLinkFilter(target, source, new Set(["a"])),
    false,
    "same keys",
  );
  assert.strictEqual(setLinkFilter(target, source, new Set(["b"])), true);
  assert.strictEqual(setLinkFilter(target, source, null), true);
  assert.strictEqual(target._linkFilters.size, 0);
});

it("linkRowFilter keeps rows that meet every other chart's keys", () => {
  reset();
  const viz = make(BarChart, filterLink);
  assert.strictEqual(linkRowFilter(viz), undefined, "nothing filters it");
  const a = {},
    b = {};
  setLinkFilter(viz, a, new Set(["Brazil", "France", "Spain"]));
  setLinkFilter(viz, b, new Set(["France", "Chile"]));
  const filter = linkRowFilter(viz);
  assert.deepStrictEqual(
    rows.filter(filter).map(d => d.country),
    ["France"],
    "the keys of every filtering chart",
  );
  viz.schema.link = {group: "f"};
  assert.strictEqual(linkRowFilter(viz), undefined, "only in filter mode");
});

it("broadcastLinkFilter filters the group's other filter-mode charts, and clears", () => {
  reset();
  const source = make(Treemap, filterLink);
  const target = make(BarChart, filterLink);
  const plain = make(LinePlot, {group: "f", by: "country"});
  source._selection = d => d.region === "Europe";
  broadcastLinkFilter(source);
  assert.deepStrictEqual([...target._linkFilters.get(source)].sort(), [
    "France",
    "Spain",
  ]);
  assert.strictEqual(
    plain._linkFilters,
    undefined,
    "a chart not in filter mode isn't filtered",
  );
  assert.strictEqual(
    source._linkFilters,
    undefined,
    "nor is the source by its own pick",
  );
  source._selection = false;
  broadcastLinkFilter(source);
  assert.strictEqual(
    target._linkFilters.size,
    0,
    "clearing the pick clears the filter",
  );
});

it("a chart filters each other chart, and is filtered by the others' picks", () => {
  reset();
  const a = make(Treemap, filterLink);
  const b = make(BarChart, filterLink);
  const c = make(LinePlot, filterLink);
  a._selection = d => d.country !== "Spain";
  broadcastLinkFilter(a);
  b._active = d => d.region === "Europe";
  broadcastLinkFilter(b);
  assert.deepStrictEqual(
    [...a._linkFilters.keys()],
    [b],
    "a takes b's pick only",
  );
  assert.deepStrictEqual(
    [...b._linkFilters.keys()],
    [a],
    "b takes a's pick only",
  );
  assert.deepStrictEqual(
    rows.filter(linkRowFilter(c)).map(d => d.country),
    ["France"],
    "c meets both",
  );
});

it("joinLinkFilters takes in the picks already standing in the group", () => {
  reset();
  const a = make(Treemap, filterLink);
  a._active = d => d.country === "Chile";
  const b = new BarChart();
  b.schema.link = filterLink;
  created.push(b);
  joinLinkFilters(b);
  assert.deepStrictEqual([...b._linkFilters.get(a)], ["Chile"]);
});

it("link(...) joins a group's filters, and leaving clears them", () => {
  reset();
  const a = make(Treemap, filterLink);
  a._active = d => d.country === "Chile";
  const b = make(BarChart, filterLink);
  assert.deepStrictEqual(
    [...b._linkFilters.get(a)],
    ["Chile"],
    "joined on link()",
  );
  unregisterLink(a);
  assert.strictEqual(
    b._linkFilters.has(a),
    false,
    "a leaving clears its filter",
  );
  b._linkFilters.set({}, new Set(["x"]));
  unregisterLink(b);
  assert.strictEqual(
    b._linkFilters,
    undefined,
    "leaving drops the filters it took",
  );
});

it("broadcastLink: between filter-mode charts `active` filters instead of dimming", () => {
  reset();
  const source = make(Treemap, filterLink);
  const target = make(BarChart, filterLink);
  const dimmed = make(LinePlot, {group: "f", by: "country"});
  broadcastLink(source, "active", d => d.country === "Brazil");
  assert.strictEqual(
    target._active,
    undefined,
    "not mirrored onto a filter-mode chart",
  );
  assert.strictEqual(
    typeof dimmed._active,
    "function",
    "mirrored onto the rest",
  );
  broadcastLink(source, "hover", d => d.country === "Brazil");
  assert.strictEqual(typeof target._hover, "function", "hover still mirrors");
});

it("clickLinkFilter picks a mark's group, toggles with Shift, and clears", () => {
  reset();
  const viz = make(BarChart, filterLink);
  const peer = make(Treemap, filterLink);
  assert.strictEqual(clickLinkFilter(viz, rows[0], 0), true);
  assert.deepStrictEqual(
    rows.filter(viz._active).map(d => d.country),
    ["Brazil"],
  );
  assert.deepStrictEqual([...peer._linkFilters.get(viz)], ["Brazil"]);
  clickLinkFilter(viz, rows[2], 2, true);
  assert.deepStrictEqual(
    rows.filter(viz._active).map(d => d.country),
    ["Brazil", "France"],
    "Shift adds",
  );
  clickLinkFilter(viz, rows[0], 0, true);
  assert.deepStrictEqual(
    rows.filter(viz._active).map(d => d.country),
    ["France"],
    "Shift takes out",
  );
  clickLinkFilter(viz, rows[2], 2);
  assert.strictEqual(viz._active, false, "clicking the only pick clears it");
  assert.strictEqual(peer._linkFilters.size, 0);
  clickLinkFilter(viz, rows[1], 1);
  clickLinkFilter(viz, rows[3], 3);
  assert.deepStrictEqual(
    rows.filter(viz._active).map(d => d.country),
    ["Spain"],
    "a click replaces",
  );
  const plain = make(LinePlot, "plain");
  assert.strictEqual(
    clickLinkFilter(plain, rows[0], 0),
    false,
    "only in filter mode",
  );
});

it("dataFilter and computeFilteredData leave out the link filter on request", () => {
  reset();
  const viz = make(BarChart, filterLink);
  viz.schema.groupBy = [d => d.country];
  setLinkFilter(viz, {}, new Set(["Chile"]));
  assert.deepStrictEqual(
    rows.filter(dataFilter(viz)).map(d => d.country),
    ["Chile"],
  );
  assert.strictEqual(dataFilter(viz, false), undefined);
  const linked = {},
    unlinked = {};
  computeFilteredData(viz, linked, 0, viz._id, undefined);
  computeFilteredData(viz, unlinked, 0, viz._id, undefined, rows, false);
  assert.strictEqual(linked.filteredData.length, 1);
  assert.strictEqual(unlinked.filteredData.length, 4);
});

it("unlinkedRows: the legend rows and unfiltered rows, a backdrop for a Plot", () => {
  reset();
  const bar = make(BarChart, filterLink);
  bar.schema.groupBy = [d => d.country];
  assert.strictEqual(
    unlinkedRows(bar, 0, bar._id, undefined),
    undefined,
    "unfiltered",
  );
  setLinkFilter(bar, {}, new Set(["Chile"]));
  const out = unlinkedRows(bar, 0, bar._id, undefined);
  assert.strictEqual(out.legendData.length, 4);
  assert.strictEqual(out.rows.length, 4);
  assert.strictEqual(out.backdrop, true);
  bar.schema.link = {...filterLink, filterBackdrop: false};
  const plain = unlinkedRows(bar, 0, bar._id, undefined);
  assert.strictEqual(plain.backdrop, false);
  assert.strictEqual(plain.rows.length, 4, "the rows it would draw");
  const tree = make(Treemap, filterLink);
  tree.schema.groupBy = [d => d.country];
  tree._drawDepth = 0;
  setLinkFilter(tree, {}, new Set(["Chile"]));
  const own = unlinkedRows(tree, 0, tree._id, undefined);
  assert.strictEqual(
    own.legendData.length,
    4,
    "a Treemap's legend keeps every group",
  );
  assert.strictEqual(own.backdrop, false, "but it draws no backdrop");
});

it("drawWithLinkBackdrop draws the unfiltered rows first, then the filtered on shared scales", () => {
  const draws = [];
  const shared = {domains: {y: [0, 30]}};
  const viz = {
    _filteredData: ["filtered"],
    _linkBackdropRows: ["a", "b"],
    _margin: {top: 1},
    _padding: {top: 2},
    _facetHooks: () => ({
      share: (v, panels) => {
        draws.push(["share", panels]);
        return shared;
      },
    }),
  };
  drawWithLinkBackdrop(viz, () => {
    draws.push([
      "draw",
      viz._filteredData,
      viz._plotFacetScales,
      viz._linkBackdropCtx,
    ]);
    viz._plotPaintBase = {pCtx: {full: true}};
    viz._margin = {top: 50};
  });
  assert.deepStrictEqual(draws, [
    ["draw", ["a", "b"], undefined, undefined],
    ["share", [["a", "b"], ["filtered"]]],
    ["draw", ["filtered"], shared, {full: true}],
  ]);
  assert.strictEqual(
    viz._plotFacetScales,
    undefined,
    "the shared scales are dropped after",
  );
  assert.deepStrictEqual(
    viz._linkBackdropCtx,
    {full: true},
    "a zoom repaints from it",
  );

  const plain = {_filteredData: [], _facetHooks: () => ({})};
  let count = 0;
  drawWithLinkBackdrop(plain, () => count++);
  assert.strictEqual(count, 1, "nothing filtered: one draw");
});

it("contextMarks fills every mark with `filled`", () => {
  const bar = {
    type: "rect",
    key: "bar",
    datum: {},
    shapeType: "Bar",
    paint: {fill: "blue", stroke: "none"},
  };
  const [outlined] = contextMarks([bar], {color: "#999", opacity: 0.25});
  assert.strictEqual(outlined.paint.fill, "none");
  const [filled] = contextMarks([bar], {
    color: "#999",
    opacity: 0.25,
    filled: true,
  });
  assert.deepStrictEqual(filled.paint, {
    fill: "#999",
    stroke: "none",
    opacity: 0.25,
  });
});

it("linkBackdropNodes paints the unfiltered context faded and inert, at the zoom shown", () => {
  reset();
  const viz = make(BarChart, filterLink);
  assert.deepStrictEqual(
    linkBackdropNodes(viz, {}, () => []),
    [],
    "no backdrop context",
  );
  viz._linkBackdropCtx = {data: "full", xDomain: [0, 1]};
  viz._previousShapes = ["Bar"];
  const stats = {series: 1, requested: 1, placed: 1};
  viz._alongStats = stats;
  let seen;
  const nodes = linkBackdropNodes(
    viz,
    {data: "filtered", xDomain: [2, 3]},
    ctx => {
      seen = ctx;
      assert.strictEqual(
        viz._linkBackdropCtx,
        undefined,
        "no backdrop within the backdrop",
      );
      viz._previousShapes = ["Line"];
      assert.strictEqual(viz._alongStats, undefined, "its labels go uncounted");
      return [
        {
          type: "rect",
          key: "m",
          datum: {},
          paint: {fill: "red", stroke: "none"},
        },
        {type: "text", key: "label", datum: {}},
        {type: "group", key: "plot-x-axis", children: []},
      ];
    },
  );
  assert.deepStrictEqual(
    seen,
    {data: "full", xDomain: [2, 3]},
    "its data, the zoom's domains",
  );
  assert.deepStrictEqual(
    viz._previousShapes,
    ["Bar"],
    "its paint leaves no state behind",
  );
  assert.strictEqual(viz._alongStats, stats);
  assert.strictEqual(nodes.length, 1);
  assert.strictEqual(nodes[0].key, LINK_BACKDROP_KEY);
  assert.strictEqual(nodes[0].interactive, false);
  const [mark] = nodes[0].children;
  assert.strictEqual(mark.key, `${LINK_BACKDROP_KEY}/m`);
  assert.strictEqual(mark.datum, undefined, "nothing to hover");
  assert.deepStrictEqual(mark.paint, {
    fill: themeLight.context,
    stroke: "none",
    opacity: 0.25,
  });
  viz.schema.link = {...filterLink, filterBackdrop: false};
  assert.deepStrictEqual(
    linkBackdropNodes(viz, {}, () => []),
    [],
    "off",
  );
  reset();
});

/** A filter-mode chart with a clicked pick, laid out 100x100 at (10, 20). */
function picked() {
  reset();
  const viz = make(BarChart, filterLink);
  const peer = make(Treemap, filterLink);
  viz._margin = {top: 20, right: 0, bottom: 0, left: 10};
  viz.schema.width = 110;
  viz.schema.height = 120;
  clickLinkFilter(viz, rows[0], 0);
  return {viz, peer};
}

it("clearLinkFilterPick clears a filter-mode chart's active marks", () => {
  const {viz, peer} = picked();
  assert.strictEqual(clearLinkFilterPick(viz), true);
  assert.strictEqual(viz._active, false);
  assert.strictEqual(peer._linkFilters.size, 0);
  assert.strictEqual(clearLinkFilterPick(viz), false, "nothing to clear");
  const plain = make(LinePlot, "plain");
  plain._active = () => true;
  assert.strictEqual(clearLinkFilterPick(plain), false, "only in filter mode");
});

it("escapeLinkFilter clears the pick a viewer last clicked", () => {
  const {viz, peer} = picked();
  const other = make(BarChart, filterLink);
  const key = k => ({key: k, defaultPrevented: false});
  assert.strictEqual(escapeLinkFilter(viz, key("Enter")), false);
  assert.strictEqual(
    escapeLinkFilter(other, key("Escape")),
    false,
    "not this chart's",
  );
  assert.strictEqual(
    escapeLinkFilter(viz, {key: "Escape", defaultPrevented: true}),
    false,
    "taken by something else",
  );
  assert.strictEqual(escapeLinkFilter(viz, key("Escape")), true);
  assert.strictEqual(viz._active, false);
  assert.strictEqual(peer._linkFilters.size, 0);
  assert.strictEqual(escapeLinkFilter(viz, key("Escape")), false, "once");
});

it("linkFilterBackgroundClick clears on a click in the chart area", () => {
  let {viz} = picked();
  assert.strictEqual(linkFilterBackgroundClick(viz, [5, 50]), false, "outside");
  assert.strictEqual(
    linkFilterBackgroundClick(viz, [50, 50], {shiftKey: true}),
    false,
    "Shift held",
  );
  viz._selectTool = "lasso";
  assert.strictEqual(
    linkFilterBackgroundClick(viz, [50, 50]),
    false,
    "a select tool is on",
  );
  viz._selectTool = undefined;
  assert.strictEqual(linkFilterBackgroundClick(viz, [50, 50]), true);
  assert.strictEqual(viz._active, false);
  ({viz} = picked());
  let reset = 0;
  viz._backgroundClick = () => reset++;
  backgroundClicked(viz, [50, 50]);
  assert.strictEqual(reset, 1, "the chart's own handler runs too");
  assert.strictEqual(viz._active, false);
});

it("linkLegendIds and linkLegendEmpty: entries with no rows left fade", () => {
  reset();
  const viz = make(BarChart, filterLink);
  assert.strictEqual(linkLegendEmpty(viz, rows[0], 0), false, "not filtered");
  viz._linkLegendIds = linkLegendIds(viz, rows.slice(0, 2));
  assert.deepStrictEqual([...viz._linkLegendIds], ["Brazil", "Chile"]);
  assert.strictEqual(linkLegendEmpty(viz, rows[0], 0), false);
  assert.strictEqual(linkLegendEmpty(viz, rows[2], 2), true);
  assert.strictEqual(
    linkLegendEmpty(viz, {country: ["Spain", "Chile"]}, 0),
    false,
    "an entry merging ids keeps any",
  );
  assert.strictEqual(
    linkLegendEmpty(viz, {country: "Spain", _isAggregation: true}, 0),
    false,
    "a threshold bucket",
  );
});

it("rowLegend reads a filtered chart's unfiltered rows", () => {
  const viz = {
    schema: {legend: () => true},
    _filteredData: rows.slice(0, 2),
  };
  const legend = rowLegend(viz);
  assert.strictEqual(
    legend({}, rows.slice(0, 2)),
    false,
    "rows name themselves",
  );
  viz._linkUnfilteredRows = rows;
  assert.strictEqual(
    legend({}, rows.slice(0, 2)),
    true,
    "two entries for the four rows it would draw",
  );
  assert.strictEqual(legend({}, rows), false);
});
