const countries = ["Brazil", "China", "Germany", "India", "Kenya", "Peru"];
const data = countries.flatMap((country, c) =>
  [2018, 2019, 2020, 2021, 2022, 2023].map((year, t) => ({
    country,
    year,
    value: Math.round(30 + c * 12 + t * (c % 2 ? 5 : -3) + 6 * Math.sin(t + c)),
  })),
);

const config = {
  data,
  groupBy: "country",
  sum: "value",
  threshold: 0.12,
  time: "year",
};
