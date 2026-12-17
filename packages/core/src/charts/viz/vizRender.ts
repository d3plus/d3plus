import {range} from "d3-array";
import {select} from "d3-selection";

import {inViewport, onFontsLoaded} from "@d3plus/dom";
import {fontFamilyStringify} from "@d3plus/text";

import {runVizPipeline} from "../pipeline/runVizPipeline.js";
import touchstartBody from "../events/touchstart.body.js";
import type {VizInstance} from "./vizTypes.js";
import {reserveContainerSize} from "./reserveContainerSize.js";
import {applyClassName} from "../../utils/className.js";
import {ROOT_CLASS} from "./vizClassName.js";
import {resetChromeBoxes} from "./resetChromeBoxes.js";
import {effectiveDuration} from "./reducedMotion.js";
import type Viz from "./Viz.js";
import {
  canObserveVisibility,
  observeVisibility,
  syncUnloadObserver,
} from "./vizVisibility.js";
import {queuedFormatter, syncLoaderFormats} from "./loaderFormat.js";
import {recordDataSignature, syncDataPolling} from "./vizDataPolling.js";
import {reportDrawError} from "./reportDrawError.js";
import {applyResponsive} from "./responsive.js";
import {chartWidth, letterboxOffset, placeMessage} from "./letterbox.js";
import {applySizeRatio} from "./sizeRatio.js";
import {syncControls} from "../drawSteps/controlsState.js";
import {chartDesc} from "../describe/chartDesc.js";

/**
    Whether the chart counts as on-screen for this render. `_forceVisible` is set
    by the observer callbacks, whose margin admits charts that are just outside
    the strict viewport.
    @private
*/
function isVisible(viz: Viz): boolean {
  return !!viz._forceVisible || inViewport(viz._select.node());
}

/**
    Appends a fullscreen SVG to the BODY if a container has not been provided
    through `.select()`, then points `_select` at the resolved svg node.
    @private
*/
function ensureSvgSelect(viz: Viz): void {
  if (
    viz._select === void 0 ||
    viz._select.node().tagName.toLowerCase() !== "svg"
  ) {
    const parent =
      viz._select === void 0
        ? select("body")
            .insert("div", "#d3plus-portal")
            .style("height", "100dvh")
            .style("width", "100%")
            .style("min-height", "150px")
        : viz._select;
    const svg = parent.select(".d3plus-viz").size()
      ? parent.select(".d3plus-viz")
      : parent.append("svg");
    viz.select(svg.node());
  }
}

/**
    v4: scope this chart's tooltip to its own parent (instead of the global
    body-level #d3plus-portal). Multiple charts on a page now don't fight over a
    shared portal, and tooltips are GC'd cleanly when the parent goes away.
    @private
*/
function scopeTooltip(viz: Viz): void {
  if (viz._tooltipClass && viz._select?.node) {
    const tooltipParent = viz._select.node()?.parentNode as HTMLElement | null;
    if (tooltipParent) viz._tooltipClass.parent(tooltipParent);
  }
}

/**
    Calculates the width and/or height of the Viz from `_select` when either has
    not been defined.
    @param visible Whether the chart counts as on-screen for this render.
    @private
*/
function autoSize(viz: Viz, visible: boolean): void {
  if (
    (!viz.schema.width || !viz.schema.height) &&
    (!viz.schema.detectVisible || visible)
  ) {
    // A size this function measured on an earlier render stays automatic: a
    // RESET height re-enters here with the measured width still in `schema`.
    viz._autoWidth =
      viz.schema.width === undefined ||
      (!!viz._autoWidth && viz.schema.width === viz._measuredWidth);
    viz._autoHeight =
      viz.schema.height === undefined ||
      (!!viz._autoHeight && viz.schema.height === viz._measuredHeight);
    viz._setSVGSize();
  }
}

