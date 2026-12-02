const config = {
  data: [
    {task: "Research", start: "2024-03-04", end: "2024-03-15", progress: 1},
    {task: "Design", start: "2024-03-18", end: "2024-04-05", progress: 0.7},
    {task: "Build", start: "2024-03-25", end: "2024-04-26", progress: 0.4},
    {task: "Testing", start: "2024-04-22", end: "2024-05-03", progress: 0},
    {task: "Launch", start: "2024-05-06", end: "2024-05-06"},
  ],
  groupBy: "task",
  today: "2024-04-10",
  // Dragging the line sets `today`, to see the plan as of another day.
  todayConfig: {draggable: true},
};
