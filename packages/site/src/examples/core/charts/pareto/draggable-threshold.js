const config = {
  data: [
    {topic: "Login", tickets: 412},
    {topic: "Billing", tickets: 268},
    {topic: "Shipping", tickets: 190},
    {topic: "Returns", tickets: 121},
    {topic: "Sizing", tickets: 64},
    {topic: "Coupons", tickets: 38},
    {topic: "Gift cards", tickets: 22},
  ],
  groupBy: "topic",
  x: "topic",
  y: "tickets",
  // Dragging the line sets paretoThreshold, in steps of 5%.
  paretoThresholdConfig: {draggable: {step: 0.05}},
};
