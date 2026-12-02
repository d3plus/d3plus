const config = {
  data: [
    {month: "Jan", signups: 120},
    {month: "Feb", signups: 135},
    {month: "Mar", signups: 128},
    {month: "Apr", signups: 162},
    {month: "May", signups: 190},
    {month: "Jun", signups: 214},
    {month: "Jul", signups: 205},
    {month: "Aug", signups: 231},
  ],
  groupBy: "month",
  x: "month",
  y: "signups",
  legend: false,
  referenceLines: [
    // Snaps from month to month; the value it stores is the month.
    {x: "Apr", label: "Launch", draggable: true},
  ],
};
