const config = {
  data: [
    {id: "alpha", value: 29},
    {id: "beta", value: 10},
    {id: "gamma", value: 2},
    {id: "delta", value: 29},
    {id: "eta", value: 25},
  ],
  groupBy: "id",
  sum: "value",
  annotations: [
    // A callout that names a tile by `id`.
    {shape: "Callout", data: [{id: "eta", label: "Third: 25"}]},
    // One that picks tiles with a filter, labeled by its own function.
    {
      shape: "Callout",
      filter: d => d.value < 15,
      label: d => `${d.data.id}: under 15`,
    },
    // An enclosure outlines the tiles it names, drawn over them.
    {
      shape: "Enclose",
      ids: ["alpha", "delta"],
      type: "rect",
      padding: 4,
      label: "Tied for first",
      strokeWidth: 2,
    },
  ],
};
