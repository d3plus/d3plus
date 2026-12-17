import {it} from "vitest";
import assert from "assert";
import {polygonContains} from "d3-polygon";
import {useJsdom} from "~test/jsdom.js";
import {Geomap} from "../../index.ts";
import {
  densifyRing,
  mainRing,
  ringCenterline,
  ringLabelRect,
} from "../../src/charts/Geomap/regionLabelGeometry.ts";
import {
  centerlineFit,
  FEATURE_NAME_KEYS,
  geomapRegionLabels,
  REGION_LABEL_DEFAULTS,
  regionLabelObstacles,
  regionName,
  regionTextShapes,
} from "../../src/charts/Geomap/regionLabels.ts";
import {annotationTextStyle} from "../../src/charts/features/annotationText.ts";

useJsdom();

// Geomap's region labels: straight in the largest rectangle, else along the
// centerline, else hidden.

const near = (a, b, msg, tol = 0.5) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

const rectD = (x, y, w, h) =>
  `M${x},${y}L${x + w},${y}L${x + w},${y + h}L${x},${y + h}Z`;

it("mainRing: the subpath with the largest area", () => {
  const ring = mainRing(`${rectD(0, 0, 5, 5)}${rectD(10, 10, 50, 20)}`);
  assert.ok(ring.some(([x, y]) => x === 60 && y === 30));
  assert.strictEqual(mainRing("M0,0L5,5"), null);
  assert.strictEqual(mainRing(null), null);
});

it("densifyRing: no gap longer than the step", () => {
  const ring = densifyRing(
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
    5,
  );
  assert.strictEqual(ring.length, 8);
  ring.forEach((p, k) => {
    const q = ring[(k + 1) % ring.length];
    assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) <= 5 + 1e-9);
  });
});

it("ringLabelRect: the largest level rectangle of a shape inside the ring", () => {
  const ring = mainRing(rectD(0, 0, 100, 20));
  const rect = ringLabelRect(ring, 3);
  assert.ok(rect.width > 50 && rect.width <= 100, `width ${rect.width}`);
  near(rect.width / rect.height, 3, "its shape", 0.01);
  assert.ok(polygonContains(ring, [rect.cx, rect.cy]));
});

it("ringCenterline: the long axis of a long, thin ring, with its clearance", () => {
  const ring = mainRing(rectD(0, 0, 200, 20));
  const line = ringCenterline(ring);
  assert.ok(line, "a centerline");
  const xs = line.points.map(p => p[0]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 150, "runs the long way");
  // Its ends branch off into the corners; between them it runs down the middle.
  line.points
    .filter(([x]) => x > 20 && x < 180)
    .forEach(([, y]) => near(y, 10, "down the middle", 2));
  const mid = line.radii[Math.floor(line.radii.length / 2)];
  near(mid, 10, "half the ring's width from its edge", 2);
  assert.strictEqual(line.points.length, line.radii.length);
});

it("regionTextShapes: one line, and two for a name of several words", () => {
  const viz = new Geomap();
  const style = annotationTextStyle(viz, key => REGION_LABEL_DEFAULTS[key]);
  const one = regionTextShapes("Chile", style, 2);
  assert.strictEqual(one.length, 1);
  assert.strictEqual(one[0].block.lines.length, 1);
  assert.strictEqual(one[0].width, one[0].block.width + 4);
  const two = regionTextShapes("United States of America", style, 2);
  assert.strictEqual(two.length, 2);
  assert.ok(two[1].block.lines.length > 1);
  assert.ok(two[1].width < two[0].width);
});

