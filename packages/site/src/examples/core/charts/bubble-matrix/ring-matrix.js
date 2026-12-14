// Illustrative exports by sector, in US$ billions.
const sectors = ["Agriculture", "Chemicals", "Machinery", "Minerals"];
const exports = {
  Brazil: [90, 12, 20, 60],
  Canada: [60, 40, 90, 120],
  Germany: [70, 260, 900, 40],
  Japan: [8, 110, 450, 20],
  Mexico: [40, 25, 320, 30],
};
const growth = {2022: 1, 2023: 1.08, 2024: 1.15};

const config = {
  data: Object.entries(exports).flatMap(([country, values]) =>
    Object.entries(growth).flatMap(([year, g]) =>
      sectors.map((sector, k) => ({
        Country: country,
        Year: year,
        Sector: sector,
        Exports: Math.round(values[k] * g),
      })),
    ),
  ),
  groupBy: ["Country", "Year"],
  glyphBy: "Sector",
  row: "Country",
  column: "Year",
  rowSort: "total",
  shape: "Donut",
  size: "Exports",
};
