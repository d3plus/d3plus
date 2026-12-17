/**
    Callout cards: the box and text of each callout row, drawn above every
    other annotation (enclosures, brackets, reference lines, connectors)
    and above the chart's marks. A callout row draws its card in its own
    group (see `cardGroup`); once the annotations are laid out,
    `liftCards` takes those groups out of the front annotation groups so
    the chart can draw them last, in one layer. The connectors stay in
    their callout's layer, below every card, and a callout with
    `layer: "back"` stays whole behind the data.
*/
import type {SceneNode} from "@d3plus/render";

type Group = SceneNode & {type: "group"};

/** The key suffix of a callout row's card group. */
export const CARD_SUFFIX = "-callout-card";

/** The key of the layer a chart draws its callout cards in. */
export const CARDS_KEY = "annotation-cards";

/**
    A callout row's card: its box and text, in one inert group.
    @param rowKey The row's key.
    @param children The box and the text.
*/
export function cardGroup(rowKey: string, children: SceneNode[]): Group {
  return {
    type: "group",
    key: `${rowKey}${CARD_SUFFIX}`,
    interactive: false,
    children,
  };
}

/** Whether a node is a callout row's card group. */
export function isCard(node: SceneNode): boolean {
  return node.type === "group" && String(node.key).endsWith(CARD_SUFFIX);
}

/**
    Takes the callout cards out of `nodes` and the groups inside them, in
    place, and returns them in drawing order.
    @param nodes The annotation nodes.
*/
export function liftCards(nodes: SceneNode[]): SceneNode[] {
  const cards: SceneNode[] = [];
  const walk = (list: SceneNode[]): void => {
    for (let i = 0; i < list.length; i++) {
      const node = list[i];
      if (isCard(node)) {
        cards.push(node);
        list.splice(i--, 1);
      } else if (node.type === "group") walk(node.children);
    }
  };
  walk(nodes);
  return cards;
}

/**
    The layer the callout cards draw in, as a list of no nodes or one
    inert group.
    @param cards The cards.
    @param extra Anything else the group carries (a clip).
*/
export function cardsLayer(
  cards: SceneNode[],
  extra: Partial<Group> = {},
): SceneNode[] {
  if (!cards.length) return [];
  return [
    {
      ...extra,
      type: "group",
      key: CARDS_KEY,
      interactive: false,
      children: cards,
    },
  ];
}

/**
    `children` with `nodes` added just below its callout cards layer (the
    one keyed `key`), or at the end when it has none: what a hover adds
    over the marks stays below the cards.
    @param children A chart body's nodes.
    @param nodes The nodes to add.
    @param key The cards layer's key.
*/
export function belowCards(
  children: SceneNode[],
  nodes: SceneNode[],
  key = CARDS_KEY,
): SceneNode[] {
  const at = children.findIndex(n => n.key === key);
  if (at < 0) return [...children, ...nodes];
  return [...children.slice(0, at), ...nodes, ...children.slice(at)];
}
