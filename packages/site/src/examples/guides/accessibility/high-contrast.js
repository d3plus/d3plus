const data = [];
for (const [region, base, step] of [
  ["North", 20, 6],
  ["South", 28, 4],
  ["East", 36, 2],
]) {
  for (const [i, year] of [2021, 2022, 2023, 2024].entries())
    data.push({region, year, sales: base + i * step});
}

const config = {
  data,
  groupBy: "region",
  x: "year",
  y: "sales",
  title: "Sales over time",
  // "auto" (the default) turns high contrast when the viewer asks for more
  // contrast; "high-contrast" and "high-contrast-dark" always are
  theme: "high-contrast-dark",
};
