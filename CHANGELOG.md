# Changelog

All notable changes to D3plus are documented here. This project adheres to [Semantic Versioning](https://semver.org/).

## 4.15.0

This release adds `controls`, buttons, dropdowns, checkboxes, sliders, and text inputs that change a chart's config, and `legendTarget`, which draws a chart's legend in an element of your own. Callouts place themselves clear of the marks, and new `Enclose` and `Bracket` annotations outline groups of marks and label stretches of an axis. Time axes name their periods once in a second tier, lines can bridge only short gaps or drop to zero, and axes can cross the plot at a value, carry rug marks, and draw their labels inside the plot. Small multiples can show the other panels faded behind each one. Time axes, stacked areas, and BarChart's category axis change their defaults; see the breaking changes.

### Added

#### Controls and legends

- **`controls`** adds buttons, dropdowns (`select`), checkboxes, sliders, and text inputs that change the chart's config. Option controls take `options: [{label, config}]`, and sliders and text inputs take `config: value => ({…})`. A control's `filter` applies on top of the chart's own, a checkbox keeps the rows any checked option's filter keeps, and unchecking undoes the keys an option set. Sliders show their value while dragged and apply on release or a key step; text inputs apply on Enter or blur. (#1266) [Example ↗](https://d3plus.org/core/charts/viz/#controls) · [Guide ↗](https://d3plus.org/guides/interactivity/#controls)
- **Where controls sit.** Controls show in the "More Controls" (⋯) menu by default, which now appears on a chart with controls whether or not it zooms. `controlsConfig.position` (or a control's own `position`) moves them to `"top-left"` or `"top-right"`, and top-right controls fold into the menu when there isn't room. (#1266) [Example ↗](https://d3plus.org/core/charts/plot/#controls)
- **Controls go on the Back history.** Each change is a Back step and is announced to screen readers ("Measure: GDP", "Americas checked"). Repeated changes to one control are one step, and none when they end where they started. `history: false` keeps a control off the history. (#1266) [Guide ↗](https://d3plus.org/guides/interactivity/#controls)
- **Controls on a Dashboard** merge their config into the Dashboard's: a control's `chartConfig` applies to every chart and its `filter` to every chart's rows. (#1266) [Example ↗](https://d3plus.org/core/charts/dashboard/#controls)
- **`legendTarget`** draws the chart's legend in another element (or selector), and the chart takes back the legend's room. The legend works as it does inside the chart (hover highlights, click hides or solos, tooltips, its own Tab stop), lays out from `legendConfig` (a column in a tall element, else centered rows), and saved images draw it back in on the `legendPosition` side. (#1266) [Example ↗](https://d3plus.org/core/charts/viz/#legend-in-another-element) · [Guide ↗](https://d3plus.org/guides/legends/#in-another-element)

#### Annotations

- **Callouts place themselves.** A `"Callout"` annotation with no `dx`/`dy` takes the spot around its anchor that stays clearest of marks, labels, other annotations, and other callouts (above the anchor when that is clear), and keeps it through redraws and zooms while it stays clear. A callout with `dx`/`dy` stays at that offset. `connectorCurve` is `true`, `false`, or `"auto"` (the default, which curves when the box lands far from its anchor). (#1267) [Example ↗](https://d3plus.org/core/charts/plot/#placed-callouts)
- **Callout `priority`.** Callouts without one are placed first and always drawn; prioritized ones are placed highest first and dropped when no clear spot is left, so they give way on small charts. (#1267) [Example ↗](https://d3plus.org/core/charts/line-plot/#callout-priority)
- **Enclosures.** `shape: "Enclose"` outlines the marks it names by `ids` and/or `filter` as a `"hull"` (the default), `"ellipse"`, or `"rect"`, shaded, with an optional label at the open spot nearest the marks' middle. It follows its marks through redraws and zooms, outlines each small-multiple panel separately, and is read by screen readers as an image named by its label. (#1267) [Example ↗](https://d3plus.org/core/charts/plot/#enclosures)
- **Brackets.** `shape: "Bracket"` draws a bracket outside the plot spanning `from`–`to` on an axis, below the x labels or left of the y labels (`side` moves it to the top or right), and the plot shrinks to make room. Brackets on one side share a row and stack outward when their spans or labels would meet. On a category axis they span whole bars, and ends past a zoom are cut off and left open. In small multiples they draw on the grid's outer edges, or on every panel when each panel labels its own axis. (#1267) [Example ↗](https://d3plus.org/core/charts/line-plot/#brackets)

#### Axes

- **Two-tier time axes.** `timeLevels` labels each tick with its unit alone (`5`, `Feb`, `Q2`) and names the period once in a row beneath (a column beside, on a vertical axis), between short dividers. Names that don't fit are left out. It is on by default; see the breaking changes. (#1268) [Example ↗](https://d3plus.org/core/components/axis/#two-tier-time-axes)
- **Axes that cross the plot.** `xConfig: {crossAt: 0}` draws the x axis where y is 0, and `yConfig.crossAt` the y axis at an x value (a Date on a time axis). The line, ticks, labels, title, and hover badges move, grid lines stay, and a value outside the domain pins the axis to the plot's edge. (#1268) [Example ↗](https://d3plus.org/core/charts/plot/#axes-that-cross-at-a-value)
- **Inline y labels.** `tickLabelPosition: "inside"` on a vertical axis draws its labels inside the plot above their grid lines, on a background halo, and claims no edge room. (#1268) [Example ↗](https://d3plus.org/core/charts/line-plot/#inline-y-labels)
- **Tick units.** `tickUnit: {prefix, suffix, position}` writes a unit once on the far-end label (`position: "top"`, the default) or on every label (`"all"`). (#1268) [Example ↗](https://d3plus.org/core/components/axis/#tick-units)
- **Rug marks.** `marginals: "rug"` draws a short tick per point along any Plot axis, including a LinePlot's values and a BarChart's value axis. On a category axis the ticks stack at the category's center, and hovering a tick highlights its point and the reverse. (#1268) [Example ↗](https://d3plus.org/core/charts/plot/#rug-marks)
- Axes take `outerSize`, room kept past the tick labels before the title. Plot sets it to fit brackets. (#1267)

#### Lines, areas, and small multiples

- **Zero-filled gaps.** `connectGaps: "zero"` draws missing values at 0 on lines and areas, stretching the value axis to 0; before a series' first value and after its last, the line stays open. On stacked areas it pinches the band to 0. (#1268) [LinePlot ↗](https://d3plus.org/core/charts/line-plot/#zero-filled-gaps) · [AreaPlot ↗](https://d3plus.org/core/charts/area-plot/#zero-filled-gaps)
- **Bridging only short gaps.** `connectGaps: {maxSpan}` bridges gaps no wider than `maxSpan` (milliseconds on a time axis, units on a numeric one, steps on a category one) and leaves wider ones broken; its style keys style the bridge. (#1268) [Example ↗](https://d3plus.org/core/charts/line-plot/#bridging-only-short-gaps)
- **Faded context in small multiples.** `facetConfig.context` (`true` or `{opacity, color}`) draws the other panels' marks faded behind each panel's own. Faded marks take no hover, tooltip, focus, or label, and bars, boxes, and areas draw as thin outlines so overlaps don't darken. They stay aligned under zoom. (#1268) [Guide ↗](https://d3plus.org/guides/small-multiples/#faded-context)
- **Steady hover in Waffle and Parliament charts.** Each category gets a transparent hit area behind its cells, so moving the pointer through the gaps between a category's cells keeps it hovered and its tooltip still. `shapeConfig.hitArea: false` turns them off. (#1270)
- New strings are translated in every locale: "Controls", "{0} checked", "{0} unchecked", "{0}: {1}", "Bracket", "Enclosure", "Legend", "interactive legend", and the legend's keyboard instructions.

### Changed

- **Line markers take their line's color.** Drawn markers (`lineMarkers`) and hover markers fill with their line's stroke, so they follow `color`, `colorScale`, and `shapeConfig.Line.stroke`. They were colored by series id, so they didn't match their lines whenever `color` named another field or was a function. (#1269)
- **Crowded axis ticks thin to an even stride.** An axis whose ticks would sit closer than 5px apart keeps a tick under every label it shows and, between labels, draws ticks at the smallest step that divides the labels' step and keeps them 5px apart (only the labeled ticks when none does). Grid lines follow the thinned ticks. Axes with room for every tick are unchanged. (#1274)
- **Weekly time axes tick on the data's own days.** Weeks that start on a day other than Sunday (`date_trunc('week', …)` gives Mondays) are ticked, gridlined, and labeled on their own dates, using one offset per axis chosen to land the most ticks on the data. Weeks starting Tuesday to Friday, whose ticks were dropped, now draw too. Month and year ticks stay on the 1st. (#1273)
- **Small multiples line up at every width.** A facet grid whose panels share scales, or whose axes are labeled only on the grid's outer edges, lines up every panel's plot area at any chart width. Panels with their own scales that each label their own axes keep their own plot areas. (#1271)

### Fixed

- PNG and JPG downloads of a chart in a padded container came out shifted down and to the right, cropping the bottom and right edges (and sometimes the legend), on SVG and Canvas. A `style` in `saveControlConfig` still applies to the saved copy. (#1272)
- A faceted Plot whose continuous axis holds text failed with "could not draw"; it draws as it does unfaceted. (#1271)
- An axis drawn with no tick labels (common in small multiples) put its hover badge past the plot's edge, where it was cropped; the badge now rests just inside the plot. (#1269)
- On a crowded time axis, a hidden label whose tick was thinned drew a short mark of its own. (#1274)
- A weekly time axis dropped its last week's label. (#1273)

### Documentation

- A new Controls section in the Interactivity guide and an "In another element" section in the Legends guide. (#1266)
- New sections on the Viz (controls, legend in another element), Plot (placed callouts, enclosures, rug marks, crossing axes, controls), LinePlot (callout priority, brackets, zero-filled gaps, short gaps, inline y labels), AreaPlot (zero-filled gaps), Dashboard (controls), and Axis (two-tier time axes, tick units) pages, and a Faded context section in the Small multiples guide. (#1266, #1267, #1268)
- The BarChart horizontal-bars example puts text categories on `y` with no `discrete`. The Waffle and Parliament pages note their hit areas. (#1270, #1271)

### Developer & tooling

- `FacetHooks.align` is removed from `@d3plus/core/internal`; panels line up by the rule above, ScatterMatrix included. (#1271)
- Marimekko, Pareto, and Waterfall set `discrete: "x"` in their definitions (Pyramid keeps `"y"`), so they draw as before under BarChart's inferred axis. (#1271)

### Breaking changes

Most charts upgrade without code changes, but time axes, stacked areas with missing values, and BarCharts with text on `y` draw differently, and visual-regression snapshots of time axes, crowded axes, weekly data, line markers, and small multiples will change.

- **Time axes draw two tiers by default.** A tick shows its unit alone with the period named in a row beneath. An axis falls back to one tier of full dates when no period name fits, for year ticks, or when `tickFormat` or `levels` is set. `timeLevels: false` restores one tier. (#1268) [Example ↗](https://d3plus.org/core/components/axis/#two-tier-time-axes)
- **Stacked areas follow `connectGaps`.** An interior missing value now bridges by default, interpolated from its neighbors so the bands above keep their shape. It used to pinch the band to 0, which is now `connectGaps: "zero"`; `false`, `"dashed"`, and gaps wider than `maxSpan` leave the band open. (#1268) [Example ↗](https://d3plus.org/core/charts/area-plot/#zero-filled-gaps)
- **BarChart infers its category axis.** Without `discrete`, a BarChart puts its categories on the axis holding text, so `{x: "value", y: "category"}` draws horizontal bars with no `discrete: "y"`. Numbers or dates on both axes still default to `"x"`, and a `discrete` you set wins. BoxWhisker's tooltip category follows the inferred axis. `discrete()` returns your setting, else the axis the last draw inferred (`undefined` before the first draw), and `config()` lists it. (#1271) [Example ↗](https://d3plus.org/core/charts/bar-chart/#horizontal-bars)

## 4.14.0

This release adds `Dashboard`, which draws charts of any type together as one figure, under one title and one legend, with their plots lined up. Zoom can follow one axis, linked charts share their zoom, and an overview chart with range buttons (1M, 6M, YTD, 1Y, All) steers the charts linked to it. Reference lines can sit at a statistic, split a scatter into quadrants, and be dragged, recoloring the marks around them through the new `valueColors`. Charts can keep their shape with `sizeRatio` and change their config at `responsive` breakpoints, and a box or lasso selection shows one tooltip for its marks. Several defaults change what existing charts show and what their handlers receive; see the breaking changes.

### Added

#### Dashboard

- **`Dashboard`** places charts of any type together as one figure, under one title, subtitle, legend, and download button. `charts` lists them in reading order, as instances, classes, class names, or `{chart, config, column, row, columnSpan, rowSpan}`, and a Dashboard can hold another Dashboard. `layoutConfig` sets `columns` and `rows` (a count or relative sizes), `padding`, and `align`, which lines up the plot areas of Plot-family charts on the same grid line. `chartConfig` is config every chart gets before its own, and by default hides each chart's save, search, table-view, and zoom buttons. Each chart draws in its own cell with its own axes, tooltips, zoom, and keyboard navigation, and `toSVGString()` and the download button save the whole figure on SVG and Canvas. The Dashboard passes down its `renderer`, `theme`, and `locale`, resizes with the page, and takes `responsive` and `sizeRatio`. `@d3plus/react` exports a `Dashboard` component. (#1263) [Example ↗](https://d3plus.org/core/charts/dashboard/#basic-example) · [Layout ↗](https://d3plus.org/core/charts/dashboard/#an-uneven-layout) · [Lining up plots ↗](https://d3plus.org/core/charts/dashboard/#lining-up-plot-areas)
- **Linked by default.** A Dashboard's charts share a `link` group, so hover, highlight, legend hide/solo, colors, and zoom carry across them. A chart with its own `link` keeps it, `link(false)` unlinks it, and `link: {group, zoom: false}` keeps its zoom its own. (#1263) [Example ↗](https://d3plus.org/core/charts/dashboard/#linked-charts)
- **One legend.** The Dashboard draws one legend from every chart's `color` (else its top `groupBy` level), merged by value, so clicking "Europe" hides region-level and country-level marks alike. Charts colored by a numeric `colorScale` keep their own color scale, `legendChart` restricts the legend to some charts, and `legend(false)` gives each chart its own legend back. A nested Dashboard lists only the entries the outer one doesn't show. (#1263) [Example ↗](https://d3plus.org/core/charts/dashboard/#one-legend)
- **Shared axes.** `layoutConfig.shareX` and `shareY` give Plot-family charts whose columns (x) or rows (y) overlap one domain, the union of their own. Only the bottom (x) or leftmost (y) charts label it; the others keep their ticks and grid lines. (#1263) [Example ↗](https://d3plus.org/core/charts/dashboard/#sharing-axes)

#### Zoom and linked charts

- **Zooming along one axis.** `zoomAxes: ["x"]` (or `["y"]`) zooms and pans that axis alone, while the other refits to the rows in view, including each line's nearest row past the edges, confidence bounds, and stacks. An axis with a domain you set stays fixed. Wheel, drag-pan, the brush, the zoom buttons, `zoomIn`/`zoomOut`/`zoomReset`, and the minimap all follow it. (#1261) [Example ↗](https://d3plus.org/core/charts/line-plot/#zooming-along-the-time-axis)
- **Linked zoom.** Charts in the same `link` group share zoom: zooming, panning, or resetting one shows the same window of dates (or numbers) on the others, between axes of the same kind, even when their sizes and data spans differ. A chart the window doesn't reach keeps its view. `link: {group, zoom: false}` opts a chart out. (#1261) [Example ↗](https://d3plus.org/core/charts/line-plot/#linked-zoom) · [Guide ↗](https://d3plus.org/guides/interactivity/#linked-charts)
- **Overview charts.** `link: {group, zoom: "overview"}` makes a chart keep its whole view and draw the group's window as a band: drag it, resize it by an edge, draw a new one, scale it with Ctrl/⌘ + wheel, or double-click to reset. From the keyboard the band is a slider (arrows, Page Up/Down, Home/End, + and −). Charts that share zoom with an overview zoom their time axis alone unless `zoomAxes` is set. (#1261) [Example ↗](https://d3plus.org/core/charts/line-plot/#linked-zoom)
- **Range buttons.** An overview on a time axis shows 1M, 6M, YTD, 1Y, and All at its top-right, left of its zoom buttons, each moving the window to that stretch ending at the data's last date. The button matching the window reads as pressed however the window got there, choices longer than the data hide, and on a narrow overview the buttons fold into a "Range" section of the ⋯ menu. `rangeSelector` picks them (`"3M"`, `"2W"`, `"YTD"`, or `{step, count, label}`), and `false` turns them off; charts that aren't overviews ignore it. (#1261) [Example ↗](https://d3plus.org/core/charts/line-plot/#linked-zoom)
- **Aligned plots.** Charts that share zoom in a link group and sit one above another line up their plots' left and right edges, so a date sits at the same x in each: the widest margin on each side wins, the others pad to match, and resizing re-aligns them. Horizontal charts, small multiples, and a Dashboard's charts (which the Dashboard aligns itself) are skipped, and `link: {group, align: false}` opts a chart out. (#1261, #1263) [Example ↗](https://d3plus.org/core/charts/line-plot/#linked-zoom)
- **Small multiples zoom per panel.** Wheel, drag-pan, double-click, and the brush zoom the panel under the pointer, and every panel with it when they share scales. The zoom buttons and reset act on every panel. (#1261) [Guide ↗](https://d3plus.org/guides/small-multiples/#what-the-panels-share)

#### Reference lines and annotations

- **Statistic reference lines.** A `referenceLines` entry's `x`, `y`, `x2`, and `y2`, and either end of a `referenceBands` range, take `"mean"`, `"median"`, `"min"`, `"max"`, or a function of the drawn rows, labeled with the statistic's translated name (`label` can be a function). `perSeries: true` draws one line per series, in its color. On a stacked chart a value-axis line uses each stack's total. Statistic lines compute per panel in small multiples and hold still through zoom. (#1257) [Plot ↗](https://d3plus.org/core/charts/plot/#statistic-reference-lines) · [LinePlot ↗](https://d3plus.org/core/charts/line-plot/#series-means)
- **Highlighting one side of a line.** `highlight: "above"` or `"below"` on a reference line dims the rows on the other side. (#1257) [Example ↗](https://d3plus.org/core/charts/plot/#statistic-reference-lines)
- **Partial lines, droplines, and self-placing callouts.** `from`/`to` limit a reference line to part of the other axis. Callouts take `dropline` (`true`, `"x"`, `"y"`, or `"both"`) and `select` (`"max"`, `"min"`, `"first"`, `"last"`, or a function), with `perSeries`, to anchor themselves on the rows they pick. (#1257) [Example ↗](https://d3plus.org/core/charts/plot/#statistic-reference-lines)
- **Quadrants and rectangles.** `quadrants` splits a Plot into four around a center (the mean of each axis by default), with optional corner labels and fills. A `referenceBands` entry with both an `x` and a `y` range shades the rectangle between them. (#1257) [Example ↗](https://d3plus.org/core/charts/plot/#quadrants)
- **Draggable reference lines.** `draggable: true` (or `{min, max, step}`) on a reference line lets readers drag it along its axis with the mouse, a finger, or the arrow keys. It snaps to categories on a category axis and to whole days (down to seconds as you zoom) on a time axis. The new value is written back into `referenceLines()`, so it lasts through redraws; a statistic line keeps the value it's dropped at (per series in `seriesValues`), and an unlabeled line shows its live value. `drag.referenceLine` and `end.referenceLine` report each move. (#1262) [Example ↗](https://d3plus.org/core/charts/plot/#draggable-reference-lines) · [Limits ↗](https://d3plus.org/core/charts/plot/#draggable-reference-lines-limits-and-steps) · [Events ↗](https://d3plus.org/core/charts/plot/#draggable-reference-lines-events)
- **Draggable bands, quadrants, and more.** A draggable `referenceBands` entry moves by each edge or by its body, and draggable `quadrants` move their center. `annotations` with `shape: "ReferenceLine"` or `"ReferenceBand"`, Pareto's threshold (`paretoThresholdConfig: {draggable: true}`), and Gantt's today line (`todayConfig: {draggable: true}`) drag too. Each has a grip and is a keyboard slider, on SVG and Canvas, and moves in every small-multiple panel. (#1262) [Bands ↗](https://d3plus.org/core/charts/plot/#draggable-reference-bands) · [Quadrants ↗](https://d3plus.org/core/charts/scatter/#draggable-quadrants) · [Pareto ↗](https://d3plus.org/core/charts/pareto/#dragging-the-reference-line) · [Gantt ↗](https://d3plus.org/core/charts/gantt/#dragging-the-today-line)
- **Lines that drive colors and highlight.** A reference line can take an `id`, and naming it in `valueColors.values` recolors the marks live as it moves (`[20, "target"]` mixes values and lines). A line's `highlight` follows it. (#1262) [Colors ↗](https://d3plus.org/core/charts/plot/#draggable-reference-lines) · [Highlight ↗](https://d3plus.org/core/charts/plot/#draggable-reference-lines-highlighting-one-side)

#### Colors and sizing

- **`valueColors`** colors a Plot's lines, areas, bars, points, and lollipop stems by value. `type: "threshold"` (the default) cuts at `values`: a line or area changes color exactly where it crosses one, red below and green above by default, with amber between for three bands. `type: "gradient"` blends through stops, the theme's color scale by default. A split series stays one mark for hover, focus, and animation, and its legend swatch, tooltip, and axis badge show its colors. (#1259) [Threshold ↗](https://d3plus.org/core/charts/line-plot/#threshold-colors) · [Gradient ↗](https://d3plus.org/core/charts/line-plot/#value-gradient) · [AreaPlot ↗](https://d3plus.org/core/charts/area-plot/#above-and-below-a-target)
- **`growFrom`** sets where bars, areas, lollipop stems, and stacks grow from in place of 0, such as up or down from a target, and the axis stretches to include it. (#1259) [Example ↗](https://d3plus.org/core/charts/bar-chart/#growing-from-a-target)
- **Themed signal colors.** Themes gain `on`, `off`, `caution`, `sequential`, and `neutral` tokens, each with a dark variant. A chart's own `colorDefaults` win over the theme's token, which wins over the built-in default, and the color scale's poles follow `off`, `neutral`, and `sequential` unless set. `@d3plus/color` adds `colorDefaults.caution` and `colorDefaults.neutral`. (#1259) [Guide ↗](https://d3plus.org/guides/theming/#themes)
- **`sizeRatio`** (width ÷ height, such as `16 / 9`) sets a chart's height from its width when no height is set, and a container without a height grows to hold it. In a container with a height, a chart that would spill out narrows to keep its ratio, centered, with tooltips, controls, hit-testing, and export following it. `@d3plus/ssr` takes the output height from it. (#1258) [Guide ↗](https://d3plus.org/guides/rendering/#keeping-a-charts-shape-sizeratio)
- **`responsive` breakpoints.** `responsive: [{minWidth, maxWidth, config}]` merges each matching entry's config over the chart's own as it resizes, matched on the chart's width. Leaving a range restores the chart's own settings, as CSS media queries do. (#1258) [Guide ↗](https://d3plus.org/guides/rendering/#breakpoints-responsive)

#### Interaction

- **One tooltip for a selection.** While a box or lasso selection holds more than one mark but not every mark, hovering a selected mark shows one tooltip titled "N selected", its rows merged with the chart's `aggs` (a Treemap shows the combined share). A selection set with `selection()` gets it too. (#1249) [Guide ↗](https://d3plus.org/guides/interactivity/#box-and-lasso-selection)
- **Priestley tick labels follow hovered and selected bands**, dimming the time-axis labels outside them, as a BarChart's category axis does. (#1250)
- New strings are translated in every locale: "Zoom", "Select", "Zoom window", "Full range", the range buttons and their spelled-out labels ("6M", "YTD", "Last 6 months", "Year to date"), "Reference line", "Reference band", "Start of {0}", "End of {0}", "Move {0}", "Horizontal divider", and "Vertical divider".

### Changed

- **A brush on a chart that zooms one axis** draws a full-height band instead of a box, as on category bar charts, which zoom their value axis only. The automatic `zoomMax` ignores the axis that doesn't zoom. (#1261)
- **Reset Zoom clears a box or lasso selection**, as do a double-click reset with `zoomDoubleClick("reset")`, turning the active select tool off, and turning on Brush Zoom. Each fires `select` with no rows and announces "Selection cleared". Switching between box and lasso keeps the selection, and `zoomReset()` from code leaves it alone. (#1248)
- **While the no-data message shows**, the zoom and top-left controls hide (Back stays), and an open table view closes until data returns. (#1258)

### Fixed

- A redraw queued before a chart was destroyed or taken off the page ran anyway, logging "could not draw. Error: transition N not found" and leaking the destroyed chart's renderer, theme watcher, and resize observer. (#1252)
- Animated draws into a container off the page failed with "transition N not found", on SVG, on charts with a timeline, and in a standalone `Image` render. (#1253)
- `merge` (`@d3plus/data`) returned `[0, null]` instead of `0` for a zero beside `null` or `NaN`, so a group mixing a zero with a blank cell got an array for its value. A zero beside `false` or `""` also sums to `0` now. (#1264)
- SVG saved from a Canvas chart with text along a path didn't parse; `SvgRenderer` now declares `xmlns:xlink`. (#1263)

### Documentation

- A new "Choosing a Chart" guide: paste data (JSON, CSV, or spreadsheet cells) or pick one of 16 samples, and a decision tree of every chart type lights up the ones the data fits, explains what each needs, and draws the chosen one with editable code. (#1251) [Guide ↗](https://d3plus.org/guides/choosing-a-chart/)
- A new `Dashboard` page with 14 examples. (#1263)
- New sections on the Plot (statistic reference lines, quadrants, draggable reference lines), LinePlot (series means, threshold colors, value gradient, zooming along the time axis, linked zoom, draggable lines), AreaPlot, BarChart, Scatter, Pareto, and Gantt pages. (#1257, #1259, #1261, #1262)
- New guide sections: size ratio and breakpoints in Rendering, linked zoom and range buttons in Interactivity, per-panel zoom and reference lines across panels in Small multiples, and the signal-color tokens in Theming. (#1258, #1259, #1261, #1262)

### Developer & tooling

- `makeChart` registers every chart class by name (`charts/definition/chartRegistry.ts`). `vizRender` calls an optional `_onDrawn` hook after each draw, `resolveLink` takes a per-chart `_linkBy`, and link-group alignment skips a chart marked `_inDashboard`. (#1263)
- `themeScaleColor` is removed from `@d3plus/core/internal`. (#1259)
- `elem` (`@d3plus/dom`) no longer takes `transition`, which it never read (TypeScript code passing it gets a type error; nothing changes at runtime), and ColorScale no longer creates an unused transition on `<html>`. (#1254)
- CI's test job times out after 60 minutes instead of 45. (#1265)

### Breaking changes

Most charts upgrade without code changes, but linked charts now zoom together, the zoom controls change, some handlers and accessors receive different arguments, and visual-regression snapshots of zoomable and linked charts will change.

- **Linked charts share zoom.** Zooming one Plot in a `link` group zooms the others. `link: {group, zoom: false}` keeps a chart's zoom its own. (#1261)
- **Linked charts that share zoom line up their plots**, padding their margins to match. `link: {group, align: false}` opts a chart out. (#1261)
- **The zoom controls end in an always-on ⋯ menu.** The top-right panel is Zoom In, Zoom Out, and Reset Zoom, then "More Controls" (⋯), whose **Zoom** section holds Brush Zoom (and any zoom buttons that don't fit) and whose **Select** section holds Box Select and Lasso Select, so those tools are a click deeper. While a tool is on, the ⋯ button shows its icon. `selectMode` and `zoomDrag: "brush"` still turn a tool on from code. (#1261) [Guide ↗](https://d3plus.org/guides/interactivity/#box-and-lasso-selection)
- **Small multiples zoom the panel under the pointer** instead of the whole grid, and hide the minimap. Two-finger touch pinch isn't handled on them (trackpad pinch is). (#1261)
- **A mark's label acts as its mark.** Clicking or hovering a label (a Pie slice's share, a bar's value) calls `on` handlers with the same `(d, i, x)` as the mark, fires shape-class handlers (`click.Pie`, `click.Bar`, …), and drives tooltips, highlight, selection, and drill-down as the mark does, on SVG and Canvas. A line's end label reports the point it sits beside. Handlers that read `d.data ?? d` from a label now get the mark's row directly. (#1256; closes #1255)
- **Handlers and accessors receive the row's index.** A mark's `i` is its row's position in the chart's drawn data, as Plot marks already reported, or `-1` for a mark that stands for several rows (Treemap parents, Pack groups, Radar polygons, Geomap cluster bubbles). Pie, Treemap, Icicle, Sunburst, Pack, Tree, Priestley, Radar, and Geomap marks reported `0`, and Network, Rings, and Sankey nodes report their position among the nodes. Style and label functions on Pack, Radar, Geomap, Network, Tree, RadialTree, Icicle, Sunburst, RadialLine, RadialArea, and Priestley may see different values, and `lineMarkerConfig` accessors now receive the source row. (#1260)
- **Dark themes draw brighter signal colors**: Waterfall, Dumbbell, and KPI greens, reds, and blues (`#40c057`, `#ff6b6b`, `#4dabf7`), and timeline handles in `#343a40`. KPI deltas are no longer brightened toward the text color, and light themes are unchanged. A chart's own `colorDefaults` (`on`, `off`, `caution`, `sequential`, `neutral`) win over the theme, so setting them keeps the old colors. `colorDefaults.light` no longer tints tooltip backgrounds, timeline handles, or the color-scale midpoint; use `colorDefaults.neutral`. (#1259)

## 4.13.0

This release adds 17 chart types, from Venn, WordCloud, KPI tiles, and Parliament to ScatterMatrix, HorizonChart, and radial trees. Networks lay themselves out live, their nodes (and Sankey's) can be dragged, and they follow the timeline. Geomap gains drill-down by topojson level, cartograms, dot-density and hexbin maps, tile grids, and point clusters. Plots can find and label outliers, draw marginal distributions, nest category axes, and show minor ticks, period labels, and UTC dates. Charts take box and lasso selection and streaming rows, and dense lines and axes draw several times faster. Several defaults change what existing charts look like; see the breaking changes.

### Added

#### New charts

- **`Venn`** draws sets and their overlaps from rows of `{sets, size}`. By default each set's and overlap's area matches its size (exact for 2 sets, close for 3), and sets that share nothing sit apart as an Euler diagram. `proportional: false` draws the classic layout, with ellipses for 4 and 5 sets so every combination gets a region. Each region is its own shape, colored by a blend of its sets and labeled with its own count (`labelCounts: "inclusive"` shows each row's size). (#1214) [Example ↗](https://d3plus.org/core/charts/venn/#basic-example)
- **`WordCloud`** sizes one word per row by `size`. Words are placed largest first along a spiral (`spiral`), checked against their letters' real shapes so small words fill the gaps of large ones. The layout is deterministic, shrinks every word before leaving any out, and runs in SSR. `rotate`, `fontMin`, `fontMax`, `fontScale`, `fontWeight`, and `wordPadding` tune it. (#1229) [Example ↗](https://d3plus.org/core/charts/word-cloud/#basic-example)
- **`KPI`** draws a tile per row or group: a label, the value, its change against the previous value in the theme's good or bad color, and a sparkline. With `time` a tile compares the selected periods with the ones before. `delta`, `deltaDirection`, `comparisonLabel`, `sparkline`, and `tileConfig` set it up. (#1213) [Example ↗](https://d3plus.org/core/charts/kpi/#basic-example)
- **`Parliament`** seats one dot per seat along half-circle rings, party by party, with the total in the middle and a dashed majority line. It is built on Waffle's new `layout: "arc"`, which takes `rings`, `innerRadius`, `startAngle`, `endAngle`, `majority`, and `centerLabel`. (#1183) [Parliament ↗](https://d3plus.org/core/charts/parliament/#basic-example) · [Waffle ↗](https://d3plus.org/core/charts/waffle/#arc-layout)
- **`DotPlot`** draws a distribution as stacks of dots (a Wilkinson dot plot), one dot per row or per `unit` of a value, with category rows, colored groups, and centered stacks (`stackDirection: "center"`). `dotRadius` and `binWidth` override the automatic sizing. (#1220) [Example ↗](https://d3plus.org/core/charts/dot-plot/#basic-example)
- **`StripPlot`, `jitter`, and the `Tick` shape.** StripPlot draws one point per row along a category band, jittered sideways. `jitter` on any Plot scatters Circle and Rect marks across their band, each by a hash of its id so nothing jumps on redraw. `shape: "Tick"` draws barcode plots. (#1170) [StripPlot ↗](https://d3plus.org/core/charts/strip-plot/#basic-example) · [Barcode ↗](https://d3plus.org/core/charts/strip-plot/#barcode-plot)
- **`DensityPlot`** draws kernel density curves, overlaid or `stacked`, with one shared bandwidth (`densityConfig.bandwidth`), a `densityScale` of `"area"`, `"count"`, or `"width"`, and an optional `rug`. (#1164) [Example ↗](https://d3plus.org/core/charts/density-plot/#basic-example)
- **`HorizonChart`** folds each time series into a short row of `bands` (negatives flipped in a contrasting hue), with one band size across rows, a band key for a legend, a crosshair through every row, and row labels that hide or solo a row by click or keyboard. (#1174) [Example ↗](https://d3plus.org/core/charts/horizon-chart/#basic-example)
- **`Pareto`** sorts bars largest first under a cumulative-share line on a 0–100% axis, with a dashed 80% reference line (`paretoThreshold`, `paretoThresholdConfig`). (#1162) [Example ↗](https://d3plus.org/core/charts/pareto/#basic-example)
- **`ConnectedScatter`, and `order` on any Plot.** `order` joins each series' points in that order, so a line can double back. `pathArrows` marks the direction and `pathLabels` labels each path's ends. ConnectedScatter is a Scatter with `order` on. (#1165) [ConnectedScatter ↗](https://d3plus.org/core/charts/connected-scatter/#basic-example) · [Scatter ↗](https://d3plus.org/core/charts/scatter/#connected-points)
- **`CyclePlot`** sets one line per month (or quarter, weekday, or hour, via `period`) side by side, each with its mean (`mean`, `meanConfig`). (#1188) [Example ↗](https://d3plus.org/core/charts/cycle-plot/#basic-example)
- **`RadialLine` and `RadialArea`** run each group around a circle for cyclical data: `x` sets the angle and `y` the distance from the center. `closed`, `startAngle`, `direction`, `innerRadius`, and RadialArea's `stacked` shape them. Series are named beside their lines, and the legend hides when every one is. (#1205) [RadialLine ↗](https://d3plus.org/core/charts/radial-line/#basic-example) · [RadialArea ↗](https://d3plus.org/core/charts/radial-area/#basic-example)
- **`RadialTree`, and `orient: "radial"` on Tree**, lay a tree around a circle with its leaves on the edge. `nodeHeight` sets each node's height above the leaves, for dendrograms on any orientation. (#1181) [RadialTree ↗](https://d3plus.org/core/charts/radial-tree/#basic-example) · [Dendrogram ↗](https://d3plus.org/core/charts/tree/#dendrogram)
- **`ScatterMatrix`** draws every pair of `dimensions` as a scatter, with a histogram of each on the diagonal. Hovering a point highlights it in every panel. (#1189) [Example ↗](https://d3plus.org/core/charts/scatter-matrix/#basic-example)
- **`BubbleMatrix`, and `shape: "Circle"` on Matrix**, draw each cell as a circle whose area follows `size` (`sizeScale`), with a size legend. BubbleMatrix's color scale diverges symmetrically around 0 when the values cross it, as a correlation matrix needs. (#1179) [BubbleMatrix ↗](https://d3plus.org/core/charts/bubble-matrix/#basic-example) · [Matrix ↗](https://d3plus.org/core/charts/matrix/#circles-sized-by-value)
- **`TileGridMap`** is a Geomap that draws the US states as equal hexagons; see tile grids below. (#1218) [Example ↗](https://d3plus.org/core/charts/tile-grid-map/#basic-example)

#### Plot charts

- **Outliers.** `outlier: true` finds the outliers in any Plot-family chart by Tukey's fences, or by `"zscore"` or `"mad"` (`outlier: {method, k, group}`), or by your own function. Each is ringed in the text color and labeled "name: value" where there is room, and its tooltip and aria label say "Outlier". `outlierConfig` styles them. (#1230; closes #279) [Example ↗](https://d3plus.org/core/charts/plot/#outliers)
- **Marginal distributions.** `marginals` draws a histogram, box, or density strip of each axis beside a Scatter or any Plot with two continuous axes, per legend group, following the legend, timeline, filter, zoom, and facets. Hovering a point lights the bins holding it, and hovering a bin lights its points. `marginalConfig` sizes and styles them. (#1206) [Example ↗](https://d3plus.org/core/charts/scatter/#marginal-distributions)
- **Error bars on either axis, and on points.** `confidence` takes `{x, y}` bounds, and Scatter, Beeswarm, and other point Plots draw error bars (a cross with both). Labels keep clear of them. (#1171) [Example ↗](https://d3plus.org/core/charts/scatter/#error-bars)
- **BoxWhisker means, points, notches, and widths.** Each box shows a mean diamond (`boxMean`) and its jittered points (`boxPoints`). `boxNotch` notches it at the median's 95% interval, and `boxWidthByCount` sizes it by √n (`boxCount` for precomputed boxes). (#1172) [Example ↗](https://d3plus.org/core/charts/box-whisker/#means-and-points)
- **Moving-average trend lines.** `trendLine: "movingAverage"` draws a rolling mean over a `window` of points or of time (`{days: 30}`), trailing or `center`ed, with ±2σ Bollinger `bands`. A trend label that would run off the plot slides back along its line. `@d3plus/math` gains `movingAverage`, `movingWindow`, and `movingSpan`. (#1163) [Example ↗](https://d3plus.org/core/charts/line-plot/#moving-average)
- **Dumbbell arrows and bars.** `arrows: true` draws each connector as an arrow from the first value to the last, and `connector: "bar"` draws a floating bar (`connectorWidth`). Arrows and bars are colored by direction (`increaseColor`, `decreaseColor`), and the tooltip adds a Change or Range row. (#1185) [Example ↗](https://d3plus.org/core/charts/dumbbell/#change-arrows)
- **Likert centering.** `stackNeutral` names a diverging stacked BarChart's neutral answer, which then straddles zero with the other answers stacked outward from it, without negating any data. (#1184) [Example ↗](https://d3plus.org/core/charts/bar-chart/#likert-scale-with-a-neutral-center)
- **Area bump charts.** `size` on a BumpChart turns each series into a band whose thickness shows its value, with `bandPadding` between ranks. (#1178) [Example ↗](https://d3plus.org/core/charts/bump-chart/#bands-sized-by-value)
- **Fixed aspect ratio.** `aspectRatio` draws one y unit that many times as long as one x unit, shrinking the plot along its long side. (#1177) [Example ↗](https://d3plus.org/core/charts/plot/#fixed-aspect-ratio)
- **Downsampling.** LinePlot and AreaPlot series with more than 2 points per pixel are thinned with Largest-Triangle-Three-Buckets, keeping their peaks and dips, while hover and tooltips read every row. Zooming in brings detail back. `downsample` sets the point count, and `false` turns it off. (#1209) [Example ↗](https://d3plus.org/core/charts/line-plot/#downsampling-dense-lines)
- **A hover band over a bar's slot.** Hovering a bar, or the empty part of its slot, draws a light band over the whole slot to show where its hover and click reach. `shapeConfig.Bar.hitAreaStyle` restyles it, and `false` turns it off. The empty part of a stacked column now reaches its nearest segment. (#1247; closes #1243)

#### Axes

- **Multi-level category axes.** An array of keys in `x` (or `y`), outermost first, nests the categories: `x: ["year", "quarter"]` labels each quarter and each year once beneath them, with dividers between years. `levelConfig`, `levelDividerConfig`, and `levelFormat` style the outer levels, and `xDomain` takes lists of level values. Standalone Axis gains `levels`. (#1207) [BarChart ↗](https://d3plus.org/core/charts/bar-chart/#multi-level-category-axis) · [Axis ↗](https://d3plus.org/core/components/axis/#multi-level-categories)
- **Minor ticks and grid lines.** `minorTicks` draws short unlabeled ticks between the labeled ones (calendar units on time axes), thinning whole levels when crowded. `minorGrid` and `minorGridConfig` draw fainter grid lines at them. (#1176) [Example ↗](https://d3plus.org/core/components/axis/#minor-ticks)
- **Period labels.** `tickLabelPosition: "period"` centers each date label in the period it names, with ticks and grid lines staying on the boundaries. `@d3plus/format` gains `dateInterval`. (#1175) [Example ↗](https://d3plus.org/core/charts/line-plot/#period-labels)
- **UTC time axes.** `utc: true` on any axis config places, labels, and parses that axis's dates in UTC, along with its domain, ticks, `rangeBreaks`, reference lines, annotations, tooltips, and the timeline. Gantt, Priestley, Candlestick, and Calendar follow it, and `scale: "utc"` is shorthand. `@d3plus/format`'s date formatters and `@d3plus/dom`'s `date` take a `utc` option. (#1166) [Guide ↗](https://d3plus.org/guides/data/#utc-time-axes) · [Calendar ↗](https://d3plus.org/core/charts/calendar/#utc-days)

#### Networks, trees, and maps

- **Live network layouts.** A Network of up to `forceLive` nodes (200 by default) draws its usual layout, then settles it on screen with a force simulation in about 2.5s. (#1232; closes #111) [Example ↗](https://d3plus.org/core/charts/network/#live-layout-and-dragging)
- **Dragging nodes.** `nodeDrag` (on by default) lets you drag Network nodes, which stay pinned where dropped until double-clicked, and move Sankey nodes up and down their column, pushing the others aside. Shift + arrow keys move a focused node, and Shift+Backspace puts it back. (#1232) [Network ↗](https://d3plus.org/core/charts/network/#live-layout-and-dragging) · [Sankey ↗](https://d3plus.org/core/charts/sankey/#dragging-nodes)
- **Networks over time.** `time` filters `nodes` and `links` too. Nodes keep their place between periods, new ones enter beside a neighbor, and link widths keep one scale. (#1232; closes #64) [Example ↗](https://d3plus.org/core/charts/network/#networks-over-time)
- **Circular Network layout.** `layout: "circle"` places nodes around a circle, grouped by cluster (`nodeSort`), with links bowed toward the center by `linkBow`. (#1181) [Example ↗](https://d3plus.org/core/charts/network/#circle-layout)
- **Labels slide before they hide.** A Network, Plot, or Geomap point label with no room inside or beside its mark slides along a side or onto a diagonal, choosing the spot that crosses the fewest links, and can move a neighbor's label to make room. `labelSlide: false` turns it off. (#1241)
- **Geomap drill-down.** `topojson` (and `topojsonKey`) take one entry per `groupBy` level. Clicking a region zooms to it and draws its children, its neighbors stay faded (`topojsonNeighborOpacity`), and Back climbs out. (#1238) [Example ↗](https://d3plus.org/core/charts/geomap/#drill-down-map)
- **Cartograms.** `cartogram` takes `"dorling"` (circles), `"demers"` (squares), or `"contiguous"` (regions stretched in place), sized by `cartogramSize` and morphing from the map. Dorling and Demers draw a size legend; `SizeLegend` gains `shape`. (#1215, #1216; part of #516) [Dorling ↗](https://d3plus.org/core/charts/geomap/#dorling-cartogram) · [Demers ↗](https://d3plus.org/core/charts/geomap/#demers-cartogram) · [Contiguous ↗](https://d3plus.org/core/charts/geomap/#contiguous-cartogram)
- **Dot-density and hexbin maps.** `dotDensity: {value, per}` scatters a dot per `per` units inside each region, colored by category with an outer `groupBy`, switching to Canvas past 20,000 dots. `hexbin` bins point data into hexagons that re-bin as you zoom. (#1217) [Dot density ↗](https://d3plus.org/core/charts/geomap/#dot-density-map) · [Hexbin ↗](https://d3plus.org/core/charts/geomap/#hexbin-map)
- **Tile-grid maps.** `tileGrid: "us-states"` draws each state as an equal hexagon, with no topojson needed. A `{id: [col, row]}` grid lays out any regions, `tileGridShape: "square"` draws squares, and with a topojson the outlines morph to their tiles. (#1218) [Example ↗](https://d3plus.org/core/charts/geomap/#tile-grid-map)
- **Point clusters.** Overlapping Geomap points merge into pie bubbles that split as you zoom in. Clicking one zooms to its points, and points that still coincide fan out. `pointCluster` sets the `radius`, and `false` turns it off. (#1231; closes #7) [Example ↗](https://d3plus.org/core/charts/geomap/#point-clusters)
- **Map-shaped small multiples.** `facetConfig.layout` arranges panels like a map: `"us-states"`, `"eu-countries"`, `"world-regions"`, or your own grid. (#1190) [Guide ↗](https://d3plus.org/guides/small-multiples/#map-layouts)

#### Interaction and data

- **Box and lasso selection.** Charts with zoom controls gain Box Select and Lasso Select buttons (`selectMode` starts with one on). The marks inside stay lit, Shift adds to the selection, and Esc clears it. `on("select", rows => …)` reports it, `selection()` reads or sets it from code, and `selectStyle` styles the drawn region. (#1212) [Guide ↗](https://d3plus.org/guides/interactivity/#box-and-lasso-selection)
- **"More Controls" menu.** Top-left buttons that don't fit move into a "⋯" menu. (#1212)
- **Streaming rows.** `viz.append(rows, {window})` adds rows and redraws, sliding the axis along. `window` keeps a number of rows or a span of time such as `"5 minutes"`. (#1208) [Example ↗](https://d3plus.org/core/charts/viz/#streaming-rows)
- **`Image` `preserveAspectRatio`**, as a constant or per row, on SVG and Canvas. `@d3plus/render` exports `parsePreserveAspectRatio` and `imageFit`. (#1245) [Example ↗](https://d3plus.org/core/shapes/image/#fitting-the-box)
- **Tooltip stacking.** A `z-index` in `tooltipStyle` now lifts the tooltip's portal, so a page's sticky header no longer covers it. (#1169) [Example ↗](https://d3plus.org/core/components/tooltip/#stacking-above-sticky-headers)
- `@d3plus/format` exports `formatOrdinal(n, locale)`, and `@d3plus/locales` exports `findWeekend(locale)` and `fillPlaceholders`, so translations can take numbered placeholders (`"{0} hidden"`). (#1174, #1194, #1219) [`formatOrdinal` ↗](https://d3plus.org/format/format-ordinal/)
- `@d3plus/render` exports `explicitPathD` and `interpolatePathD`. (#1167)
- New chart classes are available from the React, Vue, and custom-element wrappers.
- New strings are translated in every locale, among them "Outlier", "Majority: {0}", "Seats", "Cumulative Share", "Relative Density", "Moving Average", "Critical path", "Slack", "Box Select", "Lasso Select", "More Controls", and the node-drag announcements.

### Changed

- **The hand cursor shows only where a click lands**: over the mark, its bar slot, or a point within `hoverDistance`, and no longer over axes, titles, and empty plot. It no longer sticks after a click redraws the chart. (#1247)
- **Labels paint with their own shapes**, so a shape drawn on top covers the labels beneath it. With `labelPosition: "auto"`, a covered circle label moves beside its circle. Labels outside their shapes stay on top. (#1211)
- **Network's precomputed layout is a real force simulation.** Stars draw as rings, trees spread out, and nodes are about twice their old size. Every Network without `x`/`y` in its data lays out differently. (#1239)
- **Network and Sankey nodes can be dragged by default**, and small Networks settle live after their first paint. (#1232)
- **Geomap clusters overlapping points automatically.** Maps whose points don't overlap look the same. (#1231)
- **Gantt highlights its critical path** when its `dependencies` chain from the first task to the last, fading every other task. Slack counts working days in the locale's week. `criticalPath: false` turns it off. (#1219) [Example ↗](https://d3plus.org/core/charts/gantt/#critical-path)
- **A Gantt date-only `end` runs through the end of that day**, so a task ending March 8 covers March 8. (#1219)
- **BoxWhisker shows a mean diamond and its jittered points** on every computed box. (#1172)
- **BoxWhisker boxes follow `discrete`**: `discrete: "y"` draws horizontal boxes without setting `orient`. (#1204)
- **A flat box draws its median in the whiskers' color.** A median contrasts with its box's fill only when the body is at least 2px thick. (#1246)
- **Axes near zero start at zero**: an axis whose low end is under 10% of its high end starts at 0, so [24, 313] becomes [0, 320]. (#1196)
- **A domain end you set stays put** on value axes, and points beyond it are clipped. (#1197)
- **An axis of text values is discrete** when `discrete` isn't set, on Scatter, BubbleChart, and any Plot, where every point drew at NaN. (#1201)
- **A Plot's bars and areas grow from 0** with no `baseline` set, and a Plot drawing bars, areas, or boxes infers `discrete: "x"` as BarChart does. (#1228)
- **Links stop at their nodes' outlines** in Network, Rings, ArcDiagram, Tree, and Geomap flows, and arrowed links stop at the head's base. (#1168)
- **Log axes draw minor ticks at 2–9** in each decade, thinning on short axes. (#1176)
- **In a Plot, `scale: "auto"` on a date axis is a time scale.** (#1166)
- **Swatches carry their mark's stroke and texture** in tooltips and legends, and legend swatches read per-shape `stroke` and `texture`. (#1242)
- **Legend entries stay lit while their group is lit**, on hover, `active`, and `highlight`, for nested Sunburst, Icicle, and Pack marks and Network clusters. (#1160)
- **Key highlights hold across the gaps** between legend entries and color-scale swatches, and their tooltips open beside the key instead of over it. (#1161)
- **Axis hover badges cover their tick label** and hide the labels they overlap. (#1199)
- **Hovered, active, and highlighted marks rise above other marks' labels**, also under breaks and domain clips, and marks slide instead of flashing when a break or domain cut toggles. (#1186)
- **Line and area updates slide**: points are matched by x across redraws, so a `.data(rows).render()` update slides each line along. On Canvas, an interrupted animation starts from the frame last painted. (#1208)
- **SVG elements fade in and out** on enter and exit, as on Canvas. (#1167)
- **Labels along paths** follow a smoothed copy of their path, skip bends too tight for their letters (`minRadius`), and line labels don't climb past 45° (`lineLabelConfig.maxSlope`). Tight inner Sunburst and Donut ring labels on the bottom half draw straight. (#1180)
- **Line, trend, and contour labels gray and dim with their lines** under `highlight` and hover. (#1193)
- **BumpChart ranks read as ordinals** ("1st", "2nd") in tooltips, and a hovered series keeps its rank labels lit. (#1194)
- **`formatAbbreviate` trims whole numbers in comma-decimal locales** ("30", not "30,0") and keeps an explicit precision's zeros (`",.2f"` gives "1.50"). Candlestick's change shows two decimals. (#1173)
- **Image on Canvas letterboxes** like SVG when `preserveAspectRatio` is unset, as do server-rendered PNGs. (#1245)
- **`merge` (`@d3plus/data`) keeps an array every merged row shares whole**, so a Geomap point at `[0, 0]` or `[-30, -30]` draws. (#1235)
- **Two Dates for the same moment are one category** when rows merge. (#1207)
- **Swarm charts give numeric categories their own lanes** with `discrete` set. (#1220)
- **Color scales over 2 or 3 values that cross zero** keep a color on each side, and even `buckets` counts split evenly around the midpoint. (#1182)
- **Diverging quantile scales** split each side at its own quantiles, and log axes crossing zero size each side by decades. (#1187)
- zh-CN and ar-SA translate "Share" as a proportion, not as sharing. (#1162)
- **Dense axes draw much faster.** Tick filtering and label measurement run in linear time and share their measurements across a draw, so a 10,000-point numeric LinePlot draws in about 1.65s instead of 11.5s, with the same labels. A 100,000-point LinePlot draws in 3.7s instead of 6s. (#1209, #1223, #1227)

### Fixed

- `config({key: RESET})` and `viz.key(RESET)` restore the default the chart itself declares. A Donut's `padPixel(RESET)` drew nothing, a value set before the first `config()` was taken for the default, and Geomap's `projectionRotate(RESET)` threw. (#1225)
- A Plot's `shapeConfig` sizes threw on numbers (`Rect: {width: 36}`), and now also take field names. (#1224)
- `shapeConfig.Line.label` on a LinePlot threw whenever a line had no end label. (#1226)
- A generic Plot of bars with no `discrete` threw, and its areas and boxes summed their years. (#1228)
- A Plot over Dates drew nothing when rows shared a `groupBy` id, and a `scale: "time"` axis drew date strings at NaN. An axis with `scale: "time"` over Dates without `time` drew NaN paths. (#1188, #1221)
- A LinePlot with a continuous x scale read `xDomain` as two categories and dropped every other row. (#1234)
- A Scatter's x axis stretched to fit its y `confidence` bounds, and a Scatter with `confidence` drew no error bars. (#1171)
- Dragging a brush, panning, or drawing a selection left the previously hovered mark lit, with the crosshair showing. (#1222)
- Hovering one point after another stacked the first point's confidence, threshold, and color-scale rows in later tooltips. (#1233)
- A `groupBy` function gave every legend swatch the same color and every Treemap header the same name. (#1236)
- A Geomap region with no data read "undefined, undefined" when hovered. It is now named by its topojson `properties.name`. (#1237)
- Geomap's flow-link and cluster click handlers stopped drillable regions from showing "Click to Expand", and hovering a group row marked a value on the color scale. (#1238)
- A faceted Network or ArcDiagram drew every node in every panel, and a degenerate layout could fail the draw with "Network could not draw". (#1239, #1240)
- Network and ArcDiagram drew Rect nodes as 2r squares, ignoring `shapeConfig.Rect`. Rings, Network, and ArcDiagram ran links, loops, and labels to a circle inside Rect nodes. (#1191, #1198, #1203)
- A BoxWhisker box with no body vanished on dark colors. (#1246; closes #1244)
- Single-level BoxWhisker tooltips had an empty title. (#1195)
- On Canvas, a bar's click slot showed the hand over most of the plot. (#1247)
- Hovering a line with numeric x categories dimmed every x tick label. (#1202)
- Canvas Matrix and BubbleMatrix drew black lines along their cell edges, and Canvas drew any unparseable stroke black. (#1192)
- Straight links and Radar spokes vanished during a redraw transition, and a tweened SVG path with no shape logged `d: "null"`. (#1167, #1168)
- Color scale edge cases: a `color` array including the midpoint color added a bucket, log diverging scales near ±1 lost their poles, Jenks over negative values used the wrong ramp, and a log scale rewrote the user's `buckets`. (#1187)
- A horizontal or vertical Tree under a tall top margin lost every label at a depth. (#1181)
- Small-multiple edge panels drew smaller plots in narrow grids. (#1190)
- A Plot's y grid lines ran past the plot when the y axis was shifted right. (#1177)
- A horizontal bar chart's top bar ran under its x2 axis. (#1162)
- A swarm whose dots were labeled with their category hid the category tick labels. (#1220)
- Under `highlight`, text halos were grayed. (#1193)
- `pack.hover()` with no argument cleared the hover. It returns the hover predicate again. (#1160)
- On d3plus.org, tooltips drew under the sidebar and the "On this page" strip. (#1169)

### Documentation

- Site pages for every new chart, `formatOrdinal`, and `TileGridMap`, and new sections on the Plot, LinePlot, Scatter, BarChart, BoxWhisker, BumpChart, Dumbbell, Gantt, Geomap, Matrix, Network, Sankey, Tree, Waffle, Viz, Calendar, Axis, Tooltip, and Image pages.
- New guide sections: box and lasso selection, UTC time axes, map layouts for small multiples, translation placeholders, and row-label Tab stops.
- Site data adds us-atlas `counties-10m.json` and county population for the drill-down example. (#1238)

### Developer & tooling

- `ChartDefinition` facet hooks gain `align`, so panels labeled only on their outer edges line up. Charts can add reference lines of their own (`_plotReferenceLines`) and mark a `tickFormat` as a tick label (`_tickLabelFormats`). (#1162, #1189, #1194)
- Browser tests can run in another time zone (`emulateTimezone`). (#1166)
- Fixed a hover tick test that failed on main when #1199 and #1202 met. (#1210)

### Breaking changes

Most charts upgrade without code changes, but many new defaults change what existing charts look like, and visual-regression snapshots will change.

- **Network layouts change.** Every Network without `x`/`y` in its data gets a new precomputed layout, then settles live when it has 200 nodes or fewer. `forceLive: false` keeps it still. (#1232, #1239)
- **Network and Sankey nodes drag**, and Shift + arrow keys move a focused node. `nodeDrag: false` turns both off. (#1232)
- **Geomap clusters overlapping points.** `pointCluster: false` keeps one marker per row. (#1231)
- **Gantt highlights its critical path**, and date-only `end` dates run through their day. `criticalPath: false` turns the highlight off. (#1219)
- **BoxWhisker draws means and points.** `boxMean: false` and `boxPoints: false` bring the old look back. (#1172)
- **LinePlots and AreaPlots thin dense series.** `downsample: false` draws every point. (#1209)
- **Bars show a hover band.** `shapeConfig: {Bar: {hitAreaStyle: false}}` hides it. (#1247)
- **Axes near zero start at zero**, and a domain end you set is no longer padded. (#1196, #1197)
- **Labels paint with their shapes**, and covered circle labels move outside them. `labelPosition: "inside"` keeps them inside. (#1211)
- **Point labels slide along their marks** instead of hiding. `labelSlide: false` hides them as before. (#1241)
- **`"symlog"` is no longer an axis `scale`.** Log axes already handle 0 and negatives; any name an axis doesn't draw warns and draws linear. (#1166)
- **`formatAbbreviate`** drops ",0" from whole numbers in comma-decimal locales and keeps an explicit precision's zeros. (#1173)
- **Charts no longer call `Legend.hover()` or `Legend.active()`**; legend dimming comes from the scene. (#1160)
- **More controls in the toolbar.** Box Select and Lasso Select join the zoom buttons, so the top-left toolbar is wider. (#1212)

## 4.12.0

This release adds center labels to Donut, Sunburst, and RadialBar, a bivariate color scale, network measures in node tooltips, more rings on Rings, vertex dots on Radar, and ways to zoom without the zoom buttons. Axis titles and tick labels take tooltips, and a `tooltip` function learns which `groupBy` level it is showing. Axes and color scales keep within their room: labels are cut short instead of left out, `maxSize` holds, and a color scale takes at most a third of the chart. Every chart on a page shares one data cache. Several defaults change what existing charts look like; see Changed.

### Added

#### Charts

- **`centerLabel`** writes text in the empty middle of a Donut (any Pie with an `innerRadius`), Sunburst, or RadialBar. `true` draws the total of the drawn rows, abbreviated like the `total` bar; a string draws itself; a function `(data, total) => text` gets the drawn rows and their total. It shrinks to fit the hole (or a half donut's open sector), follows hidden legend entries, and takes no pointer events. `centerLabelConfig` styles it. (#1157; closes #1130) [Donut ↗](https://d3plus.org/core/charts/donut/#center-label) · [Sunburst ↗](https://d3plus.org/core/charts/sunburst/#center-label) · [RadialBar ↗](https://d3plus.org/core/charts/radial-bar/#center-label)
- **Bivariate color scales.** `colorScale: ["a", "b"]` splits each field into quantile bins and colors each shape from a grid (3×3 by default, Joshua Stevens' blue–red scheme). The key draws the grid as a diamond, and hovering a cell highlights its shapes, or a shape lights its cell. `colorScaleConfig` gains `bivariateBuckets`, `bivariateColors`, and `bivariateLabels`. (#1125; closes #298) [Geomap ↗](https://d3plus.org/core/charts/geomap/#bivariate-choropleth) · [ColorScale ↗](https://d3plus.org/core/components/color-scale/#bivariate-scale)
- **Network measures in node tooltips.** Network, Rings, ArcDiagram, and Sankey node tooltips list degree (in- and out-degree when the chart draws arrows, and always on Sankey), betweenness, and closeness, plus the cluster when clusters color the chart. Betweenness and closeness are computed in idle time after the draw and show "…" until ready. `nodeTooltipStats` picks the measures, and `nodeTooltipStatsConfig: {weighted: true}` treats stronger links as shorter steps. (#1126; closes #293) [Example ↗](https://d3plus.org/core/charts/network/#network-measures)
- **Rings `hops`** sets how many rings of connections surround the center (default 2, as before). At 3 or more, the rings are evenly spaced and the center shrinks to match. `ringLinks: true` draws links between nodes on the outermost ring. (#1124; closes #205) [Example ↗](https://d3plus.org/core/charts/rings/#hops)
- **Radar vertex dots.** Each polygon has a dot on every vertex, styled by `shapeConfig.Circle` (`r: 0` hides them). Hovering a dot shows that group's value for that metric and dims every other metric name. (#1123; closes #436) [Example ↗](https://d3plus.org/core/charts/radar/#vertex-dots)
- **Nodes from data.** Network and ArcDiagram given `data` and `links` but no `nodes` draw a node for every data row and every link end, where they drew nothing. Sankey without `nodes` adds the data rows no link uses. (#1127; closes #118)
- **Curved polar category names.** PolarArea, RadialBar with `discrete: "angle"`, and RadialMatrix curve their category names just outside the circle, as Radar does, when they fit. `labelPosition: "inside"` or `"outside"` keeps them straight. (#1113) [Example ↗](https://d3plus.org/core/charts/polar-area/#crowded-categories)
- **Color scale values in tooltips.** Every chart with a `colorScale` starts its shape tooltips with the hovered row's value (both for a bivariate scale), named by `colorScaleConfig.axisConfig.title` and formatted by its `tickFormat`. (#1125)

#### Zoom

- **Zooming without the buttons.** `zoomControls: false` hides the zoom buttons and gives their room back to the title, legend, and color scale, while zoom stays on. `zoomDrag: "brush"` makes a drag draw a box to zoom into (Shift + drag pans, Escape cancels). `zoomDoubleClick` takes `"in"` (the default), `"reset"`, or `false`. Every chart gains `zoomIn()`, `zoomOut()`, `zoomReset()`, and `zoomBrush(on?)`, so a page can drive zoom from its own buttons. (#1158; closes #1129) [Guide ↗](https://d3plus.org/guides/interactivity/#zooming-without-the-buttons)

#### Axes, color scales, and tooltips

- **Axis tooltips.** Axis configs take `titleTooltip` and `tickTooltip`: text, a function of the title or of the tick's value and index, or a tooltip config. With neither set, a title or label cut short shows its whole text when hovered, and `false` shows nothing. They work on the Plot family, Matrix, Priestley, Gantt, ParallelCoordinates (per axis through `dimensionConfig`), Pyramid's center labels, Alluvial's column titles (`dimensionTitleConfig.titleTooltip`), and every kind of color scale. New `AxisTooltipConfig` type. (#1141, #1144, #1145; closes #167, #441) [Guide ↗](https://d3plus.org/guides/interactivity/#axis-tooltips)
- **Tooltips that know their level.** A `tooltip` function receives a third argument, `{depth, maxDepth, legend}`, so `tooltip: (d, i, {depth, maxDepth}) => depth === maxDepth` keeps tooltips to the deepest level of a chart that drills down. Charts that draw several levels at once report each mark's own. New `TooltipLevels` type. (#1147; closes #364) [Example ↗](https://d3plus.org/guides/interactivity/#only-at-the-deepest-level)
- **`maxSize` as a function.** An axis's `maxSize` takes a function of the room across its labels, such as `yConfig: {maxSize: size => size / 3}`, on a standalone Axis, the Plot family, Priestley, and ParallelCoordinates. (#1148; closes #765) [Example ↗](https://d3plus.org/core/components/axis/#label-room)
- **Color scale size.** `colorScaleConfig.width` (at the left or right) or `height` (at the top or bottom) replaces the third of the chart a color scale may take, and along the top or bottom `width` sets its length in place of `colorScaleMaxSize`. `colorScaleConfig.axisConfig.maxSize` and `legendConfig.width`/`height` set the room for its labels. (#1152, #1154)
- **`breakConfig.spaceMin`** lets axis breaks shrink, down to that many pixels, on an axis too short to hold them, instead of being dropped. (#1134)

#### Data

- **One data cache per page.** Every chart on a page shares one cache of fetched responses, so charts loading the same URL make one request between them, including requests already under way. Each chart still gets its own copy of the rows. The cache drops the least recently used responses past about 50 MB, and `clearDataCache()` (from `@d3plus/data`, and `d3plus.clearDataCache` on the core UMD global) empties it. `@d3plus/ssr` renders each keep a private cache. (#1122) [Guide ↗](https://d3plus.org/guides/data/#caching) · [`clearDataCache` ↗](https://d3plus.org/data/clear-data-cache/)
- Spanish, Portuguese, Chinese, and Arabic translations for the network measure labels. (#1126)

### Changed

- **Color scales take at most a third of the chart**, counting bar, ticks, labels, and title. Long labels wrap, are cut short, or are left out instead of squeezing the chart. A scale at the top keeps clear of the corner buttons. Swatch labels that don't fit are cut short with "..." instead of left out, and a swatch scale's title wraps within its room. (#1152, #1154; closes #533)
- **Axes keep within their `maxSize`.** Slanted labels wrap onto fewer, longer lines, and labels stagger only when both rows fit. Labels that still reach past the limit are left out (or the title gives way, when that lets every label fit). Axes with no `maxSize`, or a chart's own default limit, lay out as before. (#1153)
- **Labels and titles are cut short instead of left out.** An axis label or title whose first word is too wide is cut mid-word with "...", and labels with their own share of the axis are cut within it instead of leaving the axis unlabeled. (#1138, #1153)
- **Axis labels, axis titles, and legends are measured as they are painted**, at 1.2 times the font size (or the configured `lineHeight`) instead of 1.4. A one-line Plot axis title claims 20px (was 22), legends with several rows are shorter, and legend labels no longer wrap about 10px early. (#1136, #1137)
- **A brushed box fills a Plot's plot** along the axes it zooms, so each zoomed axis shows the brushed range. It was fit to the whole chart, margins included, with one scale for both directions, and `zoomPadding` no longer pads it. (#1159)
- **A Plot's default legend hides** when every Circle, Rect, and Bar shows its whole label and it reads as its legend entry would, as it already did for lines and stacked areas named along their marks. (#1116)
- **Radar polygons are see-through**: 25% fill with a 2px outline, so overlapping groups stay readable. Only the vertex dots take the pointer, unless they are hidden. (#1123)
- **Degree replaces the "Connections" row** in node tooltips. (#1126)
- **Links between two nodes on the same Rings ring** follow the ring the shorter way around, outside it, instead of cutting across the chart. (#1124)
- **Rings node labels outside their nodes** draw over a halo in the chart's background, so links behind them don't run through the text. (#1127)
- **Network nodes without links** are placed in rows under the linked nodes instead of drifting away and shrinking the rest of the chart. Networks where every node has a link lay out as before. (#1127)
- **Pack group circles** are filled with their group's color (at `packOpacity`) instead of gray, and the outermost circle takes the neutral tone Treemap uses for group headers. Their `shapeConfig` accessors and `packOpacity` receive the group's merged row instead of the nest entry `{key, values}`. (#1133)
- **RadialMatrix draws larger**: the circle is no longer inset by a fixed label box when its column names curve. (#1113)
- **Areas grow from their baseline** when they enter, a stack rising as one, and sink back onto it when they exit. Band names fade in as their bands arrive. (#1115)
- **Draw errors are reported.** An error thrown while a chart draws is logged as `d3plus: <Chart> could not draw.` instead of an unhandled promise rejection, the `render(callback)` callback still runs, and the chart keeps what it last painted. (#1131)
- **Pointer cursor.** A shape or legend entry that does something on click shows the pointer even with its tooltip off, and a `click.shape` handler made with `bind` counts as the user's. "Click to Expand" shows only while the chart's own drill-down or zoom click is installed. (#1147, #1149)
- **`nest` (`@d3plus/data`)** makes each row without a key at some level a leaf of the group above, beside its other rows and sub-groups. Before, a keyless first child replaced the whole group with its first row. `0` and `false` are keys; `undefined`, `null`, and `""` are not. (#1151)
- **`textWrap` (`@d3plus/text`)** works out its default line height from each wrap's font size instead of keeping its first wrap's. `lineHeight()` returns that default when none is set, and `lineHeight(undefined)` returns to it. (#1137)
- `colorScaleConfig` is typed with `buckets`, `bucketAxis`, `bucketFormat`, `bucketJoiner`, `color`, `domain`, `midpoint`, `size`, `padding`, `rectConfig`, `legendConfig`, `width`, and `height`, and drops `colors`, which no color scale reads (use `color`). (#1148, #1152, #1154)

### Fixed

- Hovering a `lineMarkers` circle showed the series' last point instead of its own. (#1121; closes #1112)
- Hovering a Network or ArcDiagram legend entry highlighted nothing, and a cluster entry's tooltip listed every member instead of the cluster's name. (#1114)
- Clicking a Pack group circle drilled down with an undefined id and drew an empty chart. Group circles were named "undefined" to screen readers and were keyed by layout position, so a reordering redraw animated one circle into another. (#1132, #1133)
- Tree overwrote a data field named `depth`, drawing duplicate nodes with numeric labels. `depth` didn't stop a Tree at that level, a group keyed `0` or `false` drew as a leaf labeled "undefined", and a row missing a `groupBy` key was labeled "undefined" or "null". Branch nodes' accessible names listed their leaves' ids. (#1150, #1151)
- Canvas charts kept the default cursor over clickable shapes, legend entries, and Icicle and Sunburst nodes. (#1149)
- On Canvas, a group with `interactive: false` still took the pointer, so a Gantt's time axis showed tooltips and fired shape handlers. (#1140)
- On SVG, every element sharing a scene key resolved to the last such node, so the four titles of a chart with `x2` and `y2` axes all picked the last one. (#1146)
- Hovering a plain tick label or axis title on a Priestley, Matrix, Pyramid, Gantt, or color scale showed a tooltip built from the tick (or "undefined"), asked for the pointer, and fired the shape events. Hovering a color scale's gradient or bucket bar did the same and left every shape dimmed. (#1141, #1145)
- A number for a y axis label's `fontSize`, or for an axis's or timeline's `shapeConfig.lineHeight`, threw during the draw and left the chart unrendered. (#1143)
- A Priestley's bars slid behind its axis under a left margin, and with `facet` every panel's bars landed in the first column. (#1142)
- A Pyramid's center gutter collapsed on a narrow chart and blanked every category label. It now narrows and cuts its labels, and moves them to the left axis when even that doesn't fit. (#1134)
- A short Plot drew its x-axis end labels over a plot collapsed to nothing. (#1137)
- With `rounding: "inside"` and custom `ticks`, "800+" could land beside "1k": the open-ended markers now go on the lowest and highest labels drawn. (#1139)
- TextBox's ellipsis stripped every period from the text it kept, so "Ages 0.5 to 4.5 years" read "Ages 05 to 45...". (#1135)
- A tooltip title, body, or footer turned off with `false` still held the text "false". (#1123)
- Moving off a color scale swatch onto a chart with shape hover off (such as Geomap) left the dimming in place. (#1125)
- `colorScaleConfig` set once and later reset kept applying on later renders. (#1154)
- A `maxSize` in a ParallelCoordinates `axisConfig` was overridden by the chart's default. A horizontal axis's flat labels could run 5px past its `maxSize`. (#1148, #1152)
- `destroy()` and off-screen unloading left a Network's queued betweenness and closeness work running. (#1127)
- A `dataFormat` that threw on a cached load didn't fail that load. (#1131)

### Documentation

- The Geomap and Treemap examples that loaded from datausa.io carry their data inline and draw states from a local `us-atlas` file, since datausa.io stopped sending CORS headers and left the Geomap page empty. (#1155)
- About 50 config descriptions are cut to what the option does, its values, and its default; `labelPosition` goes from 88 lines to 19. (#1118)
- New examples for center labels, bivariate scales, network measures, Rings hops, Radar dots, axis tooltips, tooltip levels, zooming without the buttons, axis label room, choosing color scale labels, and Plot backgrounds. (#1113, #1123–#1127, #1141, #1147, #1148, #1157, #1158; closes #299)

### Developer & tooling

- Fixed the intermittent CI failure "Browser connection was closed": the browser test helpers collect garbage in Chromium every eighth load of d3plus, before its shared-memory buffers hit the 32 GiB cap. (#1128)
- `pnpm test:site` no longer reaches out to datausa.io, scrolls each chart into view, and no longer counts an svg with only its title as drawn. (#1155)

## 4.11.0

This release adds eight chart types and gives the node-link charts (Network, Rings, Sankey, ArcDiagram, and Geomap's new flow links) link tooltips, colors, labels, self-loops, clusters, and edge bundling. Every chart gains themes, keyboard navigation, and reduced motion. Labels now run along lines, bands, rings, and links, and small Pie slices are labeled outside the ring. TextBox can justify text and set it along a path. Profiling made large charts several times faster. d3plus.org moves from Storybook to a new docs site where every example is editable. Many new defaults change what existing charts look like, and link accessors now receive node data; see the breaking changes.

### Added

#### New charts

- **`Scatter`, `BubbleChart`, and `Streamgraph`.** Scatter is a Plot of circles on continuous x and y axes. BubbleChart sizes them by `size`, with each bubble's area proportional to its value and the largest drawn first. Streamgraph is a StackedArea centered on its baseline. Plot gains `sizeZero`, which starts the size scale at zero. (#1043) [Scatter ↗](https://d3plus.org/core/charts/scatter/#basic-example) · [BubbleChart ↗](https://d3plus.org/core/charts/bubble-chart/#basic-example) · [Streamgraph ↗](https://d3plus.org/core/charts/streamgraph/#basic-example)
- **`Hexbin`** bins a scatter's points into hexagons or squares (`binShape`, `binSize`), colored by count or by an aggregated field (`binValue`). `contours` draws density contours as lines or filled bands, alone or over the bins or points. Zooming recounts the bins and refits the color scale to the ones in view. (#1050) [Example ↗](https://d3plus.org/core/charts/hexbin/#basic-example)
- **`SlopeChart`** compares two periods: lines labeled with their values at both ends, no y axis, and no legend. `slopeColor: true` colors each line by whether it rises, falls, or stays flat. (#1051) [Example ↗](https://d3plus.org/core/charts/slope-chart/#basic-example)
- **`Gantt`** draws tasks as bars on a time axis, one labeled row per task, with phase groups (`group`), milestones, dependency arrows (`dependencies`), progress fills (`progress`), and a "Today" line (`today`). Hiding weekends with `rangeBreaks` makes task durations count working days. (#1052, #1071) [Example ↗](https://d3plus.org/core/charts/gantt/#basic-example)
- **`Alluvial`** (parallel sets) shows how plain rows flow across categorical columns (`dimensions`), with no nodes or links to build. Bands keep their `colorBy` color across every column, and hovering a band highlights the rows it carries through all of them. (#1053) [Example ↗](https://d3plus.org/core/charts/alluvial/#basic-example)
- **`ArcDiagram`** places a network's nodes along one line and draws each link as an arc. It takes Network's data and accessors, plus `nodeSort`, `arcSide`, and `orient`. (#1054) [Example ↗](https://d3plus.org/core/charts/arc-diagram/#basic-example)

#### Themes and accessibility

- **Themes.** `theme` takes `"auto"` (the default: colors follow the page, as before), `"light"`, `"dark"`, or a custom object such as `{base: "dark", background: "#14213d", accent: "#fca311"}`. A forced theme paints its background and colors every part of the chart other than the data, including in exports and server renders. Every `"auto"` chart redraws when its page switches between light and dark. New `ThemeSetting`, `ThemeConfig`, and `ThemeTokens` types. (#1039) [Guide ↗](https://d3plus.org/guides/theming/#themes) · [Example ↗](https://d3plus.org/core/charts/viz/#themes)
- **Dark color scales.** On a dark chart, color scales run from a dim tint just above the background up to a bright end, and diverging scales meet at a dark gray. A theme's `colorScale` tokens (`min`, `mid`, `max`, `missing`) restyle them. `@d3plus/color` gains `colorRampDark`. (#1055) [Guide ↗](https://d3plus.org/guides/theming/#color-scales-on-a-dark-theme) · [Example ↗](https://d3plus.org/core/charts/matrix/#dark-theme-color-scales)
- **Keyboard navigation.** Every chart is one Tab stop. The arrow keys move to the nearest mark in that direction, Home and End jump to the first and last, Enter and Space click, and Escape clears the focus. The focused mark gets a focus ring, its tooltip, and its hover highlight, and a live region announces it to screen readers. `keyboardNavConfig` styles the ring, and `keyboardNav(false)` turns it off. (#1038) [Guide ↗](https://d3plus.org/guides/accessibility/#keyboard-navigation) · [Example ↗](https://d3plus.org/core/charts/viz/#keyboard-navigation)
- **Reduced motion.** `reducedMotion` takes `"auto"` (the default, following the viewer's `prefers-reduced-motion` setting), `true`, or `false`. With motion reduced, every transition draws instantly in SVG and Canvas. (#1037) [Guide ↗](https://d3plus.org/guides/accessibility/#reduced-motion) · [Example ↗](https://d3plus.org/core/charts/viz/#reduced-motion)

#### Networks, flows, and maps

- **Link tooltips, hover, and focus** on Network, Rings, Sankey, and ArcDiagram. A link's tooltip is titled "Source → Target". Hovering a link highlights it and its two ends. Clicking a link, or pressing Enter on it, focuses it, and Network and ArcDiagram also zoom to it. Node tooltips count their connections and list the strongest (`nodeTooltipLinks`). (#1072; closes #164, #749, #87) [Guide ↗](https://d3plus.org/guides/interactivity/#links-in-node-link-charts) · [Example ↗](https://d3plus.org/core/charts/network/#link-tooltips)
- **`linkColor`** colors links by their `"source"` or `"target"` node, or by a value on the chart's color scale. Arrowheads follow it. (#1073; closes #71) [Example ↗](https://d3plus.org/core/charts/network/#link-color)
- **`linkLabel`** writes a value at each link's middle, over a background pad, following curved links. A label that would cover a node, a node label, or another link label is hidden. `linkLabelConfig.minRadius` sets how tight a bend a label follows. (#1073, #1099, #1104; closes #423) [Example ↗](https://d3plus.org/core/charts/network/#link-labels)
- **Self-loops.** A link from a node to itself draws as a loop on Network, Rings, and ArcDiagram, with the same tooltip, hover, focus, label, and arrowhead as any other link. Several loops on one node fan out, and heavy loops stay open. (#1076, #1083; closes #566) [Example ↗](https://d3plus.org/core/charts/network/#self-loops)
- **Sankey flows that loop back** draw as circular bands that run along a lane above or below the nodes. `circularLinks: false` leaves the loop-closing links out instead, with a warning naming them. (#1082, #1084) [Example ↗](https://d3plus.org/core/charts/sankey/#flows-that-loop-back)
- **Sankey nodes without links** are drawn, sized from their own `value`. (#1076; closes #750) [Example ↗](https://d3plus.org/core/charts/sankey/#nodes-without-links)
- **Sankey node labels.** Each Sankey node is labeled beside it: to its right, over its outgoing flows, or to its left in the last column. A label with no room between its neighbors is hidden. `shapeConfig: {Rect: {label: false}}` turns them off. (#1035) [Example ↗](https://d3plus.org/core/charts/sankey/#node-labels)
- **Network clusters.** A Network or ArcDiagram with no color of its own colors its nodes by community (Louvain modularity, weighted by `linkSize`). Each cluster is named after its most-connected node, in the legend and inside its area on a Network. `clusterConfig` caps the count (`max`, default 12), renames them (`label`), and styles the names (`labelConfig`). `cluster: false` turns clusters off. `@d3plus/math` gains `louvain`. (#1095; closes #276) [Guide ↗](https://d3plus.org/guides/color/#network-clusters) · [Example ↗](https://d3plus.org/core/charts/network/#clusters)
- **Edge bundling.** `linkBundle: true` routes Network links, and Geomap flow links on flat maps, that run the same way into shared paths (force-directed edge bundling). `linkBundleConfig` sets `strength`, `cycles`, `iterations`, `compatibility`, and `smoothing`. (#1096; closes #97) [Network ↗](https://d3plus.org/core/charts/network/#edge-bundling) · [Geomap ↗](https://d3plus.org/core/charts/geomap/#edge-bundling)
- **Geomap flow links.** `links` draws lines between places, given as data row ids, topojson shape ids, or `[lon, lat]` pairs. They follow the projection as great circles, bowed by `linkCurve`, and take `linkSize`, `linkColor`, `linkLabel`, `arrows`, and link tooltips. (#1077; closes #752) [Example ↗](https://d3plus.org/core/charts/geomap/#flow-map)
- **Rotating globes.** Dragging a globe rotates it. Shift and the arrow keys turn it 10° per press. The reset button returns it to its `projectionRotate`. (#1077, #1081) [Example ↗](https://d3plus.org/core/charts/geomap/#globe)
- **`linkSizeMax`** on Network and Rings caps link widths, as on Geomap. (#1085) [Example ↗](https://d3plus.org/core/charts/network/#data-driven-link-size)

#### Labels

- **Labels beside small circles.** A circle label that doesn't fit inside its circle goes beside it when there's room, placed with a Voronoi diagram so labels never overlap. `labelPosition` (now on every chart) takes `"auto"`, `"inside"`, or `"outside"` for circles, and `pointLabelConfig` styles them. (#1048; closes #138) [Network ↗](https://d3plus.org/core/charts/network/#label-placement) · [Scatter ↗](https://d3plus.org/core/charts/scatter/#point-labels)
- **Line labels at either end.** `lineLabels` takes `"start"`, `"end"`, or `"both"`. `lineLabelConfig: {value: true}` adds each end's value. Labels are spaced apart so they never overlap. (#1051) [Example ↗](https://d3plus.org/core/charts/line-plot/#line-labels-both)
- **Line names along their lines.** `lineLabels: "along"` runs each series' name along its line, in its straightest clear stretch. It is LinePlot's default, and the legend hides when every line is named. (#1098) [Example ↗](https://d3plus.org/core/charts/line-plot/#line-labels-along-the-lines)
- **Trend line labels.** `trendLineConfig.label` runs each fit's equation and R² along its trend line, or the series name with `true`. (#1098) [Example ↗](https://d3plus.org/core/charts/plot/#trend-line-labels)
- **Stacked area band names.** StackedArea, Streamgraph, and stacked AreaPlots write each series' name along its band, where it is thick and flat enough. `labelPosition` gains `"along"`. The legend hides when every band is named. (#1100) [Example ↗](https://d3plus.org/core/charts/stacked-area/#labels-along-the-bands)
- **Hexbin contour labels.** Each contour level's value runs along its line, like elevations on a topographic map. `contourConfig` sets `labels`, `labelConfig`, `labelSpacing`, and `labelStep`, and `levelFormat` formats them. (#1101, #1104) [Example ↗](https://d3plus.org/core/charts/hexbin/#contour-labels)
- **Curved ring labels.** Pie, Donut, Sunburst, Chord, Radar, and RadialBar labels can run along their arcs. `labelPosition: "along"` always curves them, and `"auto"` curves each one only when that shows its name better than a straight label would. (#1102) [Donut ↗](https://d3plus.org/core/charts/donut/#curved-labels) · [Guide ↗](https://d3plus.org/guides/legends/#labeling-ring-segments)
- **Pie and Donut labels outside the ring.** A slice whose name doesn't fit inside is labeled outside the ring, as "Name 4.2%", with a leader line to the slice. `labelPosition: "outside"` labels every slice that way. (#1103) [Pie ↗](https://d3plus.org/core/charts/pie/#labels-outside-the-ring) · [Donut ↗](https://d3plus.org/core/charts/donut/#labels-outside-the-ring)

#### Plot charts

- **`connectGaps`** breaks lines at missing values (`false`), bridges them with a dashed line (`"dashed"`, or an object to style it), or runs straight through them (`true`, the default). (#1042; closes #282) [Guide ↗](https://d3plus.org/guides/data/#missing-values) · [Example ↗](https://d3plus.org/core/charts/line-plot/#connect-gaps)
- **Time axis range breaks.** `rangeBreaks` in an axis config hides stretches of time, such as `"weekends"`, weekdays, hours of the day, single dates, or explicit ranges, so the data closes up around them. Timelines follow the same breaks. (#1044) [Guide ↗](https://d3plus.org/guides/data/#time-axes) · [Example ↗](https://d3plus.org/core/charts/line-plot/#range-breaks)
- **Callouts and reference lines.** A `{shape: "Callout"}` annotation draws a text box beside a data point, with a connector to it. `referenceLines` and `referenceBands` mark values and spans across the plot, widening its axes to show them. New `CalloutAnnotation`, `ReferenceLineConfig`, and `ReferenceBandConfig` types. (#1045, #1071) [Example ↗](https://d3plus.org/core/charts/plot/#callouts-and-reference-lines) · [Bands ↗](https://d3plus.org/core/charts/line-plot/#reference-lines-and-bands)
- **Nearest-point hover.** Hovering or clicking near a point acts on the closest one within `hoverDistance` pixels (default 20), on Plot points, Beeswarm, Network nodes, and Geomap points. (#1046) [Guide ↗](https://d3plus.org/guides/interactivity/#hovering-near-a-point) · [Example ↗](https://d3plus.org/core/charts/plot/#nearest-point-hover)
- **Cumulative histograms.** `cumulative: true` draws running totals, and `"reverse"` counts down from the top. With `binNormalize("relative")` it draws an empirical CDF. (#1040, #1047) [Example ↗](https://d3plus.org/core/charts/histogram/#cumulative)
- **Partial rings.** `startAngle` and `endAngle` on Pie and Donut draw half donuts and other partial sweeps, sized to fill the space. (#1041) [Example ↗](https://d3plus.org/core/charts/donut/#half-donut)
- **Width shares above Marimekko bars.** `barWidthShare("opposite")` draws each bar's share of the total width on an axis across the bars from the category names: above them, or to their right when the bars run along `y`. Style that axis with `x2Config` (or `y2Config`). It works on BarCharts with `barWidth` too. (#1036) [Example ↗](https://d3plus.org/core/charts/marimekko/#basic-example)
- **`barWidthShareFormat`** writes each bar's share label. It is called with the merge of the bar's rows and `{share, size, total, text}`, so a label can show the bar's value, such as `` (d, {text}) => `$${d.Revenue}B · ${text}` ``. (#1036) [Example ↗](https://d3plus.org/core/charts/marimekko/#share-labels)

#### Text

- **Justified text.** `textAnchor: "justify"` spreads each line across the box, apart from the last. (#1097; closes #737) [Example ↗](https://d3plus.org/core/components/text-box/#justified-text)
- **Percentage anchors.** `textAnchor: "25%"` places each line that share of the way across the box. (#1097; closes #740) [Example ↗](https://d3plus.org/core/components/text-box/#percentages)
- **`truncateWord`** on TextBox and `textWrap` cuts the word that didn't fit down to the longest start that fits with the ellipsis, instead of dropping it. (#1097; closes #745) [Example ↗](https://d3plus.org/core/components/text-box/#cutting-words)
- **`textPath`** sets a TextBox's text along any SVG path, in SVG and Canvas. (#1098; closes #739) [Example ↗](https://d3plus.org/core/components/text-box/#text-on-a-path)
- **`hitbox`** makes a TextBox's whole box clickable, including the gaps between words and lines. (#1098; closes #738) [Example ↗](https://d3plus.org/core/components/text-box/#hitbox)

#### Legends, timelines, and data

- **Back undoes legend clicks.** Hiding or soloing series from the legend adds a step to the chart's Back history, the same one drill-downs use, and the Back button appears after a legend click on any chart. `legendHistory: false` keeps legend clicks out of it. (#1107; closes #778) [Example ↗](https://d3plus.org/core/charts/viz/#back-history)
- **Timeline mode classes and cursor.** The timeline's group carries a class naming whether it draws ticks or buttons, and `timelineConfig.brushCursor` sets the cursor over its brush. (#1106; closes #747, #748) [Example ↗](https://d3plus.org/core/components/timeline/#cursor-and-mode-classes)
- **`*Format` config keys.** `dataFormat`, `linksFormat`, `nodesFormat`, and `topojsonFormat` are ordinary config keys. They apply when the chart renders, in whatever order they and their loaders were set. The framework wrappers pass them straight through `config()`. (#1078; closes #758, #759) [Guide ↗](https://d3plus.org/guides/data/#formatting-loaded-data)
- **Shared requests.** Loads of the same URL with the same fetch options share one request, so `nodes()` and `links()` naming one file fetch it once. (#1110)
- Translations for the keyboard, link, cumulative histogram, Gantt, and cluster labels in every locale. (#1038, #1040, #1052, #1072, #1081, #1095)

### Changed

- **Faster large charts.** Labels along lines, bands, contours, and links, `config()`, inset legends, data rollups, Network sizing, and Geomap redraws were profiled and sped up, and nothing draws differently. A 400-point, 20-line LinePlot draws in 0.5s instead of 4.4s. A 100,000-point Hexbin redraws in 1.0s instead of 4.4s. Canvas redraws take about half as long, and a 500,000-row CSV is ready 3× sooner. (#1108, #1109, #1110)
- **Legends list series in the order the chart draws them.** Stacked charts list them from the baseline outward, largest first by default, and Pack lists its largest groups first, as Treemap does. The "Other" group from `threshold` always comes last. A `legendSort` you set still wins. (#1105) [Guide ↗](https://d3plus.org/guides/legends/#legend-order)
- **Pie and Donut labels are centered in their slices**, on the line through the slice's middle, between 10px and 32px. A name that only fits below 10px is labeled along the ring or outside it. (#1111) [Example ↗](https://d3plus.org/core/charts/pie/#slice-labels)
- **Sankey bands are filled ribbons** instead of thick stroked lines, so wide bands no longer bulge past their nodes. `linkColor` sets their `fill`. (#1084)
- **Arrowheads.** A link's line ends inside its arrowhead, and on curved links the head points along the curve. Default heads are capped at 3× the line width and 12px. (#1076, #1077)
- **Network and Rings links** are at most half as wide as the smallest node's radius, unless `linkSizeMax` says otherwise. (#1085)
- **Parallel Rings links fan out** as slightly bowed curves, each with its own tooltip and focus. (#1087)
- **The ellipsis is measured**, so truncated labels fit their box, and some show one word fewer. Titles, subtitles, and totals share TextBox's line layout, so they follow `dir`. (#1097)
- **Time labels follow the locale's clock**: "3:30 PM" in en-US, "15:30" in es-ES. (#1071)
- **Reference line and band labels** move to stay clear of data labels, and hide when they can't. (#1071)
- **Network nodes, scatter points, and Geomap points** get labels beside them, and Geomap points are labeled by default. (#1048)
- **Chord group names** are 11px instead of 10px. (#1104)
- **Tooltips and hover clear while a drag or zoom gesture moves the chart.** (#1080)
- **`render(callback)` runs its callback again** after redraws the chart starts itself: legend clicks, resizes, drill-downs, timeline brushes, polled data, and font loads. A later `render()` reruns it too. (#1094; closes #1088)
- **`timelineDefault` and `timelineConfig.selection` start the chart's data on that period**, not just the brush. (#1106; closes #773) [Example ↗](https://d3plus.org/core/components/timeline/#starting-on-a-chosen-period)
- **Drilling down clears hidden and soloed series**, and Back restores them. (#1107)
- **A formatter runs on inline data too.** Before, `data(rows, fn)` ignored `fn` unless `rows` was a URL. (#1078)
- **Labels name their fallback fonts**, so an SVG from `@d3plus/ssr` or an export draws in the right family on a machine without the measured font. (#1057)
- **Warnings name a class as written**, even in a minified bundle: `Legend.config() received unknown property "titel".` (#1064)
- **SVG charts receive pointer events over empty space**, not just over shapes. (#1046)
- `@d3plus/core` depends on `d3-delaunay`, `d3-hexbin`, and `d3-contour`. (#1046, #1050)

### Fixed

- **The data cache works.** `cache` never took effect, and request objects and URL lists were read and written under different keys. Each chart now keeps its 10 most recent responses, and changing a `*Format` reformats a cached response without a new request. (#1079, #1110) [Guide ↗](https://d3plus.org/guides/data/#caching)
- A chart with a `height` but no `width` that was partly scrolled out of view as it rendered drew every mark at `NaN`. (#1061)
- A Canvas chart went blank when its theme changed after its first render. (#1093)
- A Sankey with links that loop back through several nodes threw "circular link", and one with a link to a missing node, or no links at all, crashed. (#1076, #1082)
- Two Sankey or Rings links between the same nodes shared a key, so on a redraw one could vanish or swap with the other. A link between two first-ring Rings nodes was drawn twice. (#1086)
- A Rings node reached by several links was placed once per link, pushing the others out of place. (#1087)
- Points on the far side of a globe were drawn on the near side, and `projectionRotate()` always returned `undefined`. Coordinates given as numeric strings now work. (#1077)
- A tooltip froze in place while a map was dragged. (#1080)
- On Canvas, right-to-left text could draw outside its box, styled runs on centered lines started in the wrong place, the undrawn parts of a dashed line could be hovered, and the area under an unfilled path counted as part of it. Clicking empty space on Canvas now clears a focused Network node, as on SVG. (#1042, #1054, #1071, #1097)
- A first word too long for its TextBox drew nothing. (#1097)
- Labels inside large bubbles were drawn under the bubbles. (#1048)
- ColorScale bucket labels for computed values could show float noise such as "-9.5 - -10f". (#1050)
- A three-month Priestley labeled every weekly tick "Q1 2024". (#1052)
- A tick on a range-break axis could crowd the tick moved out of a hidden gap. (#1074)
- A standalone Timeline with `buttonBehavior: "buttons"` and no `ticks` threw `RangeError`. The timeline brush eased for 250ms even with `duration(0)`. (#1037, #1106)
- Chord spoke labels of 13px or more drew nothing. (#1104)
- Setting `sum` after a Treemap, Pack, Pie, Icicle, or Sunburst was created didn't update its legend order. (#1105)
- The legend title was always black, and the table view's text could be unreadable on a dark page. (#1039)
- A fading label whose text path changed jumped when its transition started. (#1102)
- The minimap's viewport box had no `role`, which accessibility checkers flag. (#1049)
- `textWidth` threw on a font family that needs quoting, and `fontExists` could report `serif` missing. (#1070)

### Documentation

- **d3plus.org is a new docs site**, replacing Storybook. Every chart, component, shape, and function has a page whose examples are editable, with controls, an SVG/Canvas switch, and code for JavaScript, React, Vue, Svelte, Web Components, and Angular. Search, light and dark themes, and phone layouts are built in, and pages load in about 2 seconds instead of 30 or more. Links to the Storybook site land on the page and example they moved to. (#1056, #1059, #1062, #1063, #1065, #1066, #1067)
- The 15 guides move to the site, with new sections on themes, dark color scales, keyboard navigation, reduced motion, missing values, time axes, formatting loaded data, caching, hovering near a point, node-link interactions, legend order, and labeling lines and rings. (#1065, and the PRs above)
- The API reference lists every config option again: the site build skipped the ones the chart schema declares, so BarChart showed 57 of its 210. (#1092)

### Developer & tooling

- **Storybook is removed**, and `pnpm run docs` no longer writes stories or args. The site generates a page for every documented export when it builds, so a new export needs nothing committed. (#1068)
- `pnpm test:site` builds the site and loads every page in Chromium. It fails on console errors, an example that draws nothing, a broken link or anchor, or a page wider than a phone. CI runs it, and the site deploys from `deploy-site.yml` when a release is published. (#1056, #1065, #1066, #1067, #1092)
- `@d3plus/core/internal` exports `pointVoronoi`, and `ChartDefinition` gains `tableData`. `@d3plus/render` gains `transitionOrder`, and text nodes gain `halo` and `path`. (#1046, #1054, #1071, #1093, #1098)
- `@d3plus/data`'s `cacheKey(request)` builds the cache key from a request. (#1079, #1110)
- The font measurement tests run on `@napi-rs/canvas` 1.0.12+, which falls back between fonts as Chrome does. (#1070)
- Dependabot holds `@babel/core` at 7 for the site's Preact build. (#1089)
- Flaky keyboard-navigation and render-callback tests now wait on fake timers or poll. (#1060, #1105)

### Breaking changes

Most charts upgrade without code changes, but many new defaults change what existing charts look like, and visual-regression snapshots will change.

- **Link accessors receive node data.** `linkSize`, Sankey's `value`, link `shapeConfig` functions, `arrows`, `arrowSize`, and tooltip accessors receive each link with `source` and `target` set to the node data at its ends, plus the link's own fields. They used to receive the ids from `links`, or internal layout records. (#1072)
  ```js
  // Before: linkSize: d => lookup[d.source].weight
  linkSize: d => d.source.weight,
  ```
- **Sankey's `arrows` and `arrowSize` are removed.** Calling `.arrows()` on a Sankey throws. Sankey bands are filled, so `linkColor` sets their `fill`, and a `shapeConfig.Path.stroke` draws an outline. (#1084)
- **Charts are in the page's Tab order.** `keyboardNav(false)` takes a chart out of it. (#1038)
- **Networks and ArcDiagrams without a color are colored by cluster** and show a cluster legend. `cluster: false` keeps per-node colors. (#1095)
- **LinePlots name their lines along them and hide the legend**, and stacked areas name their bands. `lineLabels: false` (or `labelPosition: "inside"` on a stacked area) and an explicit `legend` bring the old look back. (#1098, #1100)
- **Trend lines show their equation and R².** `trendLineConfig: {label: false}` hides them. (#1098)
- **Hexbin contour lines show their values.** `contourConfig: {labels: false}` hides them. (#1101)
- **Ring labels curve, and small Pie slices are labeled outside the ring.** Straight slice labels are centered and run from 10px to 32px. `labelPosition: "inside"` keeps every label straight and inside. (#1102, #1103, #1111)
- **Circle labels go beside small circles**, and Geomap points are labeled. `labelPosition: "inside"` keeps the old Network labels, and `shapeConfig: {Circle: {label: false}}` unlabels Geomap points. (#1048)
- **Link labels curve along curved links.** `linkLabelConfig: {rotate: "horizontal"}` keeps them level. (#1099, #1104)
- **Legends list series in drawing order**, not alphabetically, on stacked charts and Pack. (#1105)
- **Legend clicks add Back steps**, so the Back button appears after one. `legendHistory: false` keeps them out. (#1107)
- **`render(callback)` runs again after later redraws.** Guard a callback that should run once. (#1094)
- **`timelineDefault` and `timelineConfig.selection` filter the chart's data**, not just the brush. (#1106)
- **The data cache is on.** Calling `data(sameUrl)` again uses the cached response. Set `cache: false`, or use `dataPollingInterval`, to fetch again. `cacheKey` takes a request instead of `(key, path)`. (#1079, #1110)
- **Formatters run on inline data**, not only on loaded URLs. (#1078)
- **Arrowheads are smaller on thick links**, and heavy Network and Rings links are thinner. `arrowSize` and `linkSizeMax` set them. (#1076, #1085)
- **Truncated labels measure their ellipsis**, so some show one word fewer. (#1097)
- **Chord group names are 11px.** (#1104)
- **`config()` no longer includes `toSVGString`, `toCanvas`, or a SizeLegend's `layout`.** (#1108)
- **A chart's `mouseleave` handler fires when a drag starts**, and its enter handler fires again after the gesture. (#1080)
- **Marimekko draws its width shares above the bars**, leaving the category names alone beneath them, and the plot area moves down to make room. `barWidthShare: true` puts each share back beneath its name. (#1036)

## 4.10.0

This release works through the issue backlog: it closes 23 issues, including every remaining high-priority request. Every chart gets a download button, Plot charts draw axis guides on hover, nested Treemaps label their groups, BoxWhisker takes precomputed statistics, and stacked charts fold small series into an Other band. Axes gain `reverse`, angled labels, and power-scale exponents. Charts can poll a data URL, take a `className`, and warn when a config key names a field the data doesn't have. Several new defaults change what existing charts look like; see the breaking changes.

### Added

- **Download button.** Every chart has a download button in its top-left controls that saves it as a PNG, SVG, or JPG, with its title, legend, and color scale but without its controls or tooltips. It is keyboard-accessible and translated, and Canvas charts save sharp images and real vector SVGs. `saveControl: false` hides it. `saveControlConfig` sets the `filename`, `formats`, `background`, `callback`, and any `saveElement` option, and `saveControlClassName`, `saveControlStyle`, and the `saveControlMenu*` keys style it. (#1015; closes #297) [Guide ↗](https://d3plus.org/?path=/docs/guides-exporting--d3plus#the-download-button) · [Example ↗](https://d3plus.org/?path=/docs/core-charts-viz--d3plus#save-control)
- **Axis guides on hover.** Hovering a Plot mark draws a dashed guide from it to each axis and a badge on the axis with its value, in the mark's color. `axisHover` takes `true` (default), `false`, `"x"`, or `"y"`, and `axisHoverConfig` styles the `guideConfig` and `badgeConfig`. BumpChart badges only its x axis; BoxWhisker, Violin, and Ridgeline draw none. (#1012; closes #782) [Guide ↗](https://d3plus.org/?path=/docs/guides-interactivity--d3plus#axis-guides) · [Example ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#axis-hover-guides)
- **Treemap group headers.** A nested Treemap draws a header strip with each parent group's name above its tiles, nested at three or more levels. A strip hovers, highlights, and zooms like the group it names. Set them with `groupLabels` and `groupLabelConfig`. (#1014; closes #363) [Example ↗](https://d3plus.org/?path=/docs/core-charts-treemap--d3plus#group-headers)
- **Precomputed BoxWhisker statistics.** `boxMin`, `boxQ1`, `boxMedian`, `boxQ3`, `boxMax`, and an optional `boxOutliers` draw each box from its own row instead of computing it from raw values. Box tooltips now list the statistics, for raw-data boxes too. (#1016; closes #453) [Example ↗](https://d3plus.org/?path=/docs/core-charts-boxwhisker--d3plus#precomputed-statistics)
- **Other band on stacked charts.** `threshold` folds series whose total falls under the given share into one "Other" band on StackedArea and on any stacked AreaPlot, BarChart, or LinePlot. The band stacks last and has one legend entry. (#1019; closes #784) [Example ↗](https://d3plus.org/?path=/docs/core-charts-stackedarea--d3plus#grouping-small-series)
- **Threshold buckets list their members.** On every threshold chart (the stacked charts, Treemap, Waffle, Sunburst, and Icicle), the bucket's tooltip, the shared tooltip, and the legend tooltip list its members and their values, largest first. (#1019)
- **Hiding BoxWhisker outliers.** `shapeConfig: {Box: {outlier: false}}` draws no outlier points, as a constant or per point, and the value axis tightens to the whiskers. (#1020; closes #321) [Example ↗](https://d3plus.org/?path=/docs/core-charts-boxwhisker--d3plus#hiding-outliers)
- **`brushMax`** in `timelineConfig` caps how many periods a timeline selection spans, in ticks and buttons mode. (#1021; closes #84) [Example ↗](https://d3plus.org/?path=/docs/core-components-timeline--d3plus#limiting-the-selection)
- **Bar hit areas.** Side-by-side bars answer hover and clicks anywhere in their slot, so a short bar is as easy to hit as a tall one. `shapeConfig: {Bar: {hitArea: false}}` turns this off. (#1022; closes #435) [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#hover-areas)
- **`reverse`** flips any axis's direction, in `xConfig`, `yConfig`, `x2Config`, `y2Config`, a standalone `Axis`, and `timelineConfig`. Bars, labels, the crosshair, and hover badges follow it. (#1026; closes #611) [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#reversed-axis)
- **`exponent`** sets a `"pow"` axis's exponent. Its ticks are spaced evenly along the axis and rounded to round numbers. (#1024; closes #768) [Example ↗](https://d3plus.org/?path=/docs/core-components-axis--d3plus#pow-scale)
- **`labelRotation` takes an angle** in degrees, normalized so text reads left to right. Slanted labels hang from their tick and wrap onto up to three lines. (#1025; closes #438) [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#angled-axis-labels)
- **Live data.** `dataPollingInterval` re-fetches a URL or request-object `data` on a timer and redraws when it changes, keeping hover, zoom, legend, timeline, and drill-down state. It pauses while the tab is hidden or a `detectVisible` chart is off-screen, and a failed fetch keeps the last good data. (#1028; closes #47) [Guide ↗](https://d3plus.org/?path=/docs/guides-data--d3plus#live-data) · [Example ↗](https://d3plus.org/?path=/docs/core-charts-viz--d3plus#data-polling)
- **Missing-field warnings.** When a config key names a field no row has, the chart logs one warning naming the key, the field, and the fields the data does have: `LinePlot y: no rows have 'vlaue'; fields are: year, value, region`. `configWarnings(false)` silences it. (#1029; closes #775) [Example ↗](https://d3plus.org/?path=/docs/core-utils-configwarnings--d3plus#missing-field-warning)
- **`className`** on every chart and component adds classes to its root element (the `<svg>`, or the `<canvas>` in Canvas mode) beside d3plus's own. Saved images and SSR output keep them. (#1030; closes #755) [Example ↗](https://d3plus.org/?path=/docs/core-charts-viz--d3plus#class-name)
- **ColorScale hover mark.** Hovering a shape marks its value on the color scale: a tick and a value badge on a continuous bar, an outlined bucket with `bucketAxis`, and a lit swatch on discrete scales, including on charts with shape hover off (Geomap, Calendar). `colorScaleConfig.hoverMark` and `hoverMarkConfig` control it, and ColorScale's `hover()` sets it from code. (#1031; closes #770) [Example ↗](https://d3plus.org/?path=/docs/core-components-colorscale--d3plus#hover-mark) · [Treemap ↗](https://d3plus.org/?path=/docs/core-charts-treemap--d3plus#color-scale-hover-mark)
- **`colorScaleConfig.scale` accepts a function** of the values and their `[min, max]` that returns a scale name, so a chart can pick jenks or linear per dataset. It runs on every render. New `ColorScaleType` and `ColorScaleTypeSetting` types. (#1032; closes #772) [Example ↗](https://d3plus.org/?path=/docs/core-components-colorscale--d3plus#scale-function)
- Translations for the download menu and the "Upper Whisker" and "Lower Whisker" tooltip rows in every locale. (#1015, #1016)

### Changed

- **Side legends and color scales fit between the top and bottom chrome.** The title, timeline, and any top or bottom legend or color scale lay out first, and top and bottom ones now span the full width. Left and right ones then fit in the band between them, below the top-left controls and the zoom buttons. (#1033) [Example ↗](https://d3plus.org/?path=/docs/core-charts-geomap--d3plus#side-color-scale)
- **BoxWhisker boxes take the chart's colors**: the default colors, `color()`, or `shapeConfig.fill`, matching the legend. Outlines are a darker shade of the fill, the median line contrasts with it, and outliers take their box's color. (#1011; closes #380) [Example ↗](https://d3plus.org/?path=/docs/core-charts-boxwhisker--d3plus#coloring-boxes)
- **Crowded category labels slant at 30°** (-30° on a bottom axis, +30° on a top one) and wrap between words, instead of standing upright. A very crowded axis still stands its labels at -90° when that shows more of them. (#1025)
- **A lone small item isn't a threshold bucket.** A bucket needs two or more members; a single small item keeps its own name, color, and legend entry. Treemap-family legends show the bucket's one entry instead of every item. (#1019)
- **Bucketed ColorScale swatches** take their stroke, opacity, and dash from the chart's `shapeConfig`, as Legend swatches do; Geomap's take the stroke of the map paths. (#1005)
- **ColorScale bucket labels** step by the data's precision: integer data reads `1 - 2`, `3 - 5`, `6 - 9` instead of `1 - 2.99`, `3 - 6`, `6 - 9.9`, and neighboring buckets no longer share a bound. (#1006)
- **`brushMin` applies in buttons mode** and to starting selections. Plot charts with a time axis default `brushMin` to 2, so a click on a button timeline selects two periods. (#1021)
- **`"sqrt"` axes** round their domains like linear ones, space their ticks evenly, and zoom in a Plot. (#1024)
- **An unknown ColorScale `scale` name warns** through the config warnings, then draws a linear scale as before. (#1032)
- **Errors thrown by `on()` handlers are reported** as uncaught errors, in the console and through the window's `error` event, instead of being swallowed. The chart's other handlers still run. (#1013)
- **Rows with a `url` field are drawn as data.** An object counts as a fetch request only when it holds nothing but `url` and `fetch` options (`headers`, `method`, `body`, …), and `isData` in `@d3plus/data` follows the same rule. (#1008)
- **`tooltipConfig.className` adds classes** beside `d3plus-tooltip` instead of replacing it. (#1030)
- `@d3plus/core` depends on `@d3plus/export` for the download button. `d3plus-core.full.js` includes it; the standalone `d3plus-core.js` needs `d3plus-export.js` on the page to save. (#1015)

### Fixed

- A bar chart whose bars carry the category names falls back to axis tick labels when any bar's name wouldn't fit, instead of leaving the categories unlabeled. (#1023; closes #1007) [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#category-labels)
- `"click.Rect"`, `"click.Circle"`, and `"click.Path"` handlers (and their hover counterparts) fire on marks drawn without a shape type: Treemap tiles, Network and Tree nodes, Geomap regions, Sunburst arcs, and so on. (#1010)
- Handlers no longer fire with `d === undefined` over chrome with no data (an inset legend's backdrop, Matrix and Priestley gridlines), and hovering a Network or Rings edge no longer throws. (#1013)
- `hover()` and `active()` no longer clear themselves on every redraw, a resize included, or push `hover(undefined)` to linked charts. (#1028)
- Clicking a Treemap threshold bucket drills into the groups it holds instead of emptying the chart. (#1019)
- Legend tooltips on stacked charts and Waffle fill in their Share row. (#1019)
- `shapeConfig: {Box: {outlier: false}}` no longer crashes the render. (#1020)
- A BoxWhisker with one row per box shows its x-axis category labels again. (#1016)
- `saveElement(..., {type: "jpg"})` in `@d3plus/export` writes JPEG data instead of PNG. (#1015)
- A failed `load()` with a callback logs its error once instead of twice. (#1028)
- `NaN` values no longer reach a ColorScale's scale, and `bucketFormat` no longer reverses the values array it is given. (#1006, #1032)

### Documentation

- The Interactivity guide lists a handler's arguments, `(d, i, x, event)`, and says `this` is the chart. It explains unscoped event names and shape-type namespaces (`"click.Bar"`), and adds an open-a-link example and a Treemap › Click To Open Link story. (#1009; closes #760) [Guide ↗](https://d3plus.org/?path=/docs/guides-interactivity--d3plus#pointer-events) · [Example ↗](https://d3plus.org/?path=/docs/core-charts-treemap--d3plus#click-to-open-link)
- The `topojsonFilter` docs say it keeps the given features (they said it removed them), and a Geomap › Only Areas With Data story draws only the areas that have data. (#1009; closes #753) [Example ↗](https://d3plus.org/?path=/docs/core-charts-geomap--d3plus#only-areas-with-data)
- The Data guide shows the `{url, headers}` request form and live data, and the Exporting guide covers the download button. (#1008, #1015, #1028)
- Every feature above has a Storybook story and a dev page.

### Developer & tooling

- **Generated docs regenerate only on release.** Pull requests no longer commit `API.md`, the Storybook args, or story headers; `pnpm run release` regenerates them. The Storybook site deploys when a release is published (not a prerelease) or by hand, and each package's generated `dev/index.html` is gitignored. (#1034)
- `@d3plus/data` tests cover `load()` and `addToQueue` (99% of lines). (#1017, #1018)
- `@d3plus/core/internal` exports `sideControlsDrop`, and `ChartDefinition` gains `colorScaleShape`, which names the shape a row draws as. `@d3plus/render` renderers gain an optional `elements()`. (#1005, #1030, #1033)
- The download-button test compares saved files by name instead of finish order. (#1027)

### Breaking changes

Most charts upgrade without code changes, but several new defaults change what existing charts look like, and visual-regression snapshots will change.

- **Every chart shows a download button**, which makes the top-left control panel about 24px wider. `saveControl: false` hides it. (#1015)
- **Plot charts draw axis guides and badges on hover.** `axisHover: false` turns them off. (#1012)
- **Nested Treemaps draw group header strips**, and their tiles move down to make room. `groupLabels: false` keeps the old look. (#1014)
- **BoxWhisker boxes and outliers are colored**, and `shapeConfig.fill` and `stroke` restyle them. To keep white boxes:
  ```js
  shapeConfig: {
    Box: {
      rectConfig: {fill: "white", stroke: "black"},
      outlierConfig: {Circle: {fill: "black"}},
    },
  }
  ```
  (#1011)
- **Crowded category labels slant at 30° and may wrap.** `labelRotation: true` keeps them at -90°. (#1025)
- **Side-by-side bars draw transparent hit areas**, which tests that count a chart's `Bar` rects will see. (#1022)
- **Top and bottom legends and color scales span the full width**, and left and right ones start below the top chrome and corner controls. (#1033)
- **Threshold buckets need two members**, and Treemap-family legends show the bucket's entry instead of every item. (#1019)
- **Button timelines on time-axis Plots select two periods per click.** Set `timelineConfig: {brushMin: 1}` for one. (#1021)
- **`"sqrt"` axes** tick, round, and zoom differently. (#1024)
- **`tooltipConfig.className` adds instead of replacing**, and defaults to `undefined` instead of `"d3plus-tooltip"`. (#1030)
- **Objects with a `url` and other fields are drawn, not fetched.** A request holds only `url` and `fetch` options. (#1008)
- **Errors in `on()` handlers surface** in the console and in error trackers instead of failing silently. (#1013)
- **ColorScale bucket labels and swatch outlines change.** (#1005, #1006)
- **The standalone `d3plus-core.js`** needs `d3plus-export.js` on the page for the download button to save. (#1015)

## 4.9.0

4.9 is a maintenance release that makes d3plus lighter to install and cleans up its API. `@d3plus/core` installs at a third of its former size, its minified bundle is a third smaller, several dependencies are gone, and the `es/` builds are modern ES2022. A few methods that did nothing are removed, and Geomap accepts only its built-in projection names. Behind the scenes, tests run on Vitest, the docs site on Vite, Prettier formats the repo, and releases publish to npm from CI. Most charts need no changes; see the breaking changes.

### Added

- **`colorGray`** in `@d3plus/color`: the gray scale d3plus uses for neutral ink, keyed 50–900. (#988)
- `finite`, `clamp`, and `pathCommands` in `@d3plus/math`, `colorGrayscale` in `@d3plus/color`, and `softHyphen` in `@d3plus/text`. (#989) [finite ↗](https://d3plus.org/?path=/docs/math-finite--d3plus) · [clamp ↗](https://d3plus.org/?path=/docs/math-clamp--d3plus) · [pathCommands ↗](https://d3plus.org/?path=/docs/math-pathcommands--d3plus) · [colorGrayscale ↗](https://d3plus.org/?path=/docs/color-colorgrayscale--d3plus) · [softHyphen ↗](https://d3plus.org/?path=/docs/text-softhyphen--d3plus)

### Changed

- **Smaller installs.** Published packages no longer include source maps, and each package's README links to its full API reference (`API.md` on GitHub) instead of embedding it. `@d3plus/core` drops from ~8.3 MB to ~2.8 MB gzipped. The CDN entry (`jsdelivr`/`unpkg`) now serves the minified `.full.min.js` bundle; the `browser` field is gone. (#988)
- **Smaller minified bundles.** The `.min.js` bundles keep license comments only: `d3plus-core.full.min.js` goes from 2.19 MB to 1.38 MB (425 KB gzipped). (#988)
- **ES2022 modules.** The `es/` builds are compiled to ES2022 instead of ES5, so they keep classes, `?.` and `??` as written instead of shipping down-leveled helpers. The UMD bundles were already modern. (#987)
- **Fewer dependencies.** `open-color`, `file-saver`, `d3-sankey`, and `undici` are no longer dependencies, and `@d3plus/data`, `@d3plus/render`, and `@d3plus/text` drop dependencies they didn't use. `@d3plus/export` loads `html-to-image` only when saving an HTML element. `@d3plus/types` re-exports types only. (#988)
- **Text no longer breaks after `/` before a letter** (`USA/Canada`, `and/or`), matching Chrome and Safari. `@d3plus/dom` and `@d3plus/text` measure and segment text with `@chenglou/pretext` 1.0. (#999)
- **Sankey** lays out with a TypeScript port of d3-sankey, so `d3-sankey` and its older copies of `d3-array`, `d3-shape`, and `d3-path` are no longer installed. Layouts are identical; link paths are written with 3 decimal places, like every other d3plus shape. (#988)
- **`findLocale`** resolves from a 122-entry table instead of the full LCID and ISO 639 lists (~8,400 lines). Chechen (`ce`) now resolves to `ce-RU`. (#988)
- **`strip`** keeps the base letter of any accented letter (`Č` → `C`, `ğ` → `g`); it used to drop letters outside Latin-1. Its output for Latin-1 is unchanged. (#988)
- **`unique`** keeps one `NaN` instead of dropping every `NaN`. (#988)
- **`@d3plus/ssr`** fetches map tiles with Node's `http`/`https` modules instead of `undici`. Private and loopback addresses are still refused at connect time. (#988)
- **No Node `engines` requirement on the browser packages.** Only `@d3plus/ssr`, which runs in Node, declares `node >= 22`. (#990)
- `@d3plus/core` uses `d3-composite-projections` 2 (same projections, now with TypeScript types). (#999)

### Fixed

- The standalone (non-`.full`) UMD bundles read their dependencies from the globals those libraries define (`d3` for the `d3-*` modules, `d3plus` for `@d3plus/*`, `topojson`, `FloatingUIDOM`, …). They looked for names like `d3Color` that nothing defines. (#987)
- A Plot too small for its title, timeline, axes, or facet panels no longer draws bars, hover areas, and forecast regions with negative sizes. (#993)
- Shape background images in a Plot stay above the circles they belong to; clipping them to the plot area had moved them below. (#993)
- `flattenPath` in `@d3plus/render` reads compact arc flags (`a1 1 0 011 1`) as two flags instead of one number. (#989)

### Documentation

- API.md documents every class's generated config accessors in a "Config accessors" table with type, default, and description, including the 26 Viz accessors (`duration`, `width`, `zoomFactor`, …) and the shape and component accessors it didn't list before. Storybook args show their real defaults, including ones set in a constructor's helpers. (#989, #994, #1001)
- The Area, Line, and TextBox examples that set `fill`, `stroke`, or `color` to an accessor function render again. (#993)
- The Geomap, Matrix, RadialMatrix, and shape-background-image examples load their data again: oec.world now blocks scripted requests, so their data is inline and the world map is served with the site. (#993)

### Developer & tooling

- **Tests run on Vitest.** `pnpm test` lints, then runs every package's tests in one Vitest run against the TypeScript source, so nothing is built first. Core's browser tests run in Vitest browser mode (Playwright Chromium), and node tests measure text with `@napi-rs/canvas` instead of node-canvas. `pnpm test:built` checks the built `es/` output, and the release script runs it. Duplicated tests are merged and table-driven, and the visual-regression suite fingerprints the charts added since 4.0. (#991, #992)
- **Pull requests test only what they affect.** CI runs the tests and coverage of the packages a pull request changes plus their dependents, or of every package when it changes shared config, test helpers, scripts, or the lockfile. Pushes to `main` test everything. Node 22, 24, and 26 all gate merges, and `.nvmrc` pins 26. (#1000, #1002)
- **Releases publish from CI.** Publishing a GitHub release runs the "Publish to npm" workflow, which publishes every package through npm trusted publishing (OIDC, no npm token) with provenance, dependencies first, and prereleases under the `next` dist-tag. `pnpm run release` no longer publishes or needs an npm login: it checks that `main` is clean and in sync with origin and that `gh` is logged in, validates the version, always rebuilds, prints one line per step (a failing step prints its output), titles this file's `Unreleased` section with the new version and uses it as the release notes, and restores the working tree when it stops before the commit. (#987, #1003)
- **Prettier formats the repo.** `pnpm format` rewrites and `pnpm format:check` (run in CI) verifies; the docs generator formats what it writes. `.git-blame-ignore-revs` lets `git blame` skip the formatting commit (`git config blame.ignoreRevsFile .git-blame-ignore-revs`). The files and functions Prettier's wrapping took past ESLint's `max-lines` limits are split into smaller modules and steps. (#1001)
- **Storybook runs on Vite** (`@storybook/react-vite` instead of `@storybook/nextjs`), which drops Next.js and webpack from the install. Shared dependency ranges live in a pnpm catalog. ESLint 10 runs once over the repo (`pnpm lint`, including `scripts/`), on TypeScript 6 and Vite 8. Dependabot opens grouped monthly updates; TypeScript 7 waits until typescript-eslint and TypeDoc support it. (#990, #998)
- **The dev server runs on Vite.** `pnpm --filter @d3plus/<pkg> run dev` serves a package's `dev/` pages through Vite instead of a hand-written HTTP server, and reloads through Vite's client instead of an injected Server-Sent Events snippet. URLs, port (`DEV_PORT`), the generated index, and per-page reloads are unchanged; `chokidar` is no longer a dependency. (#1004)
- **Quieter scripts.** Builds print one line per package under `pnpm -r` or CI (`VERBOSE=1` prints every file), and the docs generator prints TypeDoc warnings only and fails when a package fails. (#987)
- The `.full` UMD bundles compile sibling packages from source, and a package with no dependencies (`@d3plus/locales`) writes its `.full` bundles as copies of the standalone ones instead of building them twice. (#990, #1002)
- Viz's config accessors are generated from `charts/viz/vizFields.ts` instead of hand-written: the 42 that store their value as given (`zoomControlStyle`, `detectResize`, `attribution`, …) and the 36 const-wrapped and deep-merged ones (`title`, `legend`, `tooltip`, `tooltipConfig`, `legendConfig`, …). `VizBaseConfig` folds into `VizBase`, which keeps only the setters with real logic. The generated accessors are typed from `D3plusConfig` (they were `any`), with their descriptions on it. `D3plusConfig` gains the keys it was missing: 22 of the plain accessors' keys, plus `color`, `shape`, `messageStyle`, `subtitleConfig`, `timelineConfig`, and `totalConfig`, and it types Axis and TextBox `shape`. (#989, #994)
- `@d3plus/render` exports `arcPath` and `FULL_TURN`, and draws motion-trail hulls with `d3-polygon`. `@d3plus/core/internal` adds `rowLegend`, `shareRow`, and the `VizDrawResult` type; `vizDraw` returns the margin it claimed and its panels. (#989, #1002)
- `@d3plus/core/internal` drops `createFluent` and `FluentInstance` (use `installFluent`), `vizPreDrawPure` and `vizDrawPure` (use `vizPreDraw` and `vizDraw`), `polarLegend` (use `rowLegend`), ParallelCoordinates' `grayscale` (use `colorGrayscale`), and `sunburstShadeAmount` (use `partitionShadeAmount`). Its `VizContext` type is the pipeline stage context. `ChartDefinition` drops its unread `features` field. (#989)

### Breaking changes

Most charts upgrade with no code changes. These affect code that calls the removed methods, Geomap projections set by name, bundlers that target older browsers, and tests that compare exact output.

- **`renderScene()` and `renderMode()` are removed** from every chart. Use `select(target).renderer("svg" | "canvas").render(callback)` instead. (#989)
- **`backConfig()` is removed.** It had no effect; passing it to `config()` now logs an unknown-property warning. Style the Back button with `backControlStyle` and `backControlClassName`. (#989)
- **`domToScene` is removed** from `@d3plus/render`. (#989)
- **Geomap `projection` accepts only built-in names:** the d3-geo projections plus `geoAlbersUsaTerritories`, `geoMiller`, `geoRobinson`, and `geoWinkel3`. Pass any other projection as a function (e.g. `.projection(geoBertin1953())`). An unknown name warns and falls back to Mercator. (#988)
- **The `es/` builds are ES2022.** A bundler that targets older browsers must transpile `@d3plus/*`. (#987)
- **Package contents change:** source maps are no longer published, the `browser` field is gone (bundlers resolve through `exports`), and the bare CDN URL serves `.full.min.js` instead of `.full.js`. (#988)
- **Output shifts:** text no longer breaks after `/` before a letter, Sankey link paths are rounded to 3 decimal places, `strip` keeps base letters outside Latin-1, `unique` keeps one `NaN`, and `findLocale("ce")` returns `ce-RU`. Visual-regression snapshots with wrapped slashes or Sankey links will change. (#988, #999)

## 4.8.0

4.8 is the biggest release of v4. It adds twenty chart types, bringing the total to 41, and small multiples: `facet` splits any chart into a grid of panels. Plot charts get axis breaks, error bars, forecast annotations, nested confidence bands, fills between series, and zoomable time axes. Axis labels rotate or thin evenly instead of disappearing, and date labels keep their year. Nested config objects now deep-merge, and charts read better on dark pages. Many of these change what existing charts look like; see the breaking changes.

### Added

- **Twenty new chart types**, each available in every framework wrapper:
  - **Hierarchy and part-to-whole:** Sunburst (#904; closes #288), Icicle (#934), Waffle (#930), Funnel (#928), and Marimekko (#939; closes #437). [Sunburst ↗](https://d3plus.org/?path=/docs/core-charts-sunburst--d3plus) · [Icicle ↗](https://d3plus.org/?path=/docs/core-charts-icicle--d3plus) · [Waffle ↗](https://d3plus.org/?path=/docs/core-charts-waffle--d3plus) · [Funnel ↗](https://d3plus.org/?path=/docs/core-charts-funnel--d3plus) · [Marimekko ↗](https://d3plus.org/?path=/docs/core-charts-marimekko--d3plus)
  - **Distributions:** Beeswarm (#903; closes #787), Violin and Ridgeline (#936; closes #203). [Beeswarm ↗](https://d3plus.org/?path=/docs/core-charts-beeswarm--d3plus) · [Violin ↗](https://d3plus.org/?path=/docs/core-charts-violin--d3plus) · [Ridgeline ↗](https://d3plus.org/?path=/docs/core-charts-ridgeline--d3plus)
  - **Comparison:** Lollipop and Dumbbell (#935), Waterfall (#929), Pyramid (#897, #927; closes #216), and ParallelCoordinates with axis brushing (#937). [Lollipop ↗](https://d3plus.org/?path=/docs/core-charts-lollipop--d3plus) · [Dumbbell ↗](https://d3plus.org/?path=/docs/core-charts-dumbbell--d3plus) · [Waterfall ↗](https://d3plus.org/?path=/docs/core-charts-waterfall--d3plus) · [Pyramid ↗](https://d3plus.org/?path=/docs/core-charts-pyramid--d3plus) · [ParallelCoordinates ↗](https://d3plus.org/?path=/docs/core-charts-parallelcoordinates--d3plus)
  - **Single values and KPIs:** Gauge (#884; closes #61) and Bullet (#933). [Gauge ↗](https://d3plus.org/?path=/docs/core-charts-gauge--d3plus) · [Bullet ↗](https://d3plus.org/?path=/docs/core-charts-bullet--d3plus)
  - **Radial:** PolarArea (Nightingale rose) and RadialBar (#940). [PolarArea ↗](https://d3plus.org/?path=/docs/core-charts-polararea--d3plus) · [RadialBar ↗](https://d3plus.org/?path=/docs/core-charts-radialbar--d3plus)
  - **Time:** Calendar heatmap (#931), Candlestick with an OHLC variant (#932), and FanChart (#938; closes #212). [Calendar ↗](https://d3plus.org/?path=/docs/core-charts-calendar--d3plus) · [Candlestick ↗](https://d3plus.org/?path=/docs/core-charts-candlestick--d3plus) · [FanChart ↗](https://d3plus.org/?path=/docs/core-charts-fanchart--d3plus)
- **Small multiples.** `facet` splits any chart into a grid of panels, one per value of a key. The panels share one title, legend, colorScale, timeline, set of colors, and hover/legend state. `facetConfig` sets the grid (`columns`, `rows`, `padding`, `sort`), panel titles, and whether Plot panels share their scales (`scales: "shared"` or `"independent"`). Works with every chart type, on both renderers, and under `@d3plus/ssr`. (#907, #909, #914) [Guide ↗](https://d3plus.org/?path=/docs/guides-small-multiples--d3plus) · [BarChart ↗](https://d3plus.org/?path=/docs/core-charts-viz--d3plus#small-multiples) · [Independent scales ↗](https://d3plus.org/?path=/docs/core-charts-viz--d3plus#small-multiples-independent-scales) · [Treemap ↗](https://d3plus.org/?path=/docs/core-charts-viz--d3plus#small-multiples-treemap)
- **Axis breaks.** `xBreak`/`yBreak` cut one or more ranges out of any linear axis, and the gap is cut through the shapes that cross it. BarChart, Histogram, AreaPlot, and StackedArea draw a baseline break back to 0 when their value domain (or `baseline`) stops short of it. Style breaks with `breakConfig` and `baselineBreakConfig`. (#888, #944, #945, #970; closes #645, #766, #767) [Baseline break ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#baseline-break) · [Outlier bar ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#outlier-bar-break) · [LinePlot ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#axis-break)
- **Error bars.** `confidence` on a BarChart, or any Plot that draws bars, draws a capped error bar on each bar, including stacked and horizontal bars. Style them with `confidenceConfig`. Tooltips list the lower and upper bounds. (#905; closes #781) [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#error-bars) · [Stacked ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#error-bars-stacked)
- **Forecast annotations.** `forecast` marks where a line or bar chart's forecast starts, with a shaded backdrop, a dashed rule, a translated "Forecast" label, and dashed lines from there on. It takes a predicate on the data, `"auto"` (where the confidence bands open up), or a start value. Trend-line projections get it automatically. Style it with `forecastConfig`. (#943) [Example ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#forecast-start)
- **Nested confidence bands.** `confidence` also takes a list of bands, outermost first, drawn from lightest to darkest around each line (`confidenceConfig.bandOpacity`). (#947) [Example ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#nested-confidence-bands)
- **Fill between series.** `fillBetween` shades the area between two lines in the color of whichever is higher, switching where they cross. (#946; closes #283) [Example ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#fill-between) · [Temperature range ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#temperature-range)
- **Variable bar widths.** `barWidth` makes each bar as wide as its own measure, end to end along a cumulative axis. `barWidthShare` adds each bar's share of the total width to its label. (#939) [Example ↗](https://d3plus.org/?path=/docs/core-charts-marimekko--d3plus#variable-width-bar-chart)
- **Swarm layout on any Plot.** `swarm` packs circles along their value axis without overlap, in lanes per category, with `swarmConfig` for padding and overflow. It animates when switched on or off. (#903) [Example ↗](https://d3plus.org/?path=/docs/core-charts-beeswarm--d3plus#scatter-to-swarm)
- **Zoom and pan on time axes**, with the wheel, drag, brush, and zoom buttons. (#955)
- **Radar level labels.** The rings are labeled with round values (`levels`, `levelLabels`, `levelLabelAngle`, `levelFormat`, `levelLabelConfig`), styled like a Plot axis, and the web is sized to fit its metric labels (`outerPadding: "auto"`). (#896; closes #769) [Example ↗](https://d3plus.org/?path=/docs/core-charts-radar--d3plus#level-labels)
- **Legends for color categories.** A chart colored by a categorical key that isn't one of its `groupBy` levels shows a legend of those categories, with hide, solo, and hover working on each. (#902) [Example ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#color-by-category)
- **`legendPosition` and `colorScalePosition` accept `"auto"`**, the new default: inside the chart when there's room, otherwise right or bottom depending on the chart's shape. (#964) [Guide ↗](https://d3plus.org/?path=/docs/guides-legends--d3plus#placement)
- **`shapeConfig.backgroundImage` and `texture` fill every chart's filled marks**, not just the Plot family. (#901, #948) [Treemap ↗](https://d3plus.org/?path=/docs/core-charts-treemap--d3plus#background-images) · [Pie ↗](https://d3plus.org/?path=/docs/core-charts-pie--d3plus#background-images)
- **Stacked bars grow up their stack** on first draw, one segment after another. (#979) [Guide ↗](https://d3plus.org/?path=/docs/guides-animation--d3plus#entering-marks)
- **Kernel density helpers in `@d3plus/math`:** `kernelDensity`, `gaussianKernel`, `epanechnikovKernel`, and `silvermanBandwidth`. (#936) [Example ↗](https://d3plus.org/?path=/docs/math-kerneldensity--d3plus)
- **Date helpers in `@d3plus/format`:** `formatDateFull` labels a date read on its own, such as in a tooltip, and `dateFormatter`/`dateFullFormatter` label a whole array of dates in linear time. (#917, #965) [Example ↗](https://d3plus.org/?path=/docs/format-formatdatefull--d3plus)
- **`findWeekStart`** in `@d3plus/locales` returns a locale's first day of the week. (#931) [Example ↗](https://d3plus.org/?path=/docs/locales-findweekstart--d3plus)
- `D3plusConfig` types `orient`, and `@d3plus/core` exports the `CssColor`, `Orient`, `SideOrient`, and `FacetConfig` types along with option types for the new charts. (#907, #910, #942)
- Translations for the new chart, tooltip, and forecast labels in `ar-SA`, `es-ES`, `pt-BR`, and `zh-CN`.

### Fixed

- **Axis labels.**
  - Category labels that don't fit rotate, then thin evenly, instead of being blanked, cut short, or broken mid-word, and vertical axes no longer hide every other label that had room. (#952, #920)
  - Date labels fit whole, keep the year on the first visible label after each year boundary, and show the hour on hourly end labels. (#957)
  - Date values on category axes and in tooltips are formatted as dates, and drawing thousands of them takes seconds instead of minutes. (#954, #965)
  - Plot tooltips label time values the way the axis does. (#917)
  - Year values print in full ("1990", not "1.99k") on continuous axes and color scales. (#918)
  - The "0" tick label shows again. (#877)
  - A forced domain-end label that crowds its neighboring tick is dropped. (#880)
  - A short Plot's x axis shows its two end labels, flush to the chart edges. (#883)
  - The first and last x labels no longer hang past the chart's edges, and x labels are measured at the plot's final width. (#926, #941, #966, #983)
- **Domains.**
  - `xDomain`/`yDomain` work on discrete and time axes instead of drawing NaN paths or being ignored. (#950, #951)
  - AreaPlot and StackedArea honor a value-domain minimum. (#944)
  - Plot's marks are clipped to the plot area when the domain cuts the data off. (#949)
- **Layout.**
  - Default-position legends and colorScales paint in their own margin instead of overlapping the chart on first render. (#911, #913)
  - Titles and top legends that don't fit beside the corner controls drop below them, in whole words, instead of being truncated or lost, and the chart body leaves a gap below the controls. (#959, #960, #961, #969)
  - Generic page CSS (such as `div {padding: 25px}`) no longer resizes or shifts d3plus's own controls and overlays. (#963)
  - A chart in a container with no height of its own reserves its height on the page. (#958)
  - The chart's SVG takes its final size on the first draw instead of growing from 300×150. (#978)
  - A left legend no longer offsets Plot's background and hover surface from the plot. (#878)
- **Config.**
  - Nested config objects set through chart fields and hand-written setters (`shapeConfig`, `tooltipConfig`, `xConfig`, `axisConfig`, …) deep-merge, and `RESET` works in direct setter calls at any depth. (#890, #892, #893)
  - Internal config and the Back control no longer trigger unknown-property warnings. (#894, #895)
  - Stacked Plot, Pie, and Treemap no longer overwrite a `share` field in the user's data. (#885)
- **Interaction.**
  - Hover no longer throws on Pack legend entries, Matrix cells without a colorScale, or when leaving parts of the chart that have no data. (#873, #874, #875)
  - Two charts on one page no longer share tooltip ids, which could leave the second chart's tooltip hidden. (#912)
  - A legend tooltip hides when the pointer leaves an entry that stands for several groups. (#974)
  - Hovering a stacked bar's label shows the bar's tooltip. (#925)
  - Tooltip and legend titles show a shape swatch on every chart, including when hovering a shape's label. (#872)
  - `click.Box` and other composite-shape events fire for each part of the shape. (#980)
  - A timeline click no longer starts a zoom gesture that never ends, and zoom events that don't move the view no longer cut transitions short. (#906, #908)
- **Rendering.**
  - Canvas draws rounded rect corners, and entering groups show at once instead of fading in. (#916, #977)
  - Custom path textures draw, and Line and Area texture accessors read their merged row. (#898, #953)
  - Line shapes no longer draw `backgroundImage` inside their paths. (#956)
  - SVG transitions start from the beginning after a slow render, and inset legend placement is faster. (#889)
  - The web-font redraw waits until the entrance animation finishes. (#981)
  - Canvas no longer retries failed image and pattern decodes forever. (#915)
  - Box parts have stable scene keys, so they move with their category across redraws. (#975)
  - Pie/Donut share labels no longer change at random between page loads. `largestRect` in `@d3plus/math` is now deterministic. (#891)
- **Dark backgrounds.** Titles, subtitles, and totals contrast with the chart's background, gridlines are quieter, and Plot axes are easier to read. (#879, #882)
- **Components.**
  - A TextBox with a fixed `fontSize` draws at that size instead of clamping it to `fontMin`/`fontMax`, and it draws in boxes narrower than `fontMin`. (#881, #924)
  - A time-scale Axis parses date strings in its data. (#900)
  - A numeric `shapeConfig.Circle.r` no longer crashes Plot. (#921)
- **Histogram** applies `filter`, time periods, and facet panels to its raw rows before binning. (#914, #923)
- `saveElement` in `@d3plus/export` reports render failures to its callback instead of rejecting silently. (#973)
- `@d3plus/ssr` keeps Node's native `btoa`/`atob`, which jsdom's versions broke with a stack overflow. (#922)
- `browserslist` is upgraded to 4.28.9 for CVE-2026-73088. (#851)

### Documentation

- Every new chart has its own page of stories, and there is a new [Small Multiples guide](https://d3plus.org/?path=/docs/guides-small-multiples--d3plus). (#907)
- Storybook args are generated for every `makeChart` chart, and color settings get color-picker controls. (#919, #942)
- "Show code" defines story data above the config and prints function accessors as code. (#886)
- The homepage logo animation is realigned and shows off legends, confidence bands, and annotations. (#887)
- Generated config tables show negative defaults, the Treemap guides use `sum`, and wide tables no longer widen pages on phones. (#876, #967, #871)

### Developer & tooling

- `ChartDefinition` gains a `decorateScene` hook for adding to a chart's scene, and `@d3plus/core/internal` adds `mergeConfigBag`, `resolvesReset`, `isFluentAccessor`, and `outsideBaselineBreak`. (#893, #892, #937, #970, #985)
- `@d3plus/render` adds `resetInjectedBoxes`, `flattenPath`, and the `EnterWindow`/`FadeSwap` transition helpers. (#963, #977, #979)
- Every dev page renders with no console errors or warnings and no remote data, and `pnpm run test:dev-pages` checks them on SVG and Canvas. (#899)
- Core's test suite runs in parallel (about 12 minutes down to 4), and `@d3plus/export` has full test coverage. (#971, #972, #982)
- Package entry points are treated as export lists: exempt from `max-lines`, and limited to imports and re-exports. (#984)

### Breaking changes

Most of these change defaults or fix long-standing behavior, so existing charts will look different with no config change. Visual-regression snapshots will change.

- **Value domains that stop short of 0 keep their minimum** on BarChart, Histogram, AreaPlot, and StackedArea, drawing a baseline break back to 0 instead of stretching the axis down to it. The break is cut through the bars and areas that cross it. Set `baselineBreak: false` to stretch the axis, or `yConfig: {baselineBreakConfig: {mask: false}}` to leave shapes uncut. (#888, #944, #970)
- **`baseline(n)` starts the value axis at `n`**, the same as `yDomain([n])` (or `xDomain` on horizontal charts), including the break back to 0. (#945)
- **A two-sided `xConfig`/`yConfig` `domain` is drawn exactly as given**, without rounding outward. Add `rounding: "outside"` to round it. (#962)
- **Axis `labelRotation` defaults to automatic** instead of `false`, so category labels rotate when they don't fit. Set `labelRotation: false` to keep them flat. (#952)
- **Nested config objects deep-merge** in every setter, so setting one nested key keeps its siblings' defaults instead of replacing the whole object. Use `RESET` to clear a default. (#890, #892, #893)
- **Legends appear** for charts colored by a categorical key outside `groupBy`. Set `legend: false` to hide them. (#902)
- **`legendPosition()` and `colorScalePosition()` return `"auto"`** instead of a function. Placement is unchanged. (#964)
- **Radar level rings are labeled** by default (`levelLabels: false` to hide them), and `axisConfig.shapeConfig.stroke` no longer styles the rings: use `axisConfig.gridConfig` and `barConfig`. (#896)
- **`confidence` on bar charts draws error bars** instead of being ignored. (#905)
- **Tooltip element ids include the tooltip's uuid** (`d3plus-tooltip-<uuid>-<id>`). Class names are unchanged, so target those in CSS. (#912)
- **d3plus injects a small stylesheet** at the top of `<head>` that resets margin, padding, and border on its own controls and overlays. Page rules on bare elements no longer reach them; rules on their classes still do. (#963)
- **Default visuals shift:** year values, the "0" tick, and short-Plot end labels are drawn differently, forced end labels may drop, titles may move below the corner controls, the chart body starts below the controls, title and gridline colors change on dark backgrounds, fixed TextBox font sizes are no longer clamped, and stacked bars grow one segment at a time. (#877, #879, #880, #881, #882, #883, #918, #959, #969, #979)

## 4.7.0

4.7 lets charts work together: linked charts share hover, selection, legend state, and colors. Legends can now sit in the empty space inside a chart instead of taking a margin, and trend lines can project past the end of the data. Tooltip titles and legends show matching shape swatches. Fixes cover textures, text wrapping, crowded axis labels, and colorScale gradients. Every package now has example pages in the docs. The inset legend is on by default; see the breaking changes.

### Added

- **Linked charts.** `link` ties charts into a group so they share hover, active, highlight (including search), and legend hide/solo state, plus one categorical color scale. Charts match on a shared data value (`by`), so hovering a region in one chart can light up its countries in another. (#869; closes #110) [Guide ↗](https://d3plus.org/?path=/docs/guides-interactivity--d3plus#linked-charts) · [Example ↗](https://d3plus.org/?path=/docs/core-charts-viz--d3plus#linked-charts)
- **Legends inside the chart.** Plot, Network, Pack, Pie, Rings, Tree, and Geomap draw the size legend, legend, or colorScale in open space around their marks when one fits, instead of claiming a margin. Control it with `legendInset` and style the backing box with `legendInsetConfig`. (#849; closes #72) [Guide ↗](https://d3plus.org/?path=/docs/guides-legends--d3plus#inside-the-chart) · [Plot ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#legend-inset) · [Network ↗](https://d3plus.org/?path=/docs/core-charts-network--d3plus#legend-inset)
- **Trend line projections.** `trendLineConfig.projection` extends trend lines past the data by a number of steps or `{to}` an end value, drawn dotted (`projectionConfig`), with a prediction interval on linear fits. (#863; closes #289) [LinePlot ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#trend-line-projection) · [Steps ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#trend-line-projection-steps) · [BarChart ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#trend-line-projection)
- **Tooltip and legend swatches.** Single tooltips lead their title with a swatch of the hovered mark, and Line series get their own dot-and-stroke glyph in tooltips and legends. (#862)
- **New `@d3plus/math` helpers:** `negativeSpace` finds open rectangles around a set of shapes, and `linearPrediction` gives a linear fit's prediction interval. (#849, #863) [negativeSpace ↗](https://d3plus.org/?path=/docs/math-negativespace--d3plus)
- Translations for "Projected" in `ar-SA`, `es-ES`, `pt-BR`, and `zh-CN`. (#863)

### Fixed

- Shape textures render on every chart, including Pie, Treemap, Pack, Matrix, RadialMatrix, and Priestley, instead of drawing `[object Object]` or being ignored. (#868) [Guide ↗](https://d3plus.org/?path=/docs/guides-accessibility--d3plus#texture-patterns)
- A smooth-gradient colorScale draws once instead of twice on top of itself. (#870)
- A hovered bar no longer hides its own data label. (#869)
- `textWrap` counts the spaces between words, so wrapped lines no longer run wider than their box. (#865)
- Crowded point-axis labels (such as years) are thinned instead of all disappearing. (#852)
- `nest` drops hierarchy levels whose key is missing from the data. (#853)
- Geomap fits the same projection on every draw, so `@d3plus/ssr` renders keep their inlined tiles. (#849)

### Documentation

- Every package's functions now have live examples, and single-example chart, component, and shape pages have more stories. (#761)
- New [Exporting guide](https://d3plus.org/?path=/docs/guides-exporting--d3plus), and the Size Legend guide is merged into a [Legends guide](https://d3plus.org/?path=/docs/guides-legends--d3plus). (#849, #855)
- The docs site's mobile menu, dark-theme text, and internal guide links are fixed, and wide examples scroll sideways on phones. (#866, #867)

### Developer & tooling

- The docs generator leaves `_`-prefixed members out of the READMEs and Storybook controls, and reports docs pages whose export no longer exists. (#864, #854)
- The search scene walk is shared with linking in `sceneRows.ts`. (#869)

### Breaking changes

- **Legends move inside the chart by default** wherever they fit, on Plot, Network, Pack, Pie, Rings, Tree, and Geomap. Set `legendInset: false`, or set `legendPosition`/`colorScalePosition` explicitly, to keep them in the margin. Visual-regression snapshots will change. (#849)
- **`downloadButton`, `downloadConfig`, and `downloadPosition` are removed.** They never rendered anything; setting them now logs an unknown-property warning. Use `saveElement` or the table view's CSV download instead. (#855)
- **Default visuals shift slightly:** tooltip titles gain a swatch, Line series use a new legend glyph, wrapped text breaks a little earlier, and `shapeConfig.texture` now applies on charts that used to ignore it. (#862, #865, #868)

## 4.6.0

4.6 adds a Histogram chart, regression trend lines, size legends, and a shared multi-series tooltip for Plot charts. Drilling into a `groupBy` level now morphs parents into their children, chart colors can be overridden library-wide, off-screen charts unload to save memory, and charts redraw when their web fonts finish loading. Several of these change defaults, so review the breaking changes below; visual-regression snapshots will change.

### Added

- **Histogram chart.** Bins raw observations along a linear axis, with configurable thresholds, bin width, and count/density/relative normalization; `groupBy` series stack within shared bins. Available in every framework wrapper. (#840; closes #172) [Basic ↗](https://d3plus.org/?path=/docs/core-charts-histogram--d3plus#basic-example) · [Stacked groups ↗](https://d3plus.org/?path=/docs/core-charts-histogram--d3plus#stacked-groups) · [Density ↗](https://d3plus.org/?path=/docs/core-charts-histogram--d3plus#density)
- **Trend lines.** `trendLine` fits linear, exponential, logarithmic, power, or polynomial regressions on any Plot chart, per series or across all points, with an optional confidence band and a tooltip showing the equation and R². (#846; closes #278) [Scatter ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#trend-line) · [Fit types ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#trend-line-types) · [Confidence ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#trend-line-confidence) · [Bars ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#trend-line)
- **Size legend.** Charts that size their marks (Plot bubbles, Geomap points, Network, Rings) show a nested-circle legend drawn with the chart's own radius scale, configurable via `sizeLegend`, `sizeLegendConfig`, and `sizeLegendPosition`. Also available as a standalone `SizeLegend` component. (#842; closes #83) [Guide ↗](https://d3plus.org/?path=/docs/guides-legends--d3plus#size-legend) · [Plot ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#size-legend) · [Geomap ↗](https://d3plus.org/?path=/docs/core-charts-geomap--d3plus#point-size-legend) · [Component ↗](https://d3plus.org/?path=/docs/core-components-sizelegend--d3plus)
- **Shared tooltip and crosshair on Plot charts.** On a discrete or time axis, one tooltip lists every series at the hovered position and a dashed crosshair (`crosshairConfig`) marks it. `tooltipShared(false)` reverts to per-mark tooltips. (#841; closes #779) [LinePlot ↗](https://d3plus.org/?path=/docs/core-charts-lineplot--d3plus#basic-example) · [StackedArea ↗](https://d3plus.org/?path=/docs/core-charts-stackedarea--d3plus#basic-example)
- **Drill-down morph transitions.** Treemap, Pack, Pie/Donut, and Plot children grow out of the clicked parent, and collapse back into it on Back. (#838; closes #166) [Pie ↗](https://d3plus.org/?path=/docs/core-charts-pie--d3plus#drill-down-on-click) · [Donut ↗](https://d3plus.org/?path=/docs/core-charts-donut--d3plus#drill-down)
- **`colorDefaults()`** overrides the library's default colors (`dark`, `light`, `missing`, `on`, `off`, `sequential`, `scale`) on any chart, reaching its legend, tooltip, axes, and labels. (#836; closes #763) [Example ↗](https://d3plus.org/?path=/docs/color-colordefaults--d3plus)
- **Share percentages.** Pie/Donut slice labels and stacked bar labels show each mark's share of the total, and stacked Area/Bar data carry a `share` field shown in their tooltips. (#835, #837; closes #443, #783) [StackedArea ↗](https://d3plus.org/?path=/docs/core-charts-stackedarea--d3plus#share-percentages) · [Pie ↗](https://d3plus.org/?path=/docs/core-charts-pie--d3plus#basic-example)
- **Warnings for unknown config properties**, including typos inside nested component configs. `configWarnings(false)` silences them page-wide. (#834; closes #764) [Guide ↗](https://d3plus.org/?path=/docs/guides-configuration--d3plus#unknown-property-warnings)
- **Off-screen charts unload.** `detectVisible` now uses a shared `IntersectionObserver`, renders charts that stay in view for `detectVisibleInterval`, and (with the new `detectVisibleUnload`) releases the DOM of charts scrolled out of view, redrawing them on return. (#829, #830)
- **Charts redraw when their web fonts load**, so text is re-measured with the real font. New `onFontsLoaded()` in `@d3plus/dom`. (#843; closes #742) [Example ↗](https://d3plus.org/?path=/docs/dom-onfontsloaded--d3plus)
- **Regression helpers in `@d3plus/math`:** `regression`, `linearConfidence`, `studentTQuantile`, and `studentTCdf`. (#846) [Example ↗](https://d3plus.org/?path=/docs/math-regression--d3plus)
- Translations for the new Histogram and trend-line labels in `ar-SA`, `es-ES`, `pt-BR`, and `zh-CN`. (#840, #846)

### Fixed

- Legend labels contrast with the chart's background instead of always rendering black. (#845)
- A legend too large to fit is hidden instead of overflowing the chart and pushing marks off-screen. (#850)
- Treemap, Pie, Donut, Tree, Rings, Chord, and Priestley labels honor `fontFamily()` and `shapeConfig.labelConfig`. (#833)
- Rings `size` actually sizes nodes, and the center node no longer disappears. (#842) [Example ↗](https://d3plus.org/?path=/docs/core-charts-rings--d3plus#sized-nodes)
- Charts no longer throw or emit `NaN` transforms at very small sizes. (#831; closes #515)
- BoxWhisker boxes land correctly on numeric discrete categories. (#832)
- Rings keeps its corner controls after a click re-centers it. (#839)
- The minimap viewport only moves along the zoomed axis on single-axis Plot zoom. (#847)
- Pie/Donut hover strokes no longer clip at the chart's edge. (#838)
- Tooltip `tdStyle` reaches cells added on first render, and both renderers always dispatch `mouseleave`. (#841)

### Developer & tooling

- `@d3plus/core/internal` adds `runPostDrawFeatures(viz)` (call it after any `_draw()` outside `runVizPipeline`), `histogramDef`, `binData`, and the bottom-right panel and size-legend layout helpers. (#839, #840, #842)
- `@d3plus/render` adds chart-agnostic drill-morph transitions (`enterFrom`/`exitTo`, `collapseTo`, `FlipTransition`, …). (#838)
- Coverage now counts code exercised by core's Playwright tests (core: 68% → 90% of lines), `render`/`ssr`/`element`/`vue`/`svelte` report to Codecov, and new pixel-level Canvas and SVG renderer tests were added. (#844, #848)
- Stories can build data with the new `datafy(code)` helper, so "Show code" prints the generator instead of every row. (#840)

### Breaking changes

These are mostly changes to defaults: existing charts will look and behave differently with no config change.

- **Size legends appear by default** on charts sized by more than one value, taking some right margin. **Rings charts that set `size` now draw varied node sizes.** Opt out with `sizeLegend: false`. (#842)
- **Plot tooltips are shared, snapped, and arrowless** on discrete/time axes; opt out with `tooltipShared: false`. **Every tooltip table** now left-aligns its first column and right-aligns the rest (override via `tdStyle`/`thStyle`), and `tdStyle` is typed `Record<string, unknown>`. (#841)
- **Share percentages appear** on Pie/Donut and stacked bar labels, and as a "Share" tooltip row on stacked charts. Override `label` or `tooltipConfig.tbody` to remove them. (#835, #837)
- **Pie/Donut wedges are separated by a 2px background-colored stroke.** Set `shapeConfig: {strokeWidth: 0}` for the old look. (#838)
- **Drill-down morphs instead of cross-fading.** `duration: 0` disables it along with all other transitions. (#838)
- **`detectVisibleUnload` defaults to `true`**, so off-screen charts drop their DOM and interaction state (zoom, selection, table view); deferred charts render only after staying in view for 1s, and each `<svg>` gets `content-visibility: auto`. Set `detectVisibleUnload: false` to keep charts alive. (#829, #830)
- **Unknown config properties warn on the console** by default; `configWarnings(false)` silences them. (#834)
- **`colorMin`, `colorMid`, and `colorMax` getters return `undefined`** until set; they resolve from `colorDefaults` at draw time. Rendering is unchanged. (#836)
- **Legends that can't fit render nothing** and reserve no margin. (#850)
- **Legend labels are no longer always black.** (#845)
- **`fontFamily()` and `shapeConfig.labelConfig` now apply** to Treemap, Pie, Donut, Tree, Rings, Chord, and Priestley labels. (#833)

## 4.5.0

4.5 makes every chart explorable: zoom and pan are on by default, with a minimap, a search box that highlights matching marks, and a table view that shows the chart's data and downloads it as CSV. The controls are real, themeable `<button>`s, Geomap gets light and dark basemaps, and `@d3plus/ssr` tile fetching is hardened against SSRF. Most of these are on by default; see the breaking changes for opt-outs.

### Added

- **Zoom & pan on every chart**, with zoom controls and a drag-to-zoom brush in the top-right corner. Plot charts rescale their linear axes instead of scaling the picture, and the zoom limit adapts to the smallest shape. (#820, #821; closes #85, #161, #780) [Guide ↗](https://d3plus.org/?path=/docs/guides-interactivity--d3plus#zoom--pan)
- **Themeable zoom controls.** Real `<button>`s with translated labels; restyle with `zoomControlClassName` and swap icons (HTML or a mount function) with `zoomControlIcons`. (#817, #822) [Guide ↗](https://d3plus.org/?path=/docs/guides-interactivity--d3plus#zoom--pan)
- **Minimap.** Once zoomed in, an overview map shows and controls the viewport (drag, click, keyboard, scroll). `.minimap(false)` turns it off. (#825; closes #81)
- **Search.** A top-left search box highlights marks whose labels match, across the `groupBy` hierarchy, and steps between matches. `.search(false)` disables it. (#827; closes #33) [Guide ↗](https://d3plus.org/?path=/docs/guides-interactivity--d3plus#highlighting-a-series)
- **Table view.** A top-left toggle swaps the chart for a sortable, virtualized table of its data, with CSV download. (#828) [Guide ↗](https://d3plus.org/?path=/docs/guides-exporting--d3plus#downloading-the-data-as-csv)
- **Light/dark Geomap basemaps.** The default basemap follows the page's color scheme, and `tileUrl`/`ocean` accept a `{light, dark}` pair. (#821) [Light & dark tiles ↗](https://d3plus.org/?path=/docs/core-charts-geomap--d3plus#light-and-dark-tiles) · [No-key tilesets ↗](https://d3plus.org/?path=/docs/core-charts-geomap--d3plus#no-key-tilesets)
- **Redesigned attribution**, collapsing to an "ⓘ" badge when wide; customize with `attributionIcon`. (#822)
- **Shared top-left controls panel** for Back, search, and table view, with a restyled Back button (`backControlClassName`). (#826)
- **`@d3plus/ssr` tile requests** send an identifying User-Agent (`tileUserAgent`) and are cached across renders. (#821) [Guide ↗](https://d3plus.org/?path=/docs/guides-server-side-rendering--d3plus#maps)
- Translations for the zoom and search controls in `ar-SA`, `es-ES`, `pt-BR`, and `zh-CN`. (#817, #827)

### Fixed

- Geomap tiles no longer vanish when `tileUrl` and `projection` change together. (#819)
- Legend swatch positioning is O(n) instead of O(n²). (#818)
- `SvgRenderer` pointer picking stays accurate on zoomed/panned content. (#820)
- `@d3plus/ssr`'s default tile fetcher refuses private, loopback, and metadata addresses, including through DNS and redirects. (#810)

### Developer & tooling

- `@d3plus/core/internal`: `backFeature` is replaced by `backContribution`, alongside `topLeftControlsFeature`, `searchContribution`, `tableViewContribution`, and the `Contribution` type. `@d3plus/render` exports `markOverlayHtmlSynced`. (#826, #827, #828)
- The Playwright `render()` helper blocks real network requests so tests stay hermetic. (#821, #823)
- Package `test` scripts lint all of `src`; the old glob silently skipped files two or more directories deep. (#824)

### Breaking changes

Most of these change defaults, and each has an opt-out. Visual-regression snapshots will change.

- **Zoom is on for every chart**, with visible controls. Set `zoom: false` to opt out. (#820)
- **`zoomScroll` defaults to `"modifier"`**: a plain wheel scrolls the page and Ctrl/⌘ + wheel zooms (Geomap and Network still zoom on any wheel). Set `zoomScroll: true` for the old behavior. **`zoomMax` no longer defaults to `16`.** (#820)
- **Zoom controls moved to the top-right** as horizontal `<button>`s with a structural default style. CSS targeting `div.zoom-control` needs updating. (#817)
- **Search, table-view, and minimap controls appear by default.** Disable with `.search(false)`, `.tableView(false)`, `.minimap(false)`. (#825, #827, #828)
- **The Back button floats over the chart** instead of reserving margin, and only `backConfig`'s font/padding/color keys still apply. `backFeature` is removed from `@d3plus/core/internal`. (#826)
- **Attribution restyled**, with new `attributionStyle` defaults. (#822)
- **Geomap's default basemap** is Esri World Light/Dark Gray Canvas instead of CARTO `light_all`; pin `tileUrl` and `ocean` to keep the old look. On Canvas, tiles now sit beneath the `<canvas>`. (#821)
- **`@d3plus/ssr` blocks tile fetches to internal addresses.** Supply a custom `fetchTile` to use an internal tile server. (#810)

## 4.4.0

4.4 adds a Chord chart and directional arrowheads for network-style charts, along with legend, UMD, export, and accessibility fixes. No breaking changes.

### Added

- **Chord chart**, using the same nodes/links model as Network, Rings, and Sankey, directed or undirected. (#751) [Example ↗](https://d3plus.org/?path=/docs/core-charts-chord--d3plus) · [Arrows ↗](https://d3plus.org/?path=/docs/core-charts-chord--d3plus#with-arrows)
- **Directional arrowheads** on Network, Rings, and Sankey links via `arrows`/`arrowSize`. (#77) [Network ↗](https://d3plus.org/?path=/docs/core-charts-network--d3plus#directional-arrows) · [Rings ↗](https://d3plus.org/?path=/docs/core-charts-rings--d3plus#directional-arrows) · [Sankey ↗](https://d3plus.org/?path=/docs/core-charts-sankey--d3plus#directional-arrows)

### Fixed

- The legend no longer merges entries when the color scale recycles hues. (#788)
- UMD bundles extend `window.d3plus` instead of overwriting it when several packages load.
- Every data-driven chart sets shape `aria-label`s; fixed two Matrix/RadialMatrix color-scale bugs.
- Network and Rings links use a darker default stroke.
- Exporting an `<svg>` element serializes it directly instead of wrapping it in a `foreignObject`.

### Developer & tooling

- Fixed the Storybook build, broken since 4.3.0.
- Fixed a CI-only timeout flake in `@d3plus/dom`'s `fontExists` test.

## 4.3.0

4.3 brings d3plus to every major framework and to the server: official Vue, Svelte, Web Components, and Angular wrappers join React, and the new `@d3plus/ssr` renders charts to SVG or PNG in Node. It also fixes how lines and areas report the hovered point.

### Added

- **Vue, Svelte, Web Components, and Angular wrappers** (`@d3plus/vue`, `@d3plus/svelte`, `@d3plus/element`, `@d3plus/angular`), sharing one core with `@d3plus/react` so they behave identically. (#716) [Guide ↗](https://d3plus.org/?path=/docs/guides-frameworks--d3plus)
- **Server-side rendering with `@d3plus/ssr`.** Render any chart, including Geomap with inlined tiles, to an SVG string or PNG buffer in Node. `Viz` gains `toSVGString()` and `toCanvas()`, and `@d3plus/react` is marked `"use client"`. (#375) [Guide ↗](https://d3plus.org/?path=/docs/guides-server-side-rendering--d3plus)

### Fixed

- Line and Area shapes report one consistent datum, and Plot mouse events report the point nearest the cursor, so tooltips name the hovered point. Lines regain their wide hover area. (#785, #786)
- `NaN`/`null` x/y values are dropped from Plot data instead of plotting at zero or breaking the line path. (#776)

### Developer & tooling

- `@d3plus/react` now runs on the shared `@d3plus/dom` core, with unchanged behavior; each wrapper has a Vite dev harness.

## 4.2.0

4.2 lets you order stacked series by their value or by any data field, adds `backgroundImageFit` for shape images, and moves path geometry into DOM-free `@d3plus/math` helpers, which also lets Pie labels render server-side. Stack order defaults changed; see the breaking changes.

### Added

- **Stack ordering by value or field.** `stackOrder("ascending" | "descending")` orders series by total value, and an accessor or `{value, order}` orders by any field. (#527) [By value ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#stack-order-by-value) · [By field ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#stack-order-by-field) · [Streamgraph ↗](https://d3plus.org/?path=/docs/core-charts-stackedarea--d3plus#streamgraph)
- **`backgroundImageFit`** (`"cover"` or `"contain"`) for shape background images. [Path ↗](https://d3plus.org/?path=/docs/core-shapes-path--d3plus#background-image) · [StackedArea ↗](https://d3plus.org/?path=/docs/core-charts-stackedarea--d3plus#shape-background-images)
- **DOM-free path geometry** in `@d3plus/math`: `pathParse`, `pathBounds`, and a rewritten `path2polygon`. [pathBounds ↗](https://d3plus.org/?path=/docs/math-pathbounds--d3plus) · [path2polygon ↗](https://d3plus.org/?path=/docs/math-path2polygon--d3plus)

### Fixed

- Shape background images on `Path`, `Area`, `Line`, and `Rect` are sized, positioned, and clipped correctly, and fade and dim with their shape. (#757)
- Pie labels render in SSR/Node.
- `.legend(false)`, `.shape("Circle")`, and `.label("x")` no longer crash.
- Unknown `stackOrder`/`stackOffset` names warn and fall back to a default.

### Developer & tooling

- Upgraded to pnpm v11; workspace config moved to `pnpm-workspace.yaml`.

### Breaking changes

- **`stackOrder` `"ascending"`/`"descending"` sort by value**, not alphabetically, and the default is now `"descending"` (largest on the baseline). Use `stackOrder("key")` for the old alphabetical order. (#527)

## 4.1.0

4.1 wraps text inside circles, and types more of `D3plusConfig` so valid configs type-check. It drops support for Node 20.

### Added

- **Text wrapping inside circles.** `textWrap` gains `shape: "circle"`, fitting each line to the circle's width at that height; Circle labels use it automatically. (#736) [Example ↗](https://d3plus.org/?path=/docs/core-shapes-circle--d3plus#text-wrapping)
- Eleven missing `D3plusConfig` fields are now typed (`colorScalePadding`, `hiddenColor`, `noDataHTML`, `subtitle`, …).

### Changed

- `legend`, `tooltip`, `legendPosition`, `colorScalePosition`, `thresholdName`, and `loadingHTML` are typed to accept accessors, matching runtime behavior.
- The `*Padding` and `legendFilterInvert` accessors receive the `viz` instance when called as functions.

### Fixed

- `textWrap` no longer crashes when the first word overflows its line.

### Developer & tooling

- CI tests Node 22 and 24, with Node 26 as a non-blocking canary, and retries flaky Playwright installs.

### Breaking changes

- **Node 20 is no longer supported**; `engines.node` is now `>=22`.

## 4.0.0

v4 is a ground-up re-architecture of the rendering engine. Charts now compile to a serializable **scene graph** that is painted by a pluggable backend, rather than mutating the DOM directly as they draw. **SVG remains the default backend and the rendered output is intended to match v3** — the public chart API (fluent setters, `config()`, the chart classes) is unchanged. Most users upgrade with no code changes. See [MIGRATION.md](MIGRATION.md) for details.

### Added

- **`@d3plus/render`** — a new package providing the renderer abstraction. It diffs and paints the scene graph and owns the SVG and Canvas backends.
- **Canvas backend.** Every visualization accepts `.renderer("svg" | "canvas")` (default `"svg"`). The Canvas backend paints dense, high-shape-count charts more efficiently and supports pointer hit-testing via `Path2D`. [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#rendering-to-canvas)
- **`Viz.destroy()`** disconnects the `ResizeObserver` and removes the body `touchstart` listener, preventing leaks when a chart is torn down. The React wrapper calls it automatically on unmount.
- **`@d3plus/types`** — a unified package that re-exports every d3plus type from a single import for typing config objects and parameters. React component types are in a separate `@d3plus/types/react` entry so non-React projects don't pull in React.
- **`@d3plus/core/internal`** — an opt-in entry point exposing the v4 pipeline (layout stages, `ChartDefinition`s, feature modules, `runVizPipeline`, `resolveSpec`, `installFluent`, axis measurement, …) for parity tests and advanced consumers building custom charts. The root `@d3plus/core` entry stays curated to the stable public API; the `internal` surface is not semver-stable.
- Share-of-total percentages in Pie and Donut tooltips. [Example ↗](https://d3plus.org/?path=/docs/core-charts-pie--d3plus#basic-example)
- Sankey link enter/exit animations (stroke-width grows from zero). [Example ↗](https://d3plus.org/?path=/docs/core-charts-sankey--d3plus#basic-example)
- **Motion trails.** Points that move between frames (Timeline play) sweep a tapering "cone" from their previous position to the current one, fading from the mark's color at the head to transparent at the tail. Each cone traces the mark's swept silhouette — a circle capped with a rounded tail, a rect as the convex hull of its corners (corner-to-corner off-axis). On by default for scatter `Circle`/`Rect` marks and Geomap points (opt out with `shapeConfig.Circle.trail: false`); parity across the SVG and Canvas backends. `shapeConfig.Circle.trailPersist` keeps past moves visible too — a number of step-segments, or `true` for a long fading snail-trail. Persistent trails follow the timeline's direction (growing forward, retracting on scrub-back) — a multi-period jump traces through the skipped periods rather than cutting a straight line — and draw as a single shape so overlapping turns don't darken. Setting `trailPersist` automatically switches the chart to a single-period timeline (`brushing: false`) and fixed axes (`axisPersist: true`) — the two conditions a persistent trail needs to stay coherent — so it works with the one option. [Circles ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#timeline-motion-trails) · [Squares ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#square-motion-trails) · [Persistent ↗](https://d3plus.org/?path=/docs/core-charts-plot--d3plus#persistent-motion-trails)
- Visual-regression, pipeline-parity, and v3↔v4 chart-compare test harnesses.
- **`colorValidate`** (`@d3plus/color`) — validates a palette against the checks that can be computed from color alone: OKLCH lightness band, chroma floor, colorblind (Machado-2009 protan/deutan/tritan ΔE) separation, and WCAG contrast vs the surface; plus an ordinal-ramp mode. The default categorical palette is now gated against it. [Example ↗](https://d3plus.org/?path=/docs/color-colorvalidate--d3plus#default-palette)
- **`colorRamp`** (`@d3plus/color`) — builds an even single-hue light→dark ramp in OKLab (holds the hue, so the pale end keeps its identity instead of drifting to white). Continuous color scales now step through it. [Example ↗](https://d3plus.org/?path=/docs/color-colorramp--d3plus#basic-example)
- **`highlight(predicate)`** — a standing emphasis: the matching marks keep their color while every other mark is de-emphasized to a neutral gray (highlight one series, gray the rest). Unlike `hover`/`active` it survives pointer movement. [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#highlighting-a-series)
- **`colorOrdinal(true)`** — treats a discrete color field as _ordered_, coloring it with a single-hue light→dark ramp instead of nominal categorical hues. [Example ↗](https://d3plus.org/?path=/docs/core-charts-barchart--d3plus#ordinal-color)
- OKLab/OKLCH conversions and a WCAG `contrastRatio` helper back the above.
- **Locale-aware `titleCase`.** `titleCase(str, locale)` accepts a locale code (or a `TitleCaseRules` object) and normalizes case in _both_ directions — it lowercases ALL-CAPS "shouting" input and minor words, force-uppercases known acronyms (with automatic plurals, e.g. `tvs` → `TVs`), and preserves genuine mixed-case (`McDonald`, `iOS`). Per-language rule sets and a `{style: "sentence"}` mode ship as the new `titleCaseLocale` dictionary (and a `TitleCaseRules` type), exported from `@d3plus/locales`. [Example ↗](https://d3plus.org/?path=/docs/text-titlecase--d3plus)
- **Animated text font-size.** Labels whose font-size changes between renders now ease into the new size, position, and rotation (pivoted on the anchor-aware visual center) instead of snapping — in both the SVG and Canvas backends.
- **Plot circles auto-layer by size.** When a `size` accessor is set, scatter circles paint largest-behind so smaller marks stay visible on top (override with `shapeConfig.Circle.sort`).

### Changed

- **Scene-graph rendering pipeline.** Charts are declarative `ChartDefinition`s fed through a pure draw pipeline (`runVizPipeline`) composed of stages and opt-in **feature modules** (legend, color scale, timeline, zoom controls, title/subtitle/total, back button). Drawing no longer mutates instance state mid-pass.
- **Full, strict TypeScript.** The chart pipeline is now `any`-free; types are generated by `tsc` and shipped with every package.
- Per-chart folder structure (`charts/<Chart>/{index,applyLayout,emit}.ts`), with instance state namespaced under `schema`/`ctx`.
- `@d3plus/data` grouping now builds on `d3-array` (`groups`/`rollups`); the deprecated `d3-collection` dependency has been removed. `nest()` / `nestGroups()` remain exported.
- **Default color palette re-stepped for colorblind safety.** The eight primary categorical slots are new open-color steps chosen to sit inside the OKLCH lightness band, clear the chroma floor, and stay distinct under protanopia and deuteranopia (the slot order — the CVD-safety mechanism — is unchanged). Marks shift hue slightly as a result. [Example ↗](https://d3plus.org/?path=/docs/color-colorvalidate--d3plus#default-palette)
- **Continuous color scales default to a single blue hue** (magnitude reads as one hue getting darker) and diverging scales default to blue↔gray↔red (warm/cool poles that stay distinct under CVD), replacing the previous multi-hue ramp and red↔green diverging. `on`/`off` (green/red) still color boolean data. [Example ↗](https://d3plus.org/?path=/docs/core-components-colorscale--d3plus#linear-scale)
- **`colorContrast` now picks text color by WCAG contrast**, not the YIQ approximation — it returns whichever of the two text tokens has the higher contrast ratio against the background (so e.g. bright greens/teals correctly get dark text). [Example ↗](https://d3plus.org/?path=/docs/color-colorcontrast--d3plus#basic-example)
- **`.sort()` / `shapeConfig.sort` drives paint order.** A sort comparator now stamps a stable per-datum paint depth (`z`) rather than reordering the data array, so mark layering no longer disturbs the data join, layout, or enter/exit animations.
- **Timeline auto-play cadence follows the transition `duration`.** Each period fully animates before the next advances; `playButtonInterval` is the fallback cadence only when `duration` is `0` (v3 advanced on a fixed interval regardless of the transition).

### Fixed

- React charts tween between config/prop changes: the chart instance now persists across updates (`destroy()` runs only on unmount) instead of tearing down and re-entering from scratch on each render.

### Documentation & website

The documentation site (Storybook, published at [d3plus.org](https://d3plus.org)) was substantially rebuilt:

- Every example now carries a prose description, and the **"Show code" panel is live** — it rebuilds the `<Chart config={…}/>` snippet from the current control values on each change instead of showing a frozen snapshot.
- Storybook **argTypes are generated from the charts themselves.** The generator instantiates each class and reads its runtime `installFluent`/`config()` accessor surface, enriched with types and descriptions mined from the typed config interfaces — so the full configuration surface (width, domain, ticks, title, …) now appears as interactive controls.
- The sidebar was reorganized under a **Guides** root (Migration, Configuration, Rendering, Data, Interactivity, Theming, Accessibility) ahead of the Core API.
- Utility-function docs (`@d3plus/color`, `data`, `format`, `text`) render as side-by-side input → output blocks with a matching, drift-proof code snippet.
- **New example content:** motion trails (circle / square / persistent), Canvas rendering (BarChart, Geomap), interactivity (events, custom tooltip, download button, RTL locale), `highlight()` and ordinal color, five color-scale types, the CVD-color utilities (`colorRamp`, `colorValidate`), first-time example pages for every shape and axis primitive, and function-call demos for the color/data/format/text utilities.

### Developer & tooling

- **Testing.** New real-Chromium **visual-regression** snapshots (a structural fingerprint per chart, regenerated with `UPDATE_SNAPSHOTS=1`), jsdom **pipeline-parity** snapshots, DOM-vs-scene **render-parity** checks, a full `@d3plus/render` unit suite, and dev harnesses (`chart-compare` for v3 / v4-SVG / v4-Canvas contact sheets, `chart-screenshots`, and `story-render-check`). Playwright/Chromium is now a test dependency, and CI runs a `build:types` declaration-emit typecheck across every package.
- **Docs generation** was rebuilt for the v4 charts: README config tables and Storybook argTypes are derived from each `ChartDefinition`'s fields, the runtime `installFluent` accessors, and the typed config interfaces (not just JSDoc); README source links pin to `main` so regeneration no longer churns every "Defined in" link.
- **Build & packaging.** Every root entry file (`index`, `internal`, `react`, `umd-entry`) is transpiled to ESM; `@d3plus/core`'s UMD/CDN global exposes the v4 pipeline via a `umd-entry.ts` superset while the typed ESM entry stays curated; the release script syncs all workspace versions so none ship pinned to a stale version; `@d3plus/types` ships types-only (no UMD) with `@d3plus/react` as an optional peer so non-React projects don't pull in React.
- **Lint.** `max-lines` (500) and `max-lines-per-function` (100) are now enforced (data dictionaries exempt), which drove several oversized modules to be split.
- **Dev server** live-reload is scoped per tab — editing one chart's dev page reloads only the tabs viewing it, and each tab drops its SSE connection while hidden, so many open dev pages no longer exhaust the browser's per-host connection limit.
- **Contributor docs** (`AGENTS.md`, `CONTRIBUTING.md`) were rewritten for the v4 architecture and the TypeScript / TypeDoc / Storybook toolchain.

### Breaking changes

- **React `forceUpdate` is now a top-level prop**, not a `config` key. Use `<Treemap forceUpdate />` instead of `config={{forceUpdate: true}}`.
- Code that reached into a chart's intermediate DOM/d3-selection internals during the draw pass, or subclassed `Viz` and overrode private `_draw` internals, may need updating — drawing now flows through the scene-graph pipeline. The public fluent/`config()` API is unchanged.

### Known limitations

- The **SVG backend remains the default**; both backends paint shapes, gradients, and texture/pattern fills. The Canvas backend is optimized for dense, high-shape-count charts where paint performance matters.
