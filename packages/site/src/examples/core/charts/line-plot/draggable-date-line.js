const config = {
  data: (() => {
    const out = [];
    for (let m = 0; m < 24; m++)
      out.push({
        id: "Subscribers",
        date: Date.UTC(2023, m, 1),
        value: 1200 + m * 85 + ((m * 7) % 5) * 60,
      });
    return out;
  })(),
  groupBy: "id",
  x: "date",
  time: "date",
  timeline: false,
  xConfig: {utc: true},
  y: "value",
  legend: false,
  referenceLines: [
    {
      // Labeled with its date as it moves, kept inside 2024.
      x: Date.UTC(2024, 2, 1),
      draggable: {min: Date.UTC(2024, 0, 1), max: Date.UTC(2024, 11, 31)},
    },
  ],
};
