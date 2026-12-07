// Monthly visits for four sites.
const data = [];
["News", "Shop", "Blog", "Docs"].forEach((site, s) => {
  for (let month = 1; month <= 12; month++)
    data.push({
      site,
      month,
      visits: Math.round(400 + s * 150 + Math.sin(month / 2 + s) * 120),
      minutes: Math.round(3 + s + Math.cos(month / 3 + s) * 1.5),
    });
});

const config = {
  data,
  groupBy: "site",
  x: "month",
  y: "visits",
  controls: [
    {
      type: "buttons",
      label: "Measure",
      position: "top-right",
      options: [
        {label: "Visits", config: {y: "visits"}},
        {label: "Minutes", config: {y: "minutes"}},
      ],
    },
    {
      type: "slider",
      label: "From month",
      min: 1,
      max: 11,
      config: month => ({filter: d => d.month >= month}),
    },
    {
      type: "select",
      label: "Line",
      options: [
        {
          label: "Straight",
          value: "linear",
          config: {shapeConfig: {Line: {curve: "linear"}}},
        },
        {
          label: "Smooth",
          value: "monotoneX",
          config: {shapeConfig: {Line: {curve: "monotoneX"}}},
        },
      ],
    },
  ],
};
