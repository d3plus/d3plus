const sales = [
  {region: "North", units: 42, price: 18},
  {region: "South", units: 55, price: 14},
  {region: "East", units: 31, price: 22},
  {region: "West", units: 63, price: 12},
  {region: "Central", units: 48, price: 16},
  {region: "Coast", units: 37, price: 20},
];

/** The title for a quota: how many regions meet it. */
const titleFor = quota => {
  const met = sales.filter(d => d.units >= quota).length;
  return `${met} of ${sales.length} regions sell at least ${quota} units`;
};

const config = {
  data: sales,
  groupBy: "region",
  x: "price",
  y: "units",
  legend: false,
  title: titleFor(45),
  referenceLines: [{y: 45, label: "Quota", draggable: {step: 1}}],
  on: {
    // Each move: logged as the line goes.
    "drag.referenceLine": value => console.log("quota", value),
    // Let go: the chart redraws, with the new title.
    "end.referenceLine": function (value) {
      this.title(titleFor(value));
    },
  },
};
