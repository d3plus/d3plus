const data = [];
for (let i = 0; i < 40; i++)
  data.push({
    id: `p${i}`,
    group: i % 3 ? "Steady" : "Volatile",
    growth: ((i * 37) % 21) - 10 + (i % 3) * 0.5,
    margin: ((i * 13) % 17) - 8 + (i % 2) * 0.7,
  });

const config = {
  data,
  groupBy: ["group", "id"],
  label: d => d.id,
  shape: "Circle",
  x: "growth",
  y: "margin",
  xConfig: {crossAt: 0},
  yConfig: {crossAt: 0},
};
