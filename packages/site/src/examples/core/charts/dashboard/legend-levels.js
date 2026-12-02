// Revenue for six countries in three regions, 2024.
const countries = {
  Brazil: "Americas",
  Mexico: "Americas",
  France: "Europe",
  Germany: "Europe",
  India: "Asia",
  Japan: "Asia",
};
const data = Object.entries(countries).map(([country, region], c) => ({
  country,
  region,
  revenue: 40 + c * 9,
}));

const config = {
  title: "Revenue, 2024",
  charts: [
    // Grouped by region…
    {chart: "Pie", config: {data, groupBy: "region", value: "revenue"}},
    // …and by country, colored by region: one legend entry per region.
    {
      chart: "BarChart",
      config: {
        data,
        groupBy: "country",
        color: "region",
        x: "country",
        y: "revenue",
      },
    },
  ],
};
