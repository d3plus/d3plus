// Twelve countries: their income against life expectancy.
const data = [
  {
    region: "Americas",
    country: "Brazil",
    income: 14,
    life: 76,
    population: 214,
  },
  {region: "Americas", country: "Chile", income: 25, life: 80, population: 19},
  {
    region: "Americas",
    country: "Mexico",
    income: 19,
    life: 75,
    population: 127,
  },
  {region: "Americas", country: "Peru", income: 13, life: 77, population: 33},
  {region: "Europe", country: "France", income: 46, life: 82, population: 68},
  {region: "Europe", country: "Germany", income: 54, life: 81, population: 83},
  {region: "Europe", country: "Poland", income: 35, life: 77, population: 38},
  {region: "Europe", country: "Spain", income: 40, life: 83, population: 48},
  {region: "Asia", country: "India", income: 7, life: 70, population: 1408},
  {region: "Asia", country: "Indonesia", income: 12, life: 68, population: 274},
  {region: "Asia", country: "Japan", income: 42, life: 84, population: 125},
  {region: "Asia", country: "Vietnam", income: 11, life: 74, population: 98},
];

const config = {
  data,
  groupBy: ["region", "country"],
  x: "income",
  y: "life",
  xConfig: {title: "Income per person ($k)"},
  yConfig: {title: "Life expectancy"},
  size: "population",
  selectMode: "lasso",
  title: "Lasso countries to filter the bars",
  link: {group: "viz-filter", filter: true, by: "country"},
};
