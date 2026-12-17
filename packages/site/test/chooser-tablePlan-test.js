import {describe, it} from "vitest";
import assert from "node:assert/strict";

import {profileData} from "../src/components/ChartChooser/columns.ts";
import {parseData} from "../src/components/ChartChooser/parse.ts";
import {chartCode} from "../src/components/ChartChooser/plans.ts";
import {tablePlan} from "../src/components/ChartChooser/tablePlan.ts";
import {analyze} from "../src/components/ChartChooser/traits.ts";
import {evaluate} from "../src/components/Playground/evaluate.ts";

const traits = text => analyze(profileData(parseData(text).rows));

describe("tablePlan", () => {
  const t = traits("country,gdp\nBrazil,449\nCanada,506\nChile,574\n");

  it("groups by the category and draws the value as a bar", () => {
    const fields = Object.fromEntries(tablePlan(t).fields);
    assert.equal(fields.data, "data");
    assert.equal(fields.groupBy, '"country"');
    assert.equal(fields.columns, '["country", {value: "gdp", type: "bar"}]');
  });

  it("writes code the playground runs", () => {
    const result = evaluate(chartCode("Table", t));
    assert.equal(result.error, undefined);
    assert.deepEqual(result.config.columns, [
      "country",
      {value: "gdp", type: "bar"},
    ]);
  });
});
