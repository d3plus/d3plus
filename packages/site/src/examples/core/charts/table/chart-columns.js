// Quarterly revenue by product line.
const lines = {
  Hardware: [120, 132, 128, 141, 150, 162, 158, 171],
  Software: [80, 86, 95, 101, 112, 118, 130, 141],
  Services: [64, 62, 66, 63, 61, 65, 67, 66],
};

const config = {
  data: Object.entries(lines).flatMap(([line, values]) =>
    values.map((revenue, q) => ({
      line,
      quarter: `Q${(q % 4) + 1} ${2023 + Math.floor(q / 4)}`,
      q,
      revenue,
    })),
  ),
  groupBy: "line",
  time: "q",
  timeline: false,
  columns: [
    {label: "Product line", value: "line"},
    {label: "Latest", value: "revenue", type: "bar"},
    {
      label: "Revenue by quarter",
      width: 260,
      chart: {
        type: "BarChart",
        config: {
          x: "quarter",
          y: "revenue",
          groupBy: "line",
          shapeConfig: {Bar: {label: false}},
          xConfig: {title: false, labels: [], ticks: []},
          yConfig: {title: false, labels: [], ticks: [], gridSize: 0},
        },
      },
    },
  ],
};
