const countries = ["Brazil", "China", "Germany", "India"];
const data = countries.flatMap((country, c) =>
  [2016, 2017, 2018, 2019, 2020, 2021, 2022].map((year, t) => ({
    country,
    year,
    value: Math.round(30 + c * 10 + t * (c % 2 ? 4 : -2) + 6 * Math.sin(t + c)),
  })),
);

const config = {
  data,
  groupBy: "country",
  x: "country",
  y: "value",
  discrete: "x",
  legend: false,
  tooltipConfig: {
    chart: {
      type: "LinePlot",
      config: {
        groupBy: "country",
        x: "year",
        y: "value",
        xConfig: {title: false},
        yConfig: {title: false},
      },
    },
  },
};
