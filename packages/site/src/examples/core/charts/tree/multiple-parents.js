// Two teams share the "Design" and "Data" projects.
const config = {
  data: [
    {division: "Product", team: "Web", project: "Checkout"},
    {division: "Product", team: "Web", project: "Design"},
    {division: "Product", team: "Mobile", project: "Design"},
    {division: "Product", team: "Mobile", project: "Offline"},
    {division: "Platform", team: "Infra", project: "Data"},
    {division: "Platform", team: "Analytics", project: "Data"},
    {division: "Platform", team: "Analytics", project: "Reports"},
  ],
  groupBy: ["division", "team", "project"],
  multiParent: true,
  linkStyle: "spline",
  orient: "vertical",
};
