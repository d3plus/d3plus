const config = {
  data: [
    {rep: "Avery", calls: 42, deals: 9},
    {rep: "Blake", calls: 55, deals: 14},
    {rep: "Casey", calls: 38, deals: 6},
    {rep: "Drew", calls: 61, deals: 17},
    {rep: "Emery", calls: 47, deals: 11},
    {rep: "Finley", calls: 33, deals: 5},
    {rep: "Gray", calls: 58, deals: 12},
    {rep: "Harper", calls: 44, deals: 13},
  ],
  groupBy: "rep",
  x: "calls",
  y: "deals",
  legend: false,
  // Starts at the mean; once dragged it keeps the value it is dropped at.
  referenceLines: [{y: "mean", draggable: {step: 1}, dash: true}],
};
