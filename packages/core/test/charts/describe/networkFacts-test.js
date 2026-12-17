import {it} from "vitest";
import assert from "assert";

import {useJsdom} from "~test/jsdom.js";
import {Network} from "../../../index.ts";
import {
  linkEndId,
  networkFacts,
} from "../../../src/charts/describe/networkFacts.ts";

useJsdom();

const nodes = [{id: "a"}, {id: "b"}, {id: "c"}, {id: 7}];
const ids = nodes.map(d => String(d.id));
const idOf = d => String(d.id);

it("linkEndId reads an id, an index, or a node object", () => {
  assert.strictEqual(linkEndId("b", nodes, ids, idOf), "b");
  assert.strictEqual(linkEndId(2, nodes, ids, idOf), "c", "an index");
  assert.strictEqual(linkEndId(7, nodes, ids, idOf), "7", "a numeric id");
  assert.strictEqual(linkEndId(nodes[0], nodes, ids, idOf), "a");
  assert.strictEqual(linkEndId(null, nodes, ids, idOf), undefined);
  assert.strictEqual(linkEndId("z", nodes, ids, idOf), "z");
});

const viz = (extra = {}) => ({
  constructor: Network,
  schema: {
    nodes,
    links: [
      {source: "a", target: "b"},
      {source: "a", target: "c"},
      {source: 0, target: 7},
    ],
  },
  _filteredData: [],
  _id: d => d.id,
  _drawLabel: d => `Node ${d.id}`,
  ...extra,
});

it("networkFacts counts nodes and links and finds the hub", () => {
  assert.deepStrictEqual(networkFacts(viz(), "Network diagram"), {
    type: "Network diagram",
    count: 4,
    unit: "nodes",
    links: 3,
    hub: {label: "Node a", links: 3},
  });
});

it("networkFacts names no hub on a tie, and reads Chord's link fields", () => {
  const tie = viz();
  tie.schema = {
    ...tie.schema,
    links: [{from: "a", to: "b"}],
    linksSource: "from",
    linksTarget: "to",
  };
  const facts = networkFacts(tie, "Chord diagram");
  assert.strictEqual(facts.links, 1);
  assert.strictEqual(facts.hub, undefined);
});

it("networkFacts counts link ends when there are no nodes", () => {
  const facts = networkFacts(
    viz({
      schema: {
        links: [
          {source: "x", target: "y"},
          {source: "y", target: "z"},
        ],
      },
    }),
    "Sankey diagram",
  );
  assert.strictEqual(facts.count, 3);
  assert.strictEqual(
    facts.hub.label,
    "y",
    "an id with no node reads as itself",
  );
});
