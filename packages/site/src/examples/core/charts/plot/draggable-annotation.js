const config = {
  data: [
    {month: 1, team: "Support", backlog: 120},
    {month: 2, team: "Support", backlog: 138},
    {month: 3, team: "Support", backlog: 131},
    {month: 4, team: "Support", backlog: 112},
    {month: 5, team: "Support", backlog: 96},
    {month: 6, team: "Support", backlog: 104},
    {month: 7, team: "Support", backlog: 88},
    {month: 8, team: "Support", backlog: 79},
  ],
  groupBy: "team",
  x: "month",
  y: "backlog",
  legend: false,
  annotations: [
    {
      shape: "ReferenceLine",
      x: 4,
      label: "New process",
      draggable: {step: 1},
    },
  ],
};
