const config = {
  groupBy: "id",
  nodes: [
    {id: "alpha", x: 1, y: 1},
    {id: "beta", x: 2, y: 1},
    {id: "gamma", x: 1, y: 2},
    {id: "epsilon", x: 3, y: 2},
    {id: "zeta", x: 2.5, y: 1.5},
    {id: "theta", x: 2, y: 2},
  ],
  links: [
    {source: 0, target: 1},
    {source: 0, target: 2},
    {source: 3, target: 4},
    {source: 3, target: 5},
    {source: 5, target: 0},
  ],
  annotations: [
    // Off the Plot family, a callout names its node by `id`, and its arrow
    // stops at the node's edge.
    {shape: "Callout", data: [{id: "alpha", label: "The hub: three links"}]},
    // An enclosure draws an outline around the nodes it names.
    {shape: "Enclose", ids: ["epsilon", "zeta", "theta"], label: "East side"},
  ],
};
