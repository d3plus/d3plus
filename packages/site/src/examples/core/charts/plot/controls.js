// Monthly sign-ups and revenue for three plans.
const data = [];
["Basic", "Plus", "Pro"].forEach((plan, p) => {
  for (let month = 1; month <= 12; month++)
    data.push({
      plan,
      month,
      signups: Math.round(120 - p * 30 + month * (4 + p)),
      revenue: Math.round((10 + p * 12) * (1 + month / 10)),
    });
});

const config = {
  data,
  groupBy: "plan",
  x: "month",
  y: "signups",
  shape: "Line",
  controlsConfig: {position: "top-right"},
  controls: [
    {
      type: "buttons",
      label: "Measure",
      options: [
        {label: "Sign-ups", config: {y: "signups"}},
        {label: "Revenue", config: {y: "revenue"}},
      ],
    },
    {
      // Checked plans show; each option's filter keeps its own rows.
      type: "checkbox",
      label: "Plans",
      position: "menu",
      value: ["Basic", "Plus", "Pro"],
      options: ["Basic", "Plus", "Pro"].map(plan => ({
        label: plan,
        config: {filter: d => d.plan === plan},
      })),
    },
  ],
};
