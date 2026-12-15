// Illustrative survey: how strongly each city's residents rate each pastime.
const interests = [
  "Hiking",
  "Skiing",
  "Surfing",
  "Theater",
  "Opera",
  "Museums",
];
const cities = {
  Boulder: [9, 8, 1, 4, 2, 4],
  "San Diego": [6, 2, 9, 4, 3, 4],
  Vienna: [4, 5, 0, 9, 9, 8],
  Denver: [8, 9, 1, 5, 3, 5],
  Honolulu: [5, 0, 10, 3, 1, 3],
  Milan: [3, 6, 1, 8, 10, 7],
  Aspen: [9, 10, 0, 3, 2, 3],
  "Gold Coast": [4, 0, 9, 4, 1, 3],
  Paris: [3, 4, 1, 9, 8, 10],
};

const config = {
  data: Object.entries(cities).flatMap(([city, scores]) =>
    interests.map((interest, k) => ({
      City: city,
      Interest: interest,
      Score: scores[k],
    })),
  ),
  groupBy: ["City", "Interest"],
  row: "City",
  column: "Interest",
  colorScale: "Score",
  rowSort: "cluster",
  columnSort: "cluster",
};
