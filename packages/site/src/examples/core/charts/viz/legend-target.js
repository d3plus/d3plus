// Revenue for five products, 2019–2024.
const data = [];
["Basic", "Plus", "Pro", "Team", "Enterprise"].forEach((product, p) => {
  for (let year = 2019; year <= 2024; year++)
    data.push({
      product,
      year,
      revenue: 10 + p * 4 + (year - 2019) * (1 + p),
    });
});

const config = {
  data,
  groupBy: "product",
  x: "year",
  y: "revenue",
  stacked: true,
  // The legend draws in the element below the chart.
  legendTarget: "#legend-target-example",
};
