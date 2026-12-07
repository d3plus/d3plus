// GDP (billions) for nine countries in three regions.
const data = [
  {region: "Americas", country: "Brazil", gdp: 2170},
  {region: "Americas", country: "Canada", gdp: 2140},
  {region: "Americas", country: "Mexico", gdp: 1790},
  {region: "Europe", country: "France", gdp: 3030},
  {region: "Europe", country: "Germany", gdp: 4460},
  {region: "Europe", country: "Spain", gdp: 1580},
  {region: "Asia", country: "India", gdp: 3550},
  {region: "Asia", country: "Japan", gdp: 4210},
  {region: "Asia", country: "Korea", gdp: 1710},
];

const config = {
  data,
  groupBy: ["region", "country"],
  sum: "gdp",
  // In the "More Controls" (⋯) menu, the default place for controls.
  controls: [
    {
      type: "select",
      label: "Region",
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