/**
    Sizes the root SVG to the chart's width and height. An SVG this library has
    not drawn into yet takes the size at once: growing it from the browser's
    default 300×150 would clip the first draw to the growing box (and, under
    `content-visibility: auto`, measure it as 0×0 and defer the draw). Later
    size changes transition over `duration`.
    @private
*/
function applyRootSize(viz: Viz): void {
  const width =
    viz.schema.width !== undefined ? `${chartWidth(viz)}px` : undefined;
  const height =
    viz.schema.height !== undefined ? `${viz.schema.height}px` : undefined;
  if (!viz._select.classed("d3plus-viz")) {
    viz._select
      .style("width", width)
      .style("height", height)
      .attr("width", width)
      .attr("height", height);
  }
  viz._select
    .transition()
    .duration(effectiveDuration(viz))
    .style("width", width)
    .style("height", height)
    .attr("width", width)
    .attr("height", height);
}

/**
    Applies the root SVG attributes and size, parent positioning, opacity, and
    the accessibility `<title>`/`<desc>` tags.
    @private
*/
function applyRootAttributes(
  viz: Viz,
  parent: ReturnType<typeof select>,
): void {
  applyRootSize(viz);
  viz._select
    .attr("class", ROOT_CLASS)
    .attr("aria-hidden", viz.schema.ariaHidden)
    .attr("aria-labelledby", `${viz._uuid}-title ${viz._uuid}-desc`)
    .attr("role", "img")
    .attr("xmlns", "http://www.w3.org/2000/svg")
    .attr("xmlns:xlink", "http://www.w3.org/1999/xlink")
    .style("position", "absolute")
    .style("top", parent.style("padding-top"))
    .style(
      "left",
      `${parseFloat(parent.style("padding-left")) + letterboxOffset(viz)}px`,
    )
    // Lets the browser skip layout and paint of the SVG's contents while it
    // is far off-screen. The SVG is absolutely positioned and explicitly sized,
    // so it needs no intrinsic size, and tooltips live outside it so are not
    // clipped. Unset with detectVisible(false), which also keeps it out of
    // static SVG/PNG output.
    .style("content-visibility", viz.schema.detectVisible ? "auto" : null);
  applyClassName(viz);

  // sets "position: relative" on the SVG parent if currently undefined
  const position = parent.style("position");
  if (position === "static") parent.style("position", "relative");
  parent.style("font-family", fontFamilyStringify(viz.schema.fontFamily));

  // sets initial opacity to 1, if it has not already been set
  if (viz._select.attr("opacity") === null) viz._select.attr("opacity", 1);

  // Updates the <title> tag if already exists else creates a new <title> tag on viz.select.
  const svgTitle = viz._select.selectAll("title").data([0]);
  const svgTitleEnter = svgTitle
    .enter()
    .append("title")
    .attr("id", `${viz._uuid}-title`);
  svgTitle.merge(svgTitleEnter).text(viz.schema.svgTitle);

  // Updates the <desc> tag if already exists else creates a new <desc> tag on viz.select.
  const svgDesc = viz._select.selectAll("desc").data([0]);
  const svgDescEnter = svgDesc
    .enter()
    .append("desc")
    .attr("id", `${viz._uuid}-desc`);
  svgDesc.merge(svgDescEnter).text(chartDesc(viz as unknown as VizInstance));
}

/**
    Clears the visibility/resize/scroll poll timers and scroll listener so a
    re-render doesn't stack duplicate timers.
    @private
*/
function resetPolls(viz: Viz): void {
  viz._visiblePoll = clearInterval(viz._visiblePoll);
  viz._resizePoll = clearTimeout(viz._resizePoll);
  viz._scrollPoll = clearTimeout(viz._scrollPoll);
  viz._visibleUnobserve?.();
  viz._visibleUnobserve = undefined;
  // scrollContainer is "" when constructed without a window (headless/SSR);
  // there is nothing to unbind and select("") throws on an invalid selector.
  if (viz.schema.scrollContainer)
    select(viz.schema.scrollContainer).on(`scroll.${viz._uuid}`, null);
}

