const config = {
  connectGaps: "zero",
  data: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(k => [
    // The pop-up shop only sold in some months: a missing month sold nothing.
    ...([3, 4, 7].includes(k)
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
  lineMarkers: true,
  x: "month",
  y: "sales",
};
