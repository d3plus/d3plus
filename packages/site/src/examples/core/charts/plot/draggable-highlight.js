const config = {
  data: [
    {city: "Austin", rent: 1650, growth: 4.1},
    {city: "Boise", rent: 1380, growth: 6.2},
    {city: "Chicago", rent: 1890, growth: 2.3},
    {city: "Denver", rent: 1940, growth: 3.4},
    {city: "El Paso", rent: 1120, growth: 5.6},
    {city: "Fresno", rent: 1450, growth: 1.8},
    {city: "Miami", rent: 2620, growth: 7.4},
    {city: "Omaha", rent: 1210, growth: 2.9},
    {city: "Phoenix", rent: 1710, growth: 5.1},
    {city: "Raleigh", rent: 1580, growth: 3.9},
    {city: "Seattle", rent: 2480, growth: 2.1},
    {city: "Tampa", rent: 2050, growth: 6.8},
  ],
  groupBy: "city",
  x: "rent",
  y: "growth",
  legend: false,
  referenceLines: [
    {
      y: 4,
      draggable: {step: 0.1},
      highlight: "above",
      label: value => `Growth over ${value}%`,
    },
  ],
};
