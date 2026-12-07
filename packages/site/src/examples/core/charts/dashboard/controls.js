// Revenue and units for six countries in three regions, 2019–2024.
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
    units: 90 - c * 9 + y * 4,
  })),
);

const config = {
  title: "Sales",
  charts: [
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
  controls: [
    {
      // `chartConfig` applies to every chart, over the `y` it sets itself.
      type: "buttons",
      label: "Measure",
      position: "top-left",
      options: [
        {label: "Revenue", config: {chartConfig: {y: "revenue"}}},
        {label: "Units", config: {chartConfig: {y: "units"}}},
      ],
    },
    {
      // A control's filter filters every chart's rows.
      type: "select",
      label: "Region",
      position: "top-left",
      options: [
        {label: "All regions", config: {filter: () => true}},
        ...["Americas", "Europe", "Asia"].map(region => ({
          label: region,
          config: {filter: d => d.region === region},
        })),
      ],
    },
  ],
};
