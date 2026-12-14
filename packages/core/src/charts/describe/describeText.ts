/**
    Writes a chart's description facts as up to three translated sentences:
    what the chart shows, its range or extremes, and its trend.

    @module
*/

import type {DescriptionFacts} from "./describeFacts.js";

/** Translates an English template, filling its `{0}`, `{1}`, … with `args`. */
export type Translate = (key: string, ...args: unknown[]) => string;

/**
    The first sentence: the chart's kind, what it measures (the word "value"
    when its measure has no name), and its size.
*/
export function introSentence(f: DescriptionFacts, t: Translate): string {
  const type = t(f.type);
  const many = f.count > 1;
  if (f.unit === "nodes" && f.count)
    return t("{0} with {1} nodes and {2} links.", type, f.count, f.links ?? 0);
  const measure = f.measure === "" ? t("value") : f.measure;
  if (measure && f.by) {
    if (!many) return t("{0} of {1} by {2}.", type, measure, f.by);
    return f.unit === "series"
      ? t("{0} of {1} by {2}, with {3} series.", type, measure, f.by, f.count)
      : t("{0} of {1} by {2}, with {3} items.", type, measure, f.by, f.count);
  }
  if (measure)
    return many
      ? t("{0} of {1}, with {2} items.", type, measure, f.count)
      : t("{0} of {1}.", type, measure);
  if (!many) return t("{0}.", type);
  return f.unit === "series"
    ? t("{0} with {1} series.", type, f.count)
    : t("{0} with {1} items.", type, f.count);
}

/** The second sentence: the range, the largest and smallest part, or the hub. */
export function rangeSentence(
  f: DescriptionFacts,
  t: Translate,
): string | undefined {
  if (f.range) {
    const {low, high} = f.range;
    return t(
      "Values range from {0} ({1}) to {2} ({3}).",
      low.value,
      low.label,
      high.value,
      high.label,
    );
  }
  if (f.parts) {
    const {low, high} = f.parts;
    return t(
      "The largest is {0} at {1} ({2} of the total), and the smallest is {3} at {4}.",
      high.label,
      high.value,
      high.share,
      low.label,
      low.value,
    );
  }
  if (f.extremes) {
    const {low, high} = f.extremes;
    return t(
      "The highest is {0} at {1}, and the lowest is {2} at {3}.",
      high.label,
      high.value,
      low.label,
      low.value,
    );
  }
  if (f.hub)
    return t(
      "The most connected is {0}, with {1} links.",
      f.hub.label,
      f.hub.links,
    );
  return undefined;
}

/** The third sentence: how a time series moved, first period to last. */
export function trendSentence(
  f: DescriptionFacts,
  t: Translate,
): string | undefined {
  const trend = f.trend;
  if (!trend) return undefined;
  const subject = trend.subject || t("The total");
  if (trend.direction === "steady")
    return t(
      "{0} held steady at about {1} from {2} to {3}.",
      subject,
      trend.to,
      trend.fromAt,
      trend.toAt,
    );
  return t(
    trend.direction === "rose"
      ? "{0} rose from {1} in {2} to {3} in {4}."
      : "{0} fell from {1} in {2} to {3} in {4}.",
    subject,
    trend.from,
    trend.fromAt,
    trend.to,
    trend.toAt,
  );
}

/**
    A chart's description: its facts as up to three sentences, each through
    `t` so every language orders its own words, or its intro and "No data
    to display." when it draws nothing.
    @param facts What the description states (see `describeFacts`).
    @param t Translates a template and fills its placeholders.
*/
export function describeText(facts: DescriptionFacts, t: Translate): string {
  return [
    introSentence(facts, t),
    facts.count ? undefined : t("No data to display."),
    rangeSentence(facts, t),
    trendSentence(facts, t),
  ]
    .filter((sentence): sentence is string => Boolean(sentence))
    .reduce(
      // Sentences ending in a full-width stop (。) run on without a space.
      (text, sentence) =>
        !text
          ? sentence
          : /[\u3002\uff01\uff1f]$/.test(text)
            ? text + sentence
            : `${text} ${sentence}`,
      "",
    );
}
