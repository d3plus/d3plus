// Revenue for four products, 2015–2024.
const data = [];
["Basic", "Plus", "Pro", "Team"].forEach((product, p) => {
  for (let year = 2015; year <= 2024; year++)
    data.push({
      product,
      year,
      revenue: Math.round(20 + p * 8 + (year - 2015) * (2 + p * 1.5)),
    });
});

const config = {
  data,
  groupBy: "product",
  x: "product",
  y: "revenue",
  discrete: "x",
  yConfig: {domain: [0, 100]},
  controls: [
    {
      type: "slider",
      label: "Year",
      position: "top-left",
      min: 2015,
      max: 2024,
      value: 2024,
      config: year => ({filter: d => d.year === year}),
    },
  ],
};
