const data = [];
for (const [region, base, step] of [
  ["North", 20, 6],
  ["South", 28, 4],
  ["East", 36, 2],
  ["West", 44, 0],
]) {
  for (const [i, year] of [2021, 2022, 2023, 2024].entries())
    data.push({region, year, sales: base + i * step});
}

const config = {
  data,
  groupBy: "region",
  x: "year",
  y: "sales",
  stacked: true,
  title: "Sales by region",
  // "auto" (the default) follows Windows forced-colors mode; true previews it
  forcedColors: true,
};