/**
    Installs the visibility/scroll detection that defers rendering until the
    chart is on-screen. Returns true when a detection branch took ownership of
    the render (so the caller skips the immediate draw).
    @param visible Whether the chart counts as on-screen for this render.
    @private
*/
function setupDetection(
  viz: Viz,
  visible: boolean,
  callback?: () => void,
): boolean {
  if (
    viz.schema.detectVisible &&
    viz._select.style("visibility") === "hidden"
  ) {
    viz._visiblePoll = setInterval(() => {
      if (viz._select.style("visibility") !== "hidden") {
        viz._visiblePoll = clearInterval(viz._visiblePoll);
        viz.render(callback);
      }
    }, viz.schema.detectVisibleInterval);
    return true;
  } else if (
    viz.schema.detectVisible &&
    viz._select.style("display") === "none"
  ) {
    viz._visiblePoll = setInterval(() => {
      if (viz._select.style("display") !== "none") {
        viz._visiblePoll = clearInterval(viz._visiblePoll);
        viz.render(callback);
      }
    }, viz.schema.detectVisibleInterval);
    return true;
  } else if (viz.schema.detectVisible && !visible) {
    if (canObserveVisibility()) {
      viz._visibleUnobserve = observeVisibility(
        viz._select.node(),
        viz.schema.scrollContainer,
        () => {
          viz._visibleUnobserve?.();
          viz._visibleUnobserve = undefined;
          viz._forceVisible = true;
          viz.render(callback);
        },
        viz.schema.detectVisibleInterval,
      );
      return true;
    }
    select(viz.schema.scrollContainer).on(`scroll.${viz._uuid}`, () => {
      if (!viz._scrollPoll) {
        viz._scrollPoll = setTimeout(() => {
          if (inViewport(viz._select.node())) {
            select(viz.schema.scrollContainer).on(`scroll.${viz._uuid}`, null);
            viz.render(callback);
          }
          viz._scrollPoll = clearTimeout(viz._scrollPoll);
        }, viz.schema.detectVisibleInterval);
      }
    });
    return true;
  }
  return false;
}

/**
    Drains the data-loading queue, returning the in-flight promises. A load
    served from the chart's cache completes synchronously and adds no promise.
    @private
*/
function queuePromises(viz: Viz): Promise<void>[] {
  const promises: Promise<void>[] = [];
  viz._queue.forEach(
    (
      p: [
        (...args: unknown[]) => void,
        string,
        ((data: unknown) => unknown) | undefined,
        string,
      ],
    ) => {
      const formatter = queuedFormatter(viz, p[3], p[2]);
      let done = false;
      const promise = new Promise<void>(resolve => {
        const loaded = (err: unknown, data?: unknown): void => {
          done = true;
          if (err) console.error(err);
          else if (p[3] === "data") recordDataSignature(viz, data);
          resolve();
        };
        // A load served from the cache formats synchronously; a formatter
        // that throws there fails the load as it would when fetched.
        try {
          p[0](p[1], formatter, p[3], loaded);
        } catch (err) {
          loaded(err);
        }
      });
      if (!done) promises.push(promise);
    },
  );
  viz._queue = [];
  return promises;
}

