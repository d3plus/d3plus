const data = [];
for (const [region, base, step] of [
  ["North", 30, 8],
  ["South", 42, 3],
  ["East", 54, -2],
]) {
  for (const [i, year] of [2020, 2021, 2022, 2023].entries())
    data.push({region, year, sales: base + i * step});
}

// With svgDesc unset, this chart describes itself to screen readers:
// "Line chart of Sales by Year, with 3 series. Values range from 30
// (North, 2020) to 54 (North, 2023). The total rose from 126 in 2020 to
// 153 in 2023."
const config = {
  data,
  groupBy: "region",
  x: "year",
  y: "sales",
  title: "Sales over time",
  xConfig: {title: "Year"},
  yConfig: {title: "Sales"},
  locale: "en-US",
};
