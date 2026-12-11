import {it} from "vitest";
import assert from "assert";

import {fillPlaceholders, translateLocale} from "@d3plus/locales";
import {
  describeText,
  introSentence,
  rangeSentence,
  trendSentence,
} from "../../../src/charts/describe/describeText.ts";

const t = (key, ...args) => fillPlaceholders(key, args);
const es = (key, ...args) =>
  fillPlaceholders(translateLocale["es-ES"][key] ?? key, args);

const plot = {
  type: "Line chart",
  measure: "Sales",
  by: "Year",
  count: 3,
  unit: "series",
};

it("introSentence states the kind, the measure, and the size", () => {
  assert.strictEqual(
    introSentence(plot, t),
    "Line chart of Sales by Year, with 3 series.",
  );
  assert.strictEqual(
    introSentence({...plot, unit: "items"}, t),
    "Line chart of Sales by Year, with 3 items.",
  );
  assert.strictEqual(
    introSentence({...plot, count: 1}, t),
    "Line chart of Sales by Year.",
  );
  const parts = {type: "Treemap", measure: "sales", count: 4, unit: "items"};
  assert.strictEqual(
    introSentence(parts, t),
    "Treemap of sales, with 4 items.",
  );
  assert.strictEqual(
    introSentence({...parts, count: 1}, t),
    "Treemap of sales.",
  );
  assert.strictEqual(
    introSentence({type: "Chart", count: 7, unit: "items"}, t),
    "Chart with 7 items.",
  );
  assert.strictEqual(
    introSentence({type: "Chart", count: 2, unit: "series"}, t),
    "Chart with 2 series.",
  );
  assert.strictEqual(
    introSentence({type: "Map", count: 0, unit: "items"}, t),
    "Map.",
  );
  assert.strictEqual(
    introSentence(
      {type: "Network diagram", count: 5, unit: "nodes", links: 6},
      t,
    ),
    "Network diagram with 5 nodes and 6 links.",
  );
});

it("rangeSentence states a range, parts, extremes, or a hub", () => {
  const low = {label: "North, 2020", value: "30"};
  const high = {label: "South, 2024", value: "62"};
  assert.strictEqual(
    rangeSentence({...plot, range: {low, high}}, t),
    "Values range from 30 (North, 2020) to 62 (South, 2024).",
  );
  assert.strictEqual(
    rangeSentence({...plot, parts: {low, high: {...high, share: "40%"}}}, t),
    "The largest is South, 2024 at 62 (40% of the total), and the smallest is North, 2020 at 30.",
  );
  assert.strictEqual(
    rangeSentence({...plot, extremes: {low, high}}, t),
    "The highest is South, 2024 at 62, and the lowest is North, 2020 at 30.",
  );
  assert.strictEqual(
    rangeSentence({...plot, hub: {label: "gamma", links: 4}}, t),
    "The most connected is gamma, with 4 links.",
  );
  assert.strictEqual(rangeSentence(plot, t), undefined);
});

it("trendSentence states a rise, a fall, or a steady line", () => {
  const trend = {from: "10", fromAt: "2020", to: "20", toAt: "2024"};
  assert.strictEqual(
    trendSentence({...plot, trend: {...trend, direction: "rose"}}, t),
    "The total rose from 10 in 2020 to 20 in 2024.",
  );
  assert.strictEqual(
    trendSentence(
      {...plot, trend: {...trend, direction: "fell", subject: "North"}},
      t,
    ),
    "North fell from 10 in 2020 to 20 in 2024.",
  );
  assert.strictEqual(
    trendSentence({...plot, trend: {...trend, direction: "steady"}}, t),
    "The total held steady at about 20 from 2020 to 2024.",
  );
  assert.strictEqual(trendSentence(plot, t), undefined);
});

it("describeText joins up to three sentences, translated", () => {
  const facts = {
    ...plot,
    range: {low: {label: "A", value: "1"}, high: {label: "B", value: "2"}},
    trend: {
      direction: "rose",
      from: "1",
      fromAt: "2020",
      to: "2",
      toAt: "2021",
    },
  };
  assert.strictEqual(
    describeText(facts, t),
    "Line chart of Sales by Year, with 3 series. Values range from 1 (A) to 2 (B). The total rose from 1 in 2020 to 2 in 2021.",
  );
  assert.strictEqual(
    describeText(facts, es),
    "Gráfico de líneas de Sales por Year, con 3 series. Los valores van de 1 (A) a 2 (B). El total subió de 1 en 2020 a 2 en 2021.",
  );
});

it("every description template is translated in every dictionary", () => {
  const keys = [
    "{0} of {1} by {2}, with {3} series.",
    "Values range from {0} ({1}) to {2} ({3}).",
    "{0} held steady at about {1} from {2} to {3}.",
    "The total",
    "Bar chart",
    "Map",
  ];
  for (const [locale, strings] of Object.entries(translateLocale))
    for (const key of keys)
      assert.ok(strings[key], `${locale} translates "${key}"`);
});
