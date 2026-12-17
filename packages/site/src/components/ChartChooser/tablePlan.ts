import {str} from "./code.js";
import type {Plan} from "./code.js";
import type {Traits} from "./traits.js";
import {pickCategory} from "./traits.js";

/** A Table: one row per category, its name beside its value as a bar. */
export function tablePlan(t: Traits): Plan {
  const name = pickCategory(t) ?? t.categories[0];
  const value = `{value: ${str(t.value!.key)}, type: "bar"}`;
  return {
    fields: [
      ["data", "data"],
      ...(name ? ([["groupBy", str(name.key)]] as Plan["fields"]) : []),
      ["columns", name ? `[${str(name.key)}, ${value}]` : `[${value}]`],
    ],
  };
}
