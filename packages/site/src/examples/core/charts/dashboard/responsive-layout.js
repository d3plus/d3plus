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

const config = {
  title: "Revenue",
  // The height follows the width, two to one.
  sizeRatio: 2,
  layoutConfig: {columns: 2},
  // Narrower than 600 pixels, the charts stack in one column.
  responsive: [
    {maxWidth: 600, config: {layoutConfig: {columns: 1}, sizeRatio: 0.6}},
  ],
  charts: [
    {
      chart: "Treemap",
      config: {
        data: data.filter(d => d.year === 2024),
        groupBy: ["region", "country"],
        sum: "revenue",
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