/**
    Builds a data table as DOM elements inside the SVG for accessibility, only
    when `schema.ariaHidden` is false and data is present.
    @private
*/
function buildDataTable(viz: Viz): void {
  const columns =
    viz._data instanceof Array && viz._data.length > 0
      ? Object.keys(viz._data[0])
      : [];
  const svgTable = viz._select
    .selectAll("g.data-table")
    .data(
      !viz.schema.ariaHidden && viz._data instanceof Array && viz._data.length
        ? [0]
        : [],
    );
  const svgTableEnter = svgTable
    .enter()
    .append("g")
    .attr("class", "data-table")
    .attr("role", "table");
  svgTable.exit().remove();
  const rows = svgTable
    .merge(svgTableEnter)
    .selectAll("text")
    .data(viz._data instanceof Array ? range(0, viz._data.length + 1) : []);
  rows.exit().remove();
  const cells = rows
    .merge(rows.enter().append("text").attr("role", "row"))
    .selectAll("tspan")
    .data((d: number, i: number) =>
      columns.map((c: string) => ({
        role: i ? "cell" : "columnheader",
        text: i ? viz._data[i - 1][c] : c,
      })),
    );
  cells.exit().remove();
  cells
    .merge(cells.enter().append("tspan"))
    .attr("role", (d: {role: string; text: string}) => d.role)
    .attr("dy", "-1000px")
    .html((d: {role: string; text: string}) => d.text);
}

/**
    Runs the chart pipeline once data has loaded, hides the loading message,
    (re)attaches the resize observer, and fires the user callback.
    @private
*/
function finishDraw(viz: Viz, callback?: () => void): void {
  // scrolled away while data was loading; the next reload redraws
  if (viz._unloaded) return;
  buildDataTable(viz);

  // Run the chart pipeline. Extracted to a free function so the
  // "transform data → scene" boundary is callable without holding a
  // Viz instance. Lifecycle (DOM setup, viewport detection, data
  // loading, callback timing) stays on the class because it's
  // inherently instance-bound.
  runVizPipeline(viz as unknown as VizInstance);
  viz._instantNextDraw = false;
  viz._onDrawn?.();
  syncUnloadObserver(viz);
  syncDataPolling(viz);

  if (
    viz._messageClass._isVisible &&
    (!viz.schema.noDataMessage || viz._filteredData.length)
  ) {
    viz._messageClass.hide({duration: effectiveDuration(viz)});
    if (viz._select.attr("opacity") === "0")
      viz._select
        .transition()
        .duration(effectiveDuration(viz))
        .attr("opacity", 1);
  }

  // Text drawn before a web font finished loading was laid out with the
  // fallback font's metrics; redraw once it arrives. The redraw waits for a
  // render still on its callback and for a running transition to finish, so
  // it never cuts an entrance short, and fonts that arrive meanwhile share
  // the one pending redraw.
  let pending: ReturnType<typeof setTimeout> | undefined;
  const redraw = (): void => {
    pending = undefined;
    if (!viz._fontsUnsubscribe) return;
    const wait = viz._callback
      ? effectiveDuration(viz)
      : (viz._transitionEndsAt ?? 0) - Date.now();
    if (wait > 0) pending = setTimeout(redraw, wait);
    else viz.render();
  };
  const queueRedraw = (): void => {
    if (pending === undefined) redraw();
  };
  viz._fontsUnsubscribe ??= onFontsLoaded(queueRedraw);

  if (viz.schema.detectResize && (viz._autoWidth || viz._autoHeight)) {
    viz._resizeObserver?.observe(viz._select.node().parentNode);
  } else {
    viz._resizeObserver?.unobserve(viz._select.node().parentNode);
  }

  scheduleCallback(viz, callback);
}

/**
    Calls the render callback once the draw's transitions have had time to
    finish.
    @private
*/
function scheduleCallback(viz: Viz, callback?: () => void): void {
  if (callback)
    setTimeout(
      () => {
        callback();
        viz._callback = undefined;
      },
      effectiveDuration(viz) + 100,
    );
}

/**
    Ends a render that drew nothing: hides the loading message it showed and
    still calls the render callback, so callers waiting on it don't hang. The
    chart keeps whatever it last painted.
    @param loading Whether this render showed the loading message.
    @private
*/
function drawSkipped(viz: Viz, loading: boolean, callback?: () => void): void {
  if (loading && viz._messageClass._isVisible)
    viz._messageClass.hide({duration: effectiveDuration(viz)});
  scheduleCallback(viz, callback);
}

