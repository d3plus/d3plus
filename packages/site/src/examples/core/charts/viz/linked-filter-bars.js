// The same twelve countries as the scatter plot above.
const data = [
  {region: "Americas", country: "Brazil", co2: 2.2},
  {region: "Americas", country: "Chile", co2: 4.4},
  {region: "Americas", country: "Mexico", co2: 3.7},
  {region: "Americas", country: "Peru", co2: 1.8},
  {region: "Europe", country: "France", co2: 4.7},
  {region: "Europe", country: "Germany", co2: 8.1},
  {region: "Europe", country: "Poland", co2: 8.0},
  {region: "Europe", country: "Spain", co2: 5.2},
  {region: "Asia", country: "India", co2: 1.9},
  {region: "Asia", country: "Indonesia", co2: 2.6},
  {region: "Asia", country: "Japan", co2: 8.5},
  {region: "Asia", country: "Vietnam", co2: 3.5},
];

const config = {
  data,
  groupBy: "country",
  color: "region",
  x: "country",
  y: "co2",
  yConfig: {title: "CO₂ per person (tonnes)"},
  title: "Click a country to filter the scatter",
  link: {group: "viz-filter", filter: true, by: "country"},
};
