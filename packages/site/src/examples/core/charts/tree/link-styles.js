// An org chart: each team under its division, each person under a team.
const config = {
  data: [
    {division: "Product", team: "Design", person: "Ana"},
    {division: "Product", team: "Design", person: "Ben"},
    {division: "Product", team: "Research", person: "Cleo"},
    {division: "Engineering", team: "Web", person: "Dev"},
    {division: "Engineering", team: "Web", person: "Eli"},
    {division: "Engineering", team: "Web", person: "Fay"},
    {division: "Engineering", team: "Data", person: "Gus"},
  ],
  groupBy: ["division", "team", "person"],
  linkStyle: "orthogonal",
  orient: "vertical",
};
