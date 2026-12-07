// GDP (billions) and population (millions) for nine countries.
const data = [
  {region: "Americas", country: "Brazil", gdp: 2170, population: 216},
  {region: "Americas", country: "Canada", gdp: 2140, population: 40},
  {region: "Americas", country: "Mexico", gdp: 1790, population: 128},
  {region: "Europe", country: "France", gdp: 3030, population: 68},
  {region: "Europe", country: "Germany", gdp: 4460, population: 84},
  {region: "Europe", country: "Spain", gdp: 1580, population: 48},
  {region: "Asia", country: "India", gdp: 3550, population: 1430},
  {region: "Asia", country: "Japan", gdp: 4210, population: 124},
  {region: "Asia", country: "Korea", gdp: 1710, population: 52},
];

const config = {
  data,
  groupBy: "country",
  color: "region",
  x: "country",
  y: "gdp",
  discrete: "x",
  controls: [
    {
      type: "buttons",
      label: "Measure",
      position: "top-right",
      options: [
        {label: "GDP", config: {y: "gdp", yConfig: {title: "GDP (billions)"}}},
        {
          label: "Population",
          config: {y: "population", yConfig: {title: "Population (millions)"}},
        },
      ],
    },
  ],
};
