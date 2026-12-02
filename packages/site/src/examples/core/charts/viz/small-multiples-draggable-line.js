const config = {
  data: (() => {
    const out = [];
    ["North", "South", "East", "West"].forEach((region, k) => {
      for (let year = 2018; year <= 2024; year++)
        out.push({
          region,
          year,
          sales: 30 + k * 8 + ((year * (k + 3)) % 7) * 5,
        });
    });
    return out;
  })(),
  groupBy: "region",
  x: "year",
  y: "sales",
  facet: "region",
  legend: false,
  // One line for every panel: dragged in any of them, it moves in all,
  // and each line changes color where it crosses it.
  referenceLines: [{y: 50, id: "goal", label: "Goal", draggable: {step: 1}}],
  valueColors: {values: "goal"},
};
