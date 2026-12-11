const data = [
  {category: "Housing", year: 2022, spending: 1840},
  {category: "Housing", year: 2023, spending: 1920},
  {category: "Housing", year: 2024, spending: 2010},
  {category: "Food", year: 2022, spending: 760},
  {category: "Food", year: 2023, spending: 815},
  {category: "Food", year: 2024, spending: 840},
  {category: "Transport", year: 2022, spending: 950},
  {category: "Transport", year: 2023, spending: 990},
  {category: "Transport", year: 2024, spending: 1020},
];

const config = {
  data,
  groupBy: "category",
  x: "year",
  y: "spending",
  title: "Monthly household spending",
  subtitle: "Three largest categories",
  // The note sits above the chart, under the title and subtitle.
  note: "Dollars per month, adjusted for inflation",
  // The footer sits at the very bottom; a function receives the chart's rows.
  footer: rows => `Source: Household Survey (${rows.length} estimates)`,
  footerConfig: {textAnchor: "end"},
};
