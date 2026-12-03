// Sales by region and by product, 2024.
const regions = ["North", "South", "East", "West"];
const products = ["Basic", "Plus", "Pro"];
const data = regions.flatMap((region, r) =>
  products.map((product, p) => ({region, product, sales: 20 + r * 6 + p * 11})),
);

const config = {
  title: "Sales, 2024",
  // Only the first chart's entries: the regions.
  legendChart: 0,
  charts: [
    {chart: "Treemap", config: {data, groupBy: "region", sum: "sales"}},
    {
      chart: "BarChart",
      config: {data, groupBy: "product", x: "product", y: "sales"},
    },
  ],
};
