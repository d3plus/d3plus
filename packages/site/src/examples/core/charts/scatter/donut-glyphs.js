// Illustrative trade by sector, in US$ billions.
const sectors = ["Agriculture", "Chemicals", "Machinery", "Minerals"];
const countries = {
  Australia: {exports: [40, 6, 8, 180], imports: [12, 30, 90, 20]},
  Brazil: {exports: [95, 12, 20, 60], imports: [10, 45, 70, 30]},
  Canada: {exports: [60, 40, 90, 120], imports: [40, 60, 200, 50]},
  Chile: {exports: [20, 6, 2, 55], imports: [8, 12, 30, 15]},
  Germany: {exports: [70, 260, 900, 40], imports: [90, 200, 500, 140]},
  India: {exports: [50, 70, 60, 40], imports: [40, 90, 180, 220]},
  Japan: {exports: [8, 110, 450, 20], imports: [70, 120, 220, 260]},
  Mexico: {exports: [40, 25, 320, 30], imports: [35, 70, 280, 45]},
};

const config = {
  // A row per country and sector, each repeating its country's totals.
  data: Object.entries(countries).flatMap(([country, trade]) =>
    sectors.map((sector, k) => ({
      Country: country,
      Sector: sector,
      Exports: trade.exports[k],
      "Total Exports": trade.exports.reduce((a, b) => a + b),
      "Total Imports": trade.imports.reduce((a, b) => a + b),
    })),
  ),
  groupBy: "Country",
  glyphBy: "Sector",
  x: "Total Imports",
  y: "Total Exports",
  xConfig: {scale: "log", title: "Imports (US$ billions)"},
  yConfig: {scale: "log", title: "Exports (US$ billions)"},
  shape: "Donut",
  shapeConfig: {Donut: {label: d => d.Country}},
  size: "Exports",
  sizeMin: 8,
  sizeMax: 28,
};
