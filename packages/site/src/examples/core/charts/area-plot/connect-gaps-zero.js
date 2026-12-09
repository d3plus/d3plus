const config = {
  connectGaps: "zero",
  data: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(k => [
    // The pop-up shop opened in February and closed in October, and sold
    // nothing in April, May or August.
    ...(k < 1 || k > 8 || [3, 4, 7].includes(k)
      ? []
      : [
          {
            id: "Pop-up shop",
            month: new Date(2024, k, 1),
            sales: 20 + ((k * 7) % 11),
          },
        ]),
    {id: "Main store", month: new Date(2024, k, 1), sales: 40 + k * 3},
  ]),
  groupBy: "id",
  shapeConfig: {Area: {fillOpacity: 0.5}},
  x: "month",
  y: "sales",
};
