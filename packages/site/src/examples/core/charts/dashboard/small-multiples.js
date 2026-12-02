// Quarterly sales by product in two regions.
const products = ["Basic", "Plus", "Pro"];
const data = ["North", "South"].flatMap((region, r) =>
  products.flatMap((product, p) =>
    ["Q1", "Q2", "Q3", "Q4"].map((quarter, q) => ({
      region,
      product,
      quarter,
      sales: 20 + r * 8 + p * 6 + q * (3 + p),
    })),
  ),
);

const config = {
  title: "Sales by product",
  layoutConfig: {columns: [2, 1]},
  charts: [
    // One panel per region.
    {
      chart: "BarChart",
      config: {
        data,
        groupBy: "product",
        x: "quarter",
        y: "sales",
        facet: "region",
      },
    },
    {chart: "Donut", config: {data, groupBy: "product", value: "sales"}},
  ],
};