/**
    Loads any queued data (showing the loading message while in flight) then
    draws the chart. An error thrown while drawing is logged rather than left
    as an unhandled rejection, and the render ends as one that drew nothing.

    The draw runs a microtask or more after `render()`, once the data loads,
    and is dropped if by then the chart was destroyed (drawing would mount its
    renderer and watchers again; its callback is dropped too) or its
    container left the page (an animated SVG draw there has no document to
    time its transitions by, and throws). A container that was never on the
    page still draws.
    @private
*/
function loadAndDraw(viz: Viz, callback?: () => void): void {
  const destroys = viz._destroyCount;
  const onPage = (): boolean => viz._select.node()?.isConnected !== false;
  const wasOnPage = onPage();
  syncLoaderFormats(viz);
  const promises = queuePromises(viz);

  const loading = Boolean(viz.schema.loadingMessage && promises.length);
  if (loading) {
    viz._messageClass.render({
      container: viz._select.node().parentNode,
      duration: effectiveDuration(viz),
      html: viz.schema.loadingHTML(viz),
      mask: viz._filteredData ? viz.schema.messageMask : false,
      style: viz.schema.messageStyle,
    });
    placeMessage(viz);
  }

  Promise.all(promises)
    .then(() => {
      if (viz._destroyCount !== destroys) return;
      if (wasOnPage && !onPage()) drawSkipped(viz, loading, callback);
      else finishDraw(viz, callback);
    })
    .catch(error => {
      reportDrawError(viz, error);
      drawSkipped(viz, loading, callback);
    });
}

/**
    Draws the visualization given the specified configuration.
    @param viz The Viz instance to render.
    @param callback Optional callback invoked after rendering completes, and
    after every later render that doesn't pass one of its own.
    @private
*/
export function vizRender(viz: Viz, callback?: () => void): Viz {
  // A new `controls` list merges its controls' first values into the config.
  syncControls(viz as unknown as VizInstance);
  // `_callback` marks an explicitly requested callback still in flight (the
  // resize and font redraws wait on it). The latest callback is also kept so
  // redraws the chart starts itself (legend clicks, reloads, resizes, polls)
  // run it again.
  viz._callback = callback;
  if (callback) viz._renderCallback = callback;
  else callback = viz._renderCallback;
  // With unloading switched off nothing would ever reload an unloaded chart,
  // so drop the observer and treat this as a normal (possibly deferred) render.
  if (!(viz.schema.detectVisible && viz.schema.detectVisibleUnload)) {
    viz._unloadUnobserve?.();
    viz._unloadUnobserve = undefined;
    viz._unloaded = false;
  }
  // Resets margins and padding
  viz._margin = {bottom: 0, left: 0, right: 0, top: 0};
  viz._padding = {bottom: 0, left: 0, right: 0, top: 0};

  ensureSvgSelect(viz);
  scopeTooltip(viz);
  resetChromeBoxes(viz);
  // Before measuring too, so a spacer left by an earlier explicit size can't
  // prop the container open to that size; again after, once autoSize has
  // settled which dimensions are measured.
  reserveContainerSize(viz);
  // Read once: sizing the root svg below can move it into or out of view, and
  // measuring and drawing have to agree on whether this render draws.
  const visible = isVisible(viz);
  autoSize(viz, visible);
  // Breakpoints match the width just measured, and can change `sizeRatio`,
  // which sets the height from that width.
  applyResponsive(viz);
  applySizeRatio(viz);
  reserveContainerSize(viz);

  const parent = select(viz._select.node().parentNode);
  applyRootAttributes(viz, parent);

  resetPolls(viz);
  if (!setupDetection(viz, visible, callback)) loadAndDraw(viz, callback);
  viz._forceVisible = false;

  // Attaches touchstart event listener to the BODY to hide the tooltip when the user touches any element without data
  select("body").on(`touchstart.${viz._uuid}`, touchstartBody.bind(viz));

  return viz;
}
