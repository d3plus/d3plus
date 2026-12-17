/**
    Tree — d3-hierarchy tidy tree.

    Implementation files in this folder:
      - `applyLayout.ts` — tree layout + label measure + link descriptors.
      - `emit.ts` — Path (links) + per-shape-type scene nodes.
*/

import {tree} from "d3-hierarchy";

import type {DataPoint} from "@d3plus/data";

import constant from "../../utils/constant.js";
import {depthOf} from "../features/depthKey.js";
import {legendLabel} from "../features/legendLabel.js";
import type {DataDrivenChartDefinition} from "../definition/ChartDefinition.js";
import {makeChart} from "../definition/makeChart.js";
import type {VizInstance} from "../viz/vizTypes.js";
import type Viz from "../viz/Viz.js";

import {applyTreeLayout} from "./applyLayout.js";
import {treeEmit} from "./emit.js";
import {nodeLabel} from "./nodeLabel.js";
import {sceneInsetRegion} from "../pipeline/insetPlacement.js";
import {backgroundInk} from "../viz/backgroundInk.js";
import {optionalAccessor} from "../viz/vizFields.js";

export const treeDef: DataDrivenChartDefinition = {
  name: "Tree",

  layoutStage: applyTreeLayout,
  emit: treeEmit,
  insetRegion: sceneInsetRegion,

  // A node's `groupBy` level, from the hierarchy depth applyTreeLayout stamps
  // onto its row.
  shapeDepth: (_viz: VizInstance, d: DataPoint) => {
    const depth = depthOf(d);
    return depth === undefined ? undefined : depth - 1;
  },

  ctx: {
    tree: tree(),
    previousShapes: [],
  },

  fields: [
    /**
        The orientation of the whole tree: `"vertical"` (top to bottom),
        `"horizontal"` (left to right), or `"radial"` (around a circle, the
        root at the center and the leaves around the edge, with links
        curving outward and labels turned along their spokes; `RadialTree`
        draws this).
        @type {"vertical" | "horizontal" | "radial"}
    */
    {key: "orient", default: "vertical"},
    /**
        Sets how far each node sits from the root by a value instead of by
        its depth: its height above the leaves, such as the distance at
        which a hierarchical clustering merged its children. The root sits
        at the tallest height and nodes of height 0 at the far edge, so the
        leaves line up there as in a cluster dendrogram, spaced evenly in
        order. A key in the data, or an accessor function receiving the
        node's row (a branch's merged row), its index, and `{id, level,
        leaf}`: its `groupBy` value at its own level, that level (0 for the
        top), and whether it is drawn without children. A node with no
        number is 0 when it is a leaf, and as tall as its tallest child
        otherwise. Defaults to none, which spaces the levels evenly.
        @type {string | function}
    */
    {key: "nodeHeight", coerce: optionalAccessor},
    /**
        Draws a node that sits under more than one parent once, with a link
        from each parent: the same `groupBy` value at the same level in
        rows with different parents (one row per parent), its rows merged
        as `aggs` sets. While any node is shared, the levels are laid out
        in layers that keep the links crossing as little as they can, the
        layered layout of Network's `layout: "hierarchical"`
        (`"vertical"` runs down, `"horizontal"` runs right), each link
        drawn as `linkStyle` sets. Not used by `"radial"`. Defaults to `false`,
        which draws the value once under each parent.
    */
    {key: "multiParent", default: false, coerce: v => v === true},
    /**
        How links are drawn when `orient` is `"vertical"` or
        `"horizontal"`. `"spline"` (the default) draws each link as an
        S-curve that leaves its parent and meets its child square to their
        levels. `"orthogonal"` routes them like an org chart's: straight
        out of the parent, across between the levels on rounded corners,
        and straight into the child, a parent's links sharing one stem
        and, with `multiParent`, a child's parents joining one stem into
        it. `"step"` routes them the same way on square corners, its
        tracks packed closer. Routed
        links run through the labels on their stems, which draw over a
        halo of the background. `"straight"` draws a straight line from
        parent to child. The `"radial"` orient ignores it.
        @type {"spline" | "orthogonal" | "step" | "straight"}
    */
    {key: "linkStyle", default: "spline"},
    /**
        The [separation](https://github.com/d3/d3-hierarchy#tree_separation) between
        neighboring nodes: a function of two nodes `a` and `b` that returns their
        relative spacing. The nodes are usually siblings, but may be more distant
        relatives placed side by side. Defaults to `1` for siblings and `2` for
        other neighbors.
    */
    {
      key: "separation",
      default: (a: {parent: unknown}, b: {parent: unknown}) =>
        a.parent === b.parent ? 1 : 2,
    },
    {key: "shape", default: constant("Circle"), coerce: "const"},
    {
      key: "shapeConfig",
      merge: true,
      factory: (viz: VizInstance) => ({
        ariaLabel: (d: DataPoint, i: number) => nodeLabel(viz, d, i),
        labelConfig: {
          fontColor: () => backgroundInk(viz),
        },
        Path: {
          fill: "none",
          stroke: () => viz.schema.colorDefaults.missing,
          strokeWidth: 2,
        },
        r: constant(7),
        width: constant(12),
        height: constant(12),
      }),
    },
    {
      key: "tooltipConfig",
      merge: true,
      factory: (viz: VizInstance) => ({
        title: (d: DataPoint, i: number) => nodeLabel(viz, d, i),
      }),
    },
    {
      key: "legendTooltip",
      merge: true,
      factory: (viz: VizInstance) => ({
        title: legendLabel.bind(viz as unknown as Viz),
      }),
    },
  ],
};

/**
    Uses d3's tree layout to create a tidy tree chart based on an array of data.
*/
export default makeChart(treeDef);
