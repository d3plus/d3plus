// Revenue for six countries in three regions, 2019–2024.
const countries = {
  Brazil: "Americas",
  Mexico: "Americas",
  France: "Europe",
  Germany: "Europe",
  India: "Asia",
  Japan: "Asia",
};
const data = Object.entries(countries).flatMap(([country, region], c) =>
  [2019, 2020, 2021, 2022, 2023, 2024].map((year, y) => ({
    country,
    region,
    year,
    revenue: 20 + c * 6 + y * (c + 2),
  })),
);
const latest = data.filter(d => d.year === 2024);

const config = {
  title: "Revenue",
  layoutConfig: {columns: [1, 1]},
  charts: [
    {
      chart: "Treemap",
      config: {
        data: latest,
        groupBy: ["region", "country"],
        sum: "revenue",
        // A search box, whose matches light up in every chart.
        search: true,
      },
      rowSpan: 2,
    },
    {
      chart: "BarChart",
      config: {
        data: latest,
        groupBy: "country",
        color: "region",
        x: "country",
        y: "revenue",
      },
    },
    {
      chart: "LinePlot",
      config: {
        data,
        groupBy: "country",
        color: "region",
        x: "year",
        y: "revenue",
      },
    },
  ],
};
