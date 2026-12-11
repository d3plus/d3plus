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
    {shape: "Callout", data: [{id: "gamma", label: "Smallest: 2"}]},
    // One that picks tiles with a filter, labeled by its own function.
    {
      shape: "Callout",
      filter: d => d.value === 29,
      label: d => `${d.data.id}: tied for first`,
    },
  ],
};