it("centerlineFit: the middle stretch, upright and lowered to center the text", () => {
  const line = {
    points: [
      [200, 50],
      [0, 50],
    ],
    radii: [10, 10],
  };
  const fit = centerlineFit(line, p => p, 1, {length: 60, fontSize: 10});
  assert.ok(fit[0][0] < fit[fit.length - 1][0], "reads left to right");
  near(fit[0][0], 70, "starts the text's half length left of the middle");
  near(fit[fit.length - 1][0], 130, "ends the text's half length right");
  near(fit[0][1], 53.5, "the baseline sits below the centerline");
  assert.strictEqual(
    centerlineFit(line, p => p, 1, {length: 190, fontSize: 10}),
    null,
    "too long",
  );
  assert.strictEqual(
    centerlineFit({...line, radii: [3, 3]}, p => p, 1, {
      length: 60,
      fontSize: 10,
    }),
    null,
    "too narrow",
  );
  assert.ok(
    centerlineFit({...line, radii: [3, 3]}, p => [p[0] * 2, p[1] * 2], 2, {
      length: 60,
      fontSize: 10,
    }),
    "fits once zoomed in",
  );
});

/** A Geomap with region paths drawn in its scene, for `geomapRegionLabels`. */
const geomap = config => {
  const viz = new Geomap().config(config);
  viz._drawLabel = d => d.name;
  return viz;
};
const region = (key, d, name, fill = "#1f77b4") => ({
  type: "path",
  key: `geomap-path-${key}`,
  d,
  datum: {id: key, name},
  index: 0,
  paint: {fill},
});
const view = (marks, chain = []) => ({
  key: "",
  marks,
  chain,
  area: {x: 0, y: 0, width: 1000, height: 600},
});

it("geomapRegionLabels: straight inside a wide region, along a thin one, none in a small one", () => {
  const viz = geomap({regionLabels: true});
  const marks = [
    region("wide", rectD(100, 100, 200, 120), "Wideland", "#ffffff"),
    region("thin", "M400,100L700,400L712,388L412,88Z", "Thinland"),
    region("tiny", rectD(800, 100, 8, 8), "Tinyland"),
    {
      ...region("bare", rectD(100, 300, 200, 120), "Bare"),
      datum: {feature: {properties: {name: "Nodataland"}}, id: "bare"},
    },
    {
      ...region("nameless", rectD(400, 450, 200, 120), "Nameless"),
      datum: {feature: {properties: {}}, id: "nameless"},
    },
  ];
  const nodes = geomapRegionLabels(viz, [view(marks)]);
  const text = name => nodes.find(n => n.lines?.[0]?.text === name);
  const wide = text("Wideland");
  assert.ok(wide, "the wide region's name");
  assert.ok(!wide.path, "written straight");
  near(wide.transform.x, 200, "centered across it", 2);
  assert.notStrictEqual(wide.paint.fill, "#ffffff", "contrasts with its fill");
  const thin = nodes.find(n => n.path && n.lines?.[0]?.text === "Thinland");
  assert.ok(thin, "the thin region's name follows its centerline");
  assert.ok(!text("Tinyland"), "too small for its name");
  assert.ok(text("Nodataland"), "a feature without data by its name");
  assert.ok(!text("Bare"), "not by the chart's label");
  assert.ok(!text("Nameless"), "a feature without a name has none");
  assert.ok(nodes.every(n => n.interactive === false));
  assert.strictEqual(wide.datum.id, "wide", "each carries its region's datum");
  assert.strictEqual(thin.datum.id, "thin");
});

it("geomapRegionLabels: off by default, `curved: false` keeps names straight, labels refit on zoom", () => {
  const thin = region("thin", "M400,100L700,400L712,388L412,88Z", "Thinland");
  assert.deepStrictEqual(geomapRegionLabels(geomap({}), [view([thin])]), []);
  const straight = geomap({
    regionLabels: true,
    regionLabelConfig: {curved: false},
  });
  assert.deepStrictEqual(geomapRegionLabels(straight, [view([thin])]), []);
  const small = region("small", rectD(10, 10, 40, 14), "Smallland");
  const viz = geomap({regionLabels: true});
  assert.deepStrictEqual(geomapRegionLabels(viz, [view([small])]), []);
  const zoomed = geomapRegionLabels(viz, [
    view([small], [{x: 0, y: 0, scale: 4}]),
  ]);
  assert.strictEqual(zoomed.length, 1, "fits at four times the size");
  assert.strictEqual(zoomed[0].font.size, 11, "at its own size");
});

