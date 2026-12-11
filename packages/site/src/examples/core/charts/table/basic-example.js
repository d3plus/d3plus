// Population and area by country.
const config = {
  data: [
    {country: "Brazil", region: "Americas", population: 216.4, area: 8.52},
    {country: "Canada", region: "Americas", population: 38.8, area: 9.98},
    {country: "France", region: "Europe", population: 68.2, area: 0.64},
    {country: "Germany", region: "Europe", population: 84.5, area: 0.36},
    {country: "India", region: "Asia", population: 1428.6, area: 3.29},
    {country: "Japan", region: "Asia", population: 124.5, area: 0.38},
    {country: "Kenya", region: "Africa", population: 55.1, area: 0.58},
  ],
  groupBy: "country",
  columns: [
    {label: "Country", value: "country"},
    {label: "Region", value: "region"},
    {label: "Population (M)", value: "population", type: "bar"},
    {
      label: "Area (M km²)",
      value: "area",
      format: d => d.toFixed(2),
    },
  ],
  tableSort: {column: "Population (M)", direction: "desc"},
};
