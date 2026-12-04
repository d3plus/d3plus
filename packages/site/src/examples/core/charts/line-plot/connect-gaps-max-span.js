const day = 24 * 60 * 60 * 1000;

// The sensor missed one reading on the 6th and was offline from the 12th to the 15th.
const offline = k => k === 5 || (k >= 11 && k <= 14);

const data = [];
for (let k = 0; k < 21; k++)
  data.push({
    id: "Sensor",
    date: new Date(2024, 4, 1 + k),
    value: offline(k) ? null : Math.round(50 + 10 * Math.sin(k / 3)),
  });

const config = {
  connectGaps: {maxSpan: 2 * day, strokeDasharray: "2 4"},
  data,
  groupBy: "id",
  lineMarkers: true,
  x: "date",
  y: "value",
};
