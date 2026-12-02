const config = {
  data: [
    {month: "Jan", sales: 31},
    {month: "Feb", sales: 48},
    {month: "Mar", sales: 65},
    {month: "Apr", sales: 41},
    {month: "May", sales: 58},
    {month: "Jun", sales: 37},
    {month: "Jul", sales: 52},
    {month: "Aug", sales: 69},
  ],
  groupBy: "month",
  x: "month",
  y: "sales",
  legend: false,
  referenceLines: [
    {
      y: 50,
      id: "target",
      draggable: {step: 1},
      label: value => `Target: ${value}`,
      dash: true,
    },
  ],
  // Bars below the target red, the rest green, following the line.
  valueColors: {values: "target", colors: ["#c92a2a", "#2b8a3e"]},
};
