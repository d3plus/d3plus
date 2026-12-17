// Which module imports which: auth → store closes a cycle, and app → utils
// skips three layers.
const imports = [
  ["app", "router"],
  ["app", "store"],
  ["app", "ui"],
  ["router", "auth"],
  ["store", "api"],
  ["store", "cache"],
  ["ui", "icons"],
  ["ui", "store"],
  ["api", "http"],
  ["auth", "http"],
  ["auth", "store"],
  ["cache", "db"],
  ["http", "logger"],
  ["db", "logger"],
  ["app", "utils"],
  ["icons", "utils"],
];

const config = {
  links: imports.map(([source, target]) => ({source, target})),
  layout: "hierarchical",
  layoutDirection: "down",
  linkStyle: "spline",
  arrows: true,
};
