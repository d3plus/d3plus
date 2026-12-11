// Monthly sales at each store, by region.
const stores = {
  North: [
    [42, 45, 47, 51, 55, 58],
    [30, 29, 33, 35, 34, 38],
    [18, 20, 21, 25, 24, 27],
  ],
  South: [
    [61, 58, 55, 57, 52, 50],
    [44, 46, 41, 40, 39, 37],
  ],
  East: [
    [25, 28, 34, 39, 45, 52],
    [33, 35, 36, 41, 47, 50],
    [12, 15, 15, 18, 22, 26],
  ],
  West: [
    [50, 51, 49, 52, 53, 55],
    [47, 45, 48, 50, 49, 51],
  ],
};

const config = {
  data: Object.entries(stores).flatMap(([region, list]) =>
    list.flatMap((sales, s) =>
      sales.map((value, month) => ({
        region,
        store: `${region} ${s + 1}`,
        month: month + 1,
        sales: value,
      })),
    ),
  ),
  groupBy: "region",
  time: "month",
  timeline: false,
  columns: [
    {label: "Region", value: "region"},
    {label: "Sales", value: "sales", type: "number"},
    {label: "Six months", value: "sales", type: "sparkline", sparkline: "line"},
    {
      label: "Stores this month",
      value: "sales",
      type: "distribution",
      distribution: "box",
    },
  ],
};
