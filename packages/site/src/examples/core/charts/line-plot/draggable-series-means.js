const config = {
  data: (() => {
    const out = [];
    for (let week = 1; week <= 12; week++) {
      out.push({store: "Downtown", week, sales: 60 + ((week * 7) % 11) * 3});
      out.push({store: "Airport", week, sales: 30 + ((week * 5) % 9) * 3});
    }
    return out;
  })(),
  groupBy: "store",
  x: "week",
  y: "sales",
  referenceLines: [
    {
      // One line per store, at its mean; each drags on its own, and
      // `seriesValues` keeps where each was dropped.
      y: "mean",
      perSeries: true,
      draggable: {step: 1},
      dash: true,
    },
  ],
};
