const config = {
  data: [
    {day: 1, patient: "A", glucose: 92},
    {day: 2, patient: "A", glucose: 118},
    {day: 3, patient: "A", glucose: 104},
    {day: 4, patient: "A", glucose: 141},
    {day: 5, patient: "A", glucose: 98},
    {day: 6, patient: "A", glucose: 87},
    {day: 7, patient: "A", glucose: 126},
    {day: 8, patient: "A", glucose: 112},
    {day: 9, patient: "A", glucose: 76},
    {day: 10, patient: "A", glucose: 101},
  ],
  groupBy: "patient",
  x: "day",
  y: "glucose",
  legend: false,
  referenceBands: [
    {
      y: [80, 120],
      label: "Target range",
      fill: "#2f9e44",
      draggable: {step: 1},
    },
  ],
};
