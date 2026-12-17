// Thirty items with a score each.
const config = {
  data: Array.from({length: 30}, (_, i) => ({
    item: `Item ${String(i + 1).padStart(2, "0")}`,
    score: Math.round(50 + 45 * Math.sin(i * 1.7)),
    weight: Math.round(10 + 9 * Math.cos(i * 0.9)),
  })),
  groupBy: "item",
  rowHeight: 28,
  columns: [
    {label: "Item", value: "item"},
    {label: "Score", value: "score", type: "bar"},
    {label: "Weight", value: "weight", type: "number", sort: false},
  ],
  tableSort: {column: "Score", direction: "desc"},
};