it("geomapRegionLabels: regionLabelConfig sets the text, its color and size", () => {
  const viz = geomap({
    regionLabels: true,
    regionLabelConfig: {
      fontColor: "red",
      fontSize: 9,
      label: d => d.name.toUpperCase(),
    },
  });
  const [node] = geomapRegionLabels(viz, [
    view([region("wide", rectD(100, 100, 200, 120), "Wideland")]),
  ]);
  assert.strictEqual(node.lines[0].text, "WIDELAND");
  assert.strictEqual(node.paint.fill, "red");
  assert.strictEqual(node.font.size, 9);
});

it("regionName: the label for a region with data, the feature's name property without", () => {
  const viz = geomap({});
  const named = (datum, extra = {}) => ({
    type: "path",
    key: "geomap-path-x",
    d: "",
    datum,
    index: 0,
    ...extra,
  });
  assert.strictEqual(regionName(viz, named({id: "a", name: "Ay"})), "Ay");
  assert.strictEqual(
    regionName(viz, named({id: "a", name: "Ay"}), d => `${d.id}!`),
    "a!",
  );
  assert.strictEqual(regionName(viz, named({id: "a", name: "  "})), null);
  const feature = properties => named({feature: {properties}, id: "f"});
  assert.strictEqual(regionName(viz, feature({name: "Chile"})), "Chile");
  assert.strictEqual(regionName(viz, feature({NAME: "Ohio"})), "Ohio");
  assert.strictEqual(regionName(viz, feature({Name: "Oslo"})), "Oslo");
  assert.strictEqual(
    regionName(viz, feature({name: "", NAME: "Iowa"})),
    "Iowa",
  );
  assert.strictEqual(regionName(viz, feature({iso: "CL"})), null);
  // A label accessor is called for shapes without data too.
  const seen = [];
  const label = (d, i) => {
    seen.push([d, i]);
    return d.properties ? `${d.properties.iso}-${d.id}` : d.name;
  };
  assert.strictEqual(regionName(viz, feature({iso: "CL"}), label), "CL-f");
  const [d] = seen[0];
  assert.deepStrictEqual(Object.keys(d).sort(), [
    "feature",
    "id",
    "properties",
  ]);
  assert.ok(!("data" in d), "no data row");
  assert.strictEqual(
    regionName(viz, feature({name: "Chile"}), () => ""),
    null,
    "an empty name from the accessor leaves it unnamed",
  );
  assert.strictEqual(
    regionName(viz, feature({name: "Chile"}), d => d.Country.toUpperCase()),
    null,
    "an accessor written for rows that throws leaves it unnamed",
  );
  assert.deepStrictEqual(FEATURE_NAME_KEYS, ["name", "NAME", "Name"]);
});

it("regionLabelObstacles / geomapRegionLabels: names under inset chrome hide", () => {
  const viz = geomap({regionLabels: true});
  assert.deepStrictEqual(regionLabelObstacles(viz), []);
  const marks = [
    region("wide", rectD(100, 100, 200, 120), "Wideland"),
    region("thin", "M400,100L700,400L712,388L412,88Z", "Thinland"),
  ];
  const all = geomapRegionLabels(viz, [view(marks)]);
  assert.strictEqual(all.length, 2);
  // An inset colorScale over the wide region's middle, then over the thin one.
  viz._insetPlacement = {
    key: "colorScale",
    x: 180,
    y: 140,
    width: 60,
    height: 40,
  };
  assert.deepStrictEqual(regionLabelObstacles(viz), [
    {x: 180, y: 140, width: 60, height: 40},
  ]);
  const covered = geomapRegionLabels(viz, [view(marks)]);
  assert.deepStrictEqual(
    covered.map(n => n.lines[0].text),
    ["Thinland"],
    "the covered name hides",
  );
  viz._insetPlacement = {key: "legend", x: 500, y: 180, width: 80, height: 80};
  const curved = geomapRegionLabels(viz, [view(marks)]);
  assert.deepStrictEqual(
    curved.map(n => n.lines[0].text),
    ["Wideland"],
    "a curved name under a legend hides",
  );
});
