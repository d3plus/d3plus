// Six months of three metrics.
const months = [
  "2025-01",
  "2025-02",
  "2025-03",
  "2025-04",
  "2025-05",
  "2025-06",
];
const series = {
  Revenue: [182, 186, 191, 188, 197, 204],
  Orders: [2410, 2380, 2460, 2520, 2490, 2610],
  Visitors: [61, 64, 66, 63, 68, 71],
};
const data = Object.entries(series).flatMap(([metric, values]) =>
  values.map((value, i) => ({metric, month: months[i], value})),
);

const config = {
  title: "June at a glance",
  // Each chart names its own metric, so no legend is needed.
  legend: false,
  layoutConfig: {columns: 2, rows: [1, 2]},
  charts: [
    {
      chart: "KPI",
      config: {data, groupBy: "metric", time: "month"},
      columnSpan: 2,
    },
    {
      chart: "LinePlot",
      config: {
        data: data.filter(d => d.metric === "Revenue"),
        groupBy: "metric",
        x: "month",
        y: "value",
        title: "Revenue",
      },
    },
    {
      chart: "BarChart",
      config: {
        data: data.filter(d => d.metric === "Orders"),
        groupBy: "metric",
        x: "month",
        y: "value",
        title: "Orders",
      },
    },
  ],
};
