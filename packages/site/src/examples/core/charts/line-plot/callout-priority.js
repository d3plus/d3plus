const data = [];
for (let year = 2000; year <= 2020; year++)
  data.push({
    series: "Exports",
    year,
    value: 50 + Math.sin((year - 2000) / 2.5) * 20 + (year - 2000),
  });
const year = (y, label, priority) => ({
  x: y,
  y: data.find(d => d.year === y).value,
  label,
  priority,
});

const config = {
  data,
  groupBy: "series",
  x: "year",
  y: "value",
  width: 280,
  height: 220,
  legend: false,
  annotations: [
    {
      shape: "Callout",
      maxWidth: 80,
      data: [
        year(2004, "Peak", 3),
        year(2012, "Second peak", 2),
        year(2008, "Trough", 1),
        year(2018, "Always shown"),
        year(2002, "Rising", 0),
        year(2006, "Falling", 0),
        year(2010, "Recovery", 0),
        year(2015, "Slump", 0),
      ],
    },
  ],
};
