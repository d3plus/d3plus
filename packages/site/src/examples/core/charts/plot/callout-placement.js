const data = [];
for (let i = 0; i < 40; i++)
  data.push({
    city: `City ${i + 1}`,
    density: 2 + ((i * 37) % 90),
    income: 30 + ((i * 53) % 70),
  });
const city = (n, label) => {
  const d = data[n - 1];
  return {x: d.density, y: d.income, label};
};

const config = {
  data,
  groupBy: "city",
  x: "density",
  y: "income",
  legend: false,
  annotations: [
    {
      shape: "Callout",
      maxWidth: 110,
      data: [
        city(4, "City 4: dense and well off"),
        city(9, "City 9 leads on income"),
        city(15, "The sparsest city"),
        city(22, "City 22"),
        city(31, "City 31 grew fastest"),
      ],
    },
  ],
};
