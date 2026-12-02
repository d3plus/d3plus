const config = {
  data: [
    {store: "Store 1", visitors: 4.2, revenue: 48},
    {store: "Store 2", visitors: 5.1, revenue: 61},
    {store: "Store 3", visitors: 6.0, revenue: 66},
    {store: "Store 4", visitors: 6.8, revenue: 79},
    {store: "Store 5", visitors: 7.5, revenue: 84},
    {store: "Store 6", visitors: 8.3, revenue: 97},
    {store: "Store 7", visitors: 9.0, revenue: 112},
    {store: "Store 8", visitors: 9.6, revenue: 108},
    {store: "Store 9", visitors: 10.4, revenue: 121},
    {store: "Store 10", visitors: 11.2, revenue: 126},
  ],
  groupBy: "store",
  x: "visitors",
  y: "revenue",
  legend: false,
  referenceLines: [
    {
      // Kept between 6k and 10k visitors, snapping to every 500.
      x: 8,
      draggable: {min: 6, max: 10, step: 0.5},
      label: value => `${value}k visitors`,
    },
  ],
};
