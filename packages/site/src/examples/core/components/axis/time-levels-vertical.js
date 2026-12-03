const config = {
  data: Array.from({length: 24}, (_, i) => ({
    day: new Date(2024, 0, 20 + i),
    id: "visits",
    visits: 120 + ((i * 37) % 90),
  })),
  discrete: "y",
  groupBy: "id",
  legend: false,
  x: "visits",
  y: "day",
};
