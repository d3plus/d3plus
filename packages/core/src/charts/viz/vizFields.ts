import type {ConfigField} from "../../fluent.js";
import type {D3plusConfig} from "../../utils/D3plusConfig.js";
import {fieldAccessor} from "../../utils/fieldAccessor.js";
import {
  bivariateAccessor,
  isBivariateSetting,
} from "../features/colorScaleBivariate.js";
import {vizDiscrete} from "./discrete.js";
import {teardownKeyboardNav} from "./keyboardNav.js";
import {joinLinkFilters} from "./linkFilter.js";
import {registerLink} from "./linkGroup.js";
import {onDataPollingIntervalSet} from "./vizDataPolling.js";
import type Viz from "./Viz.js";
import type {VizInstance} from "./vizTypes.js";

/** A falsy value (no color) is stored as given, a key string read from each datum. */
export const optionalAccessor = (value: unknown): unknown =>
  !value || typeof value === "function"
    ? value
    : fieldAccessor(value as string);

/** `optionalAccessor`, except that two keys or accessors make a bivariate accessor (see `colorScaleBivariate.ts`). */
export const colorScaleAccessor = (value: unknown): unknown =>
  isBivariateSetting(value)
    ? bivariateAccessor(value)
    : optionalAccessor(value);

/**
    The config keys every chart has, as generated accessors (`viz.<key>(value)`
    sets, `viz.<key>()` gets): stored as given, wrapped as a constant
    (`coerce: "const"`), or deep-merged into the current object
    (`merge: true`). Each key's description and type live on `D3plusConfig`,
    which the docs generator documents them from (keying this map by
    `D3plusConfig` keeps the two in step); defaults are seeded in
    `vizDefaults.ts`.
*/
const fields = {
  aggs: {merge: true},
  ariaHidden: {},
  attribution: {},
  attributionIcon: {},
  attributionStyle: {merge: true},
  backControlClassName: {},
  backControlStyle: {},
  cache: {},
  color: {coerce: optionalAccessor},
  colorOrdinal: {default: false},
  colorScale: {coerce: colorScaleAccessor},
  colorScaleConfig: {merge: true},
  colorScaleMaxSize: {},
  colorScalePadding: {coerce: "const"},
  colorScalePosition: {coerce: "const"},
  controls: {},
  controlsConfig: {merge: true, default: {position: "menu"}},
  dataCutoff: {},
  dataFormat: {},
  dataPollingInterval: {
    onSet: (viz: VizInstance) =>
      onDataPollingIntervalSet(viz as unknown as Viz),
  },
  depth: {},
  detectResize: {},
  detectResizeDelay: {},
  detectVisible: {},
  detectVisibleInterval: {},
  detectVisibleUnload: {},
  discrete: {get: (viz: VizInstance) => vizDiscrete(viz)},
  duration: {},
  filter: {},
  footer: {coerce: "const"},
  footerConfig: {merge: true},
  footerPadding: {coerce: "const"},
  forcedColors: {},
  height: {},
  hiddenColor: {coerce: "const"},
  hiddenOpacity: {coerce: "const"},
  hoverDistance: {default: 20},
  keyboardNav: {
    default: true,
    onSet: (viz: VizInstance, value: unknown) => {
      if (!value) teardownKeyboardNav(viz);
    },
  },
  keyboardNavConfig: {merge: true, default: {padding: 2, strokeWidth: 2}},
  label: {coerce: "const"},
  labelPosition: {coerce: "const", default: "auto"},
  labelSlide: {default: true},
  legend: {coerce: "const"},
  legendConfig: {merge: true},
  legendFilterInvert: {coerce: "const"},
  legendHistory: {default: true},
  legendInset: {},
  legendInsetConfig: {merge: true},
  legendPadding: {coerce: "const"},
  legendPosition: {coerce: "const"},
  legendSort: {},
  legendTarget: {default: false},
  legendTooltip: {merge: true},
  link: {
    onSet: (viz: VizInstance) => {
      registerLink(viz);
      joinLinkFilters(viz);
    },
  },
  loadingHTML: {coerce: "const"},
  loadingMessage: {},
  messageMask: {},
  messageStyle: {merge: true},
  minimap: {},
  minimapClassName: {},
  minimapLabelStyle: {},
  minimapStyle: {},
  minimapViewportStyle: {},
  minimapViewportStyleActive: {},
  noDataHTML: {coerce: "const"},
  noDataMessage: {},
  note: {coerce: "const"},
  noteConfig: {merge: true},
  notePadding: {coerce: "const"},
  pointLabelConfig: {
    merge: true,
    default: {fontMin: 10, fontSize: 11, padding: 3},
  },
  reducedMotion: {},
  responsive: {},
  saveControl: {},
  saveControlClassName: {},
  saveControlConfig: {merge: true},
  saveControlMenuClassName: {},
  saveControlMenuItemStyle: {},
  saveControlMenuItemStyleHover: {},
  saveControlMenuStyle: {},
  saveControlStyle: {},
  saveControlStyleActive: {},
  saveControlStyleHover: {},
  scrollContainer: {},
  search: {},
  searchAccessor: {},
  searchControlClassName: {},
  searchControlStyle: {},
  searchControlStyleActive: {},
  searchControlStyleHover: {},
  selectMode: {},
  selectStyle: {merge: true},
  shape: {coerce: "const"},
  sizeLegend: {coerce: "const"},
  sizeLegendConfig: {merge: true},
  sizeLegendPosition: {},
  sizeRatio: {},
  subtitle: {coerce: "const"},
  subtitleConfig: {merge: true},
  subtitlePadding: {coerce: "const"},
  svgDesc: {},
  svgTitle: {},
  tableView: {},
  tableViewClassName: {},
  tableViewControlClassName: {},
  tableViewControlStyle: {},
  tableViewControlStyleActive: {},
  tableViewControlStyleHover: {},
  tableViewDownload: {},
  tableViewPageSize: {},
  tableViewSort: {},
  theme: {},
  thresholdName: {coerce: "const"},
  timeFilter: {},
  timeInterval: {},
  timeIntervalConfig: {merge: true},
  timeline: {},
  timelineConfig: {merge: true},
  timelinePadding: {coerce: "const"},
  title: {coerce: "const"},
  titleConfig: {merge: true},
  titlePadding: {coerce: "const"},
  tooltip: {coerce: "const"},
  tooltipConfig: {merge: true},
  totalConfig: {merge: true},
  totalFormat: {},
  totalPadding: {coerce: "const"},
  width: {},
  zoom: {},
  zoomBrushHandleSize: {},
  zoomBrushHandleStyle: {},
  zoomBrushSelectionStyle: {},
  zoomControlClassName: {},
  zoomControlIcons: {},
  zoomControls: {},
  zoomControlStyle: {},
  zoomControlStyleActive: {},
  zoomControlStyleHover: {},
  zoomDoubleClick: {},
  zoomDrag: {},
  zoomFactor: {},
  zoomMax: {},
  zoomPadding: {},
  zoomPan: {},
  zoomScroll: {},
} satisfies {[K in keyof D3plusConfig]?: Omit<ConfigField, "key">};

/** The keys of `vizFields`. */
export type VizFieldKey = keyof typeof fields;

export const vizFields: ConfigField[] = Object.entries(fields).map(
  ([key, field]) => ({key, ...field}),
);
