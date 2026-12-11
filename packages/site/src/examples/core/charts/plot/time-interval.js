// Two years of daily sales for three stores.
const data = [];
const start = Date.UTC(2023, 0, 1);
["North", "South", "East"].forEach((store, s) => {
  for (let day = 0; day < 730; day++)
    data.push({
      store,
      date: new Date(start + day * 864e5).toISOString().slice(0, 10),
      sales: Math.round(
        20 + s * 8 + Math.sin((day / 365) * Math.PI * 2 + s) * 8 + (day % 7),
      ),
    });
});

const config = {
  data,
  groupBy: "store",
  time: "date",
  x: "date",
  y: "sales",
  timeline: false,
  timeInterval: "month",
  timeIntervalConfig: {position: "top-left"},
};
