// Downloads of twelve packages.
const data = [
  {id: "d3plus-core", downloads: 412},
  {id: "d3plus-text", downloads: 388},
  {id: "d3plus-color", downloads: 361},
  {id: "d3plus-format", downloads: 344},
  {id: "d3plus-data", downloads: 302},
  {id: "d3plus-dom", downloads: 291},
  {id: "d3-scale", downloads: 950},
  {id: "d3-shape", downloads: 870},
  {id: "d3-selection", downloads: 910},
  {id: "d3-array", downloads: 990},
  {id: "react", downloads: 1400},
  {id: "react-dom", downloads: 1320},
];

const config = {
  data,
  groupBy: "id",
  sum: "downloads",
  controls: [
    {
      type: "text",
      label: "Package",
      position: "top-left",
      placeholder: "Filter…",
      config: text => ({
        filter: d => d.id.includes(text.trim().toLowerCase()),
      }),
    },
  ],
};
