const data = [];
["North", "South"].forEach((region, r) => {
  for (let week = 1; week <= 26; week++)
    data.push({
      region,
      week,
      orders: Math.round(
        120 + r * 40 + 30 * Math.sin((week + r * 4) / 4) + ((week * 17) % 23),
      ),
    });
});

const config = {
  data,
  groupBy: "region",
  shape: "Line",
  x: "week",
  y: "orders",
  marginals: {y: "rug"},
  marginalConfig: {rug: {size: 12, strokeOpacity: 0.5}},
};
