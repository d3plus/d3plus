const data = [];
for (let m = 0; m < 36; m++)
  data.push({
    series: "Sales",
    month: new Date(2021, m, 1),
    sales: 50 + Math.sin(m / 3) * 15 + m,
  });

const config = {
  data,
  groupBy: "series",
  x: "month",
  y: "sales",
  legend: false,
  annotations: [
    {
      shape: "Bracket",
      axis: "x",
      from: "2021-01-01",
      to: "2021-12-01",
      label: "Year one",
    },
    {
      shape: "Bracket",
      axis: "x",
      from: "2021-07-01",
      to: "2022-06-01",
      label: "Fiscal 2022",
      strokeDasharray: "4 2",
    },
    {
      shape: "Bracket",
      axis: "x",
      from: "2023-01-01",
      to: "2023-12-01",
      label: "Year three",
    },
    {
      shape: "Bracket",
      axis: "y",
      from: 60,
      to: 75,
      side: "right",
      label: "Target",
      stroke: "#2a9d8f",
      fontColor: "#2a9d8f",
    },
  ],
};
