const data = [];
["North", "South", "East", "West", "Central", "Coast"].forEach((region, k) => {
  for (let year = 2014; year <= 2024; year++)
    data.push({
      region,
      year,
      sales: Math.round(
        40 +
          k * 6 +
          (year - 2014) * (k % 3 ? 3 : -1.5) +
          ((year * (k + 3)) % 7) * 3,
      ),
    });
});

const config = {
  data,
  groupBy: "region",
  x: "year",
  y: "sales",
  facet: "region",
  legend: false,
  facetConfig: {context: true},
};
