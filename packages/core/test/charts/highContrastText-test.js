import {describe, it} from "vitest";
import assert from "assert";

import {
  highContrastFill,
  highContrastText,
  themeColors,
} from "../../src/charts/viz/highContrastText.ts";
import {resolveTheme} from "../../src/utils/theme.ts";

const host = name => ({_theme: resolveTheme(name), schema: {}});

const text = (key, fill, x = 10, y = 10) => ({
  type: "text",
  key,
  x,
  y,
  lines: [{text: key, x: 0, y: 0, width: 20}],
  font: {family: "sans-serif", size: 10, anchor: "start"},
  paint: {fill},
});

const scene = children => ({
  width: 200,
  height: 100,
  root: {type: "group", key: "viz-root", children},
});

/** Every text node's fill, by key. */
const fills = s => {
  const out = {};
  const walk = n => {
    if (n.type === "text") out[n.key] = n.paint.fill;
    (n.children || []).forEach(walk);
  };
  walk(s.root);
  return out;
};

describe("themeColors", () => {
  it("lists black, white, and every color the theme names", () => {
    const kept = themeColors(resolveTheme("high-contrast"));
    for (const c of ["#000000", "#ffffff", "#767676", "#3d3d3d", "#0047b3"])
      assert.ok(kept.has(c), c);
    assert.ok(!kept.has("#e8590c"));
  });
});

describe("highContrastFill", () => {
  const h = host("high-contrast");
  const kept = themeColors(h._theme);

  it("keeps pure text and the theme's own colors", () => {
    for (const c of ["#000000", "rgb(255, 255, 255)", "#767676", "#0047b3"])
      assert.strictEqual(highContrastFill(h, c, "#ffffff", kept), c);
  });

  it("keeps a gray that clears 7:1, and not one that doesn't", () => {
    assert.strictEqual(
      highContrastFill(h, "rgb(64, 64, 64)", "#ffffff", kept),
      "rgb(64, 64, 64)",
    );
    assert.strictEqual(
      highContrastFill(h, "#888888", "#ffffff", kept),
      "#000000",
    );
  });

  it("turns any other color black or white, whichever contrasts more with the background", () => {
    assert.strictEqual(
      highContrastFill(h, "#e8590c", "#ffffff", kept),
      "#000000",
    );
    assert.strictEqual(
      highContrastFill(h, "#e8590c", "#4059c7", kept),
      "#ffffff",
    );
    assert.strictEqual(
      highContrastFill(h, "#e8590c", "#ea7a11", kept),
      "#000000",
    );
  });

  it("leaves a fill that isn't a plain color", () => {
    assert.strictEqual(highContrastFill(h, "none", "#ffffff", kept), "none");
  });
});

describe("highContrastText", () => {
  it("returns the scene itself outside high contrast", () => {
    const s = scene([text("a", "#e8590c")]);
    for (const name of ["light", "dark"])
      assert.strictEqual(highContrastText(host(name), s), s);
    assert.strictEqual(highContrastText({schema: {}}, s), s);
  });

  it("returns the scene itself when every label already reads", () => {
    const s = scene([text("a", "#000000"), text("b", "rgb(64, 64, 64)")]);
    assert.strictEqual(highContrastText(host("high-contrast"), s), s);
  });

  it("recolors a label on the background with the theme's text", () => {
    for (const [name, ink] of [
      ["high-contrast", "#000000"],
      ["high-contrast-dark", "#ffffff"],
    ]) {
      const s = scene([text("a", "#e8590c")]);
      const out = highContrastText(host(name), s);
      assert.strictEqual(fills(out).a, ink, name);
      assert.strictEqual(s.root.children[0].paint.fill, "#e8590c", "copies");
    }
  });

  it("recolors a label against the shape painted beneath it", () => {
    const bar = {
      type: "rect",
      key: "bar",
      x: 0,
      y: 0,
      width: 50,
      height: 50,
      paint: {fill: "#4059c7"},
    };
    const wedge = {
      type: "path",
      key: "wedge",
      d: "M100,0L150,0L150,50Z",
      paint: {fill: "#ea7a11"},
    };
    const group = {
      type: "group",
      key: "moved",
      transform: {x: 100, y: 50},
      children: [
        {...bar, key: "moved-bar", paint: {fill: "#513382"}},
        text("moved", "#e8590c", 10, 15),
      ],
    };
    const out = highContrastText(
      host("high-contrast"),
      scene([
        bar,
        wedge,
        text("on-bar", "#e8590c", 10, 15),
        // Inside the wedge's box, outside its triangle: on the background.
        text("off-wedge", "#e8590c", 102, 40),
        text("on-wedge", "#e8590c", 125, 10),
        group,
      ]),
    );
    assert.deepStrictEqual(fills(out), {
      "on-bar": "#ffffff",
      "off-wedge": "#000000",
      "on-wedge": "#000000",
      moved: "#ffffff",
    });
  });

  it("ignores shapes painted after the label, and ones that barely show", () => {
    const out = highContrastText(
      host("high-contrast"),
      scene([
        {
          type: "rect",
          key: "faint",
          x: 0,
          y: 0,
          width: 50,
          height: 50,
          paint: {fill: "#000000", fillOpacity: 0.2},
        },
        text("a", "#e8590c", 10, 15),
        {
          type: "rect",
          key: "above",
          x: 0,
          y: 0,
          width: 50,
          height: 50,
          paint: {fill: "#000000"},
        },
      ]),
    );
    assert.strictEqual(fills(out).a, "#000000");
  });
});
