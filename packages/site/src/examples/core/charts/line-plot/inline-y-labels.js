const data = [];
["Lisbon", "Oslo"].forEach((city, c) => {
  for (let m = 0; m < 24; m++)
    data.push({
      city,
      date: new Date(2023, m, 1),
      temp: Math.round(
        (c ? 6 : 17) + (c ? 10 : 6) * -Math.cos((m / 12) * 2 * Math.PI),
      ),
    });
});

const config = {
  data,
  groupBy: "city",
  x: "date",
  y: "temp",
  yConfig: {
    tickLabelPosition: "inside",
    tickUnit: {suffix: " °C", position: "top"},
  },
};
