// Monthly visits by channel.
const channels = ["Search", "Social", "Email", "Direct"];
const months = [
  "2025-01",
  "2025-02",
  "2025-03",
  "2025-04",
  "2025-05",
  "2025-06",
];
const data = channels.flatMap((channel, c) =>
  months.map((month, m) => ({
    channel,
    month,
    visits: 1200 + c * 400 + m * (80 + c * 30),
  })),
);
const june = data.filter(d => d.month === "2025-06");

const config = {
  title: "Visits",
  layoutConfig: {columns: [1, 1], rows: [2, 1]},
  charts: [
    {
      chart: "StackedArea",
      config: {data, groupBy: "channel", x: "month", y: "visits"},
      columnSpan: 2,
    },
    {
      chart: "Donut",
      config: {data: june, groupBy: "channel", value: "visits"},
    },
    {
      chart: "BarChart",
      config: {
        data: june,
        groupBy: "channel",
        x: "visits",
        y: "channel",
        discrete: "y",
      },
    },
  ],
};
