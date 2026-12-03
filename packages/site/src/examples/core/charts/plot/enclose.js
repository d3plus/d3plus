const data = [];
[
  ["North", 20, 25],
  ["South", 60, 70],
  ["West", 82, 25],
].forEach(([region, x, y]) => {
  for (let i = 0; i < 8; i++)
    data.push({
      store: `${region} ${i + 1}`,
      region,
      visitors: x + ((i * 37) % 15) - 7 + (region === "South" ? i * 2 : 0),
      revenue: y + ((i * 53) % 13) - 6 + (region === "South" ? i * 1.5 : 0),
    });
});

const config = {
  data,
  groupBy: "store",
  color: "region",
  x: "visitors",
  y: "revenue",
  legend: false,
  annotations: [
    {
      shape: "Enclose",
      filter: d => d.region === "North",
      label: "North (hull)",
    },
    {
      shape: "Enclose",
      filter: d => d.region === "South",
      type: "ellipse",
      label: "South (ellipse)",
      fill: "#2a9d8f",
      stroke: "#2a9d8f",
    },
    {
      shape: "Enclose",
      ids: ["West 1", "West 2", "West 3", "West 4"],
      type: "rect",
      padding: 6,
      fill: "none",
      strokeDasharray: "4 3",
      label: "Four West stores",
    },
  ],
};
