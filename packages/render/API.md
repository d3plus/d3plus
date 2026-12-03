# @d3plus/render API Reference

| Classes                             | Description                                         |
| ----------------------------------- | --------------------------------------------------- |
| [`CanvasRenderer`](#canvasrenderer) | A Renderer backend that paints a Scene to a Canvas. |
| [`SvgRenderer`](#svgrenderer)       | The pluggable backend contract.                     |
| [`TrailLog`](#traillog)             |                                                     |

| Functions                                               | Description                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`addRingPoints`](#addringpoints)                       | `ring` with `count` more points, spread over its segments by length (the closing segment included), every original point kept in order.                                                                                                                                                                                                                                                                                            |
| [`alignLines`](#alignlines)                             | Places each line of a text block in a box of `boxWidth`, returning the anchor to draw the block with and each line's x.                                                                                                                                                                                                                                                                                                            |
| [`alignRings`](#alignrings)                             | Two rings made ready to tween point by point: the same number of points (see `addRingPoints`), turning the same way, and `b` turned so each of its points starts near its partner in `a`.                                                                                                                                                                                                                                          |
| [`alignShare`](#alignshare)                             | The share of the box a percentage alignment places a line at (`"25%"` is 0.25), clamped to 0–1, or null when the alignment is not a percentage.                                                                                                                                                                                                                                                                                    |
| [`anchorSide`](#anchorside)                             | The physical side a line extends from its x: `start` is the left in left-to-right text and the right in right-to-left text, and `end` the opposite.                                                                                                                                                                                                                                                                                |
| [`applyDeclarativeEvents`](#applydeclarativeevents)     | Declarative event delegation for `HtmlOverlayNode.events`.                                                                                                                                                                                                                                                                                                                                                                         |
| [`arcPath`](#arcpath)                                   | The SVG path `d` for an annular sector (a Pie/Donut wedge, a gauge band, …).                                                                                                                                                                                                                                                                                                                                                       |
| [`areaPath`](#areapath)                                 | Generates an SVG path string for an area node.                                                                                                                                                                                                                                                                                                                                                                                     |
| [`collapse`](#collapse)                                 |                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| [`collapseTo`](#collapseto)                             | Produces the start form of an entering node (or end form of an exiting node) for the drill-morph transition: the node's paint fades from/to 0 opacity, same as collapse, but its geometry collapses to/from an explicit external box instead of its own center — e.g. a Treemap cell entering from the clicked parent's on-screen rect, or a Bar exiting into the reappearing parent's rect.                                       |
| [`commitTrailCatchups`](#committrailcatchups)           | Commit the trailed marks' positions at the intermediate periods a multi-period forward jump skipped, so the trail bends through them instead of drawing one coarse straight segment.                                                                                                                                                                                                                                               |
| [`commitTrailScene`](#committrailscene)                 | Fold every trailed-persist node in a scene into the log (once per draw) at the timeline value `seq`, pruning stale keys.                                                                                                                                                                                                                                                                                                           |
| [`cubicInOut`](#cubicinout)                             | The default easing curve, identical to d3-transition's default (cubic in-out), so Canvas frame interpolation matches SVG transition motion.                                                                                                                                                                                                                                                                                        |
| [`curveFor`](#curvefor)                                 | Resolves a curve name to a d3-shape curve factory, defaulting to linear.                                                                                                                                                                                                                                                                                                                                                           |
| [`diffChildren`](#diffchildren)                         | Matches two sibling node lists by their stable `key`, classifying each into enter/update/exit.                                                                                                                                                                                                                                                                                                                                     |
| [`enterWindowProgress`](#enterwindowprogress)           | An entering node's own progress at the transition's eased progress `t`, given its `NodeBase.enterWindow`: 0 until the window's `start`, rising linearly to 1 at its `end`, and 1 after.                                                                                                                                                                                                                                            |
| [`explicitPathD`](#explicitpathd)                       | A path's `d` with every segment's command written out.                                                                                                                                                                                                                                                                                                                                                                             |
| [`fadeSwapOpacity`](#fadeswapopacity)                   | A `fadeSwap` node's opacity at eased progress `t`, and whether it has taken its new layout yet.                                                                                                                                                                                                                                                                                                                                    |
| [`flattenPath`](#flattenpath)                           | A path's `d` collapsed onto the line where one coordinate equals `at`: every point keeps its other coordinate and moves onto that line, so the result has the same commands and point count as `d` and morphs into it point by point.                                                                                                                                                                                              |
| [`getCanvasBackend`](#getcanvasbackend)                 | The currently-active canvas backend.                                                                                                                                                                                                                                                                                                                                                                                               |
| [`gradientToken`](#gradienttoken)                       | Encodes a SceneGradient as a `gradient:<json>` `Paint.fill` token.                                                                                                                                                                                                                                                                                                                                                                 |
| [`hasCurve`](#hascurve)                                 | Whether `curveFor` knows a curve name (an unknown one draws linear).                                                                                                                                                                                                                                                                                                                                                               |
| [`hitPathText`](#hitpathtext)                           | Whether a point (in the node's local coordinates) falls on a path text's glyphs, with the same loose margin as straight text.                                                                                                                                                                                                                                                                                                      |
| [`imageFit`](#imagefit)                                 | Places an image of `natural` size in `box` per a parsed `preserveAspectRatio`, as the source rectangle (in image pixels) and the destination rectangle (in box units) of a 9-argument `drawImage`: `none` stretches the whole image over the box, `meet` scales it to fit inside the box and aligns it in the leftover space, and `slice` scales it to cover the box and crops the overflow on the sides the alignment leaves out. |
| [`interpolateNode`](#interpolatenode)                   | Builds an interpolator between two nodes of the same type.                                                                                                                                                                                                                                                                                                                                                                         |
| [`interpolatePathD`](#interpolatepathd)                 | Tweens one path's `d` into another's, point by point, ending on `b` as given, or on an empty path when `b` is missing (a shape the projection can't draw).                                                                                                                                                                                                                                                                         |
| [`interpolateScene`](#interpolatescene)                 | Builds a function that returns the interpolated scene at a given time, driving the Canvas backend's requestAnimationFrame loop.                                                                                                                                                                                                                                                                                                    |
| [`interpolateSeries`](#interpolateseries)               | Tweens one series into another by key: a point both hold slides from its old place to its new one, a point only `b` holds grows out of where its nearest shared neighbor was, and a point only `a` holds folds into where its nearest shared neighbor goes.                                                                                                                                                                        |
| [`isFlipEligible`](#isflipeligible)                     | Whether a node is eligible to collapse to/from an explicit `DrawOptions.enterFrom`/`exitTo` box (the drill-morph transition) instead of its own degenerate center.                                                                                                                                                                                                                                                                 |
| [`isPersistTrail`](#ispersisttrail)                     | Whether a node opts into a persistent trail (a positive count or `true`).                                                                                                                                                                                                                                                                                                                                                          |
| [`lineLeft`](#lineleft)                                 | The left edge of a laid-out line, from its x and width and the node's anchor and direction.                                                                                                                                                                                                                                                                                                                                        |
| [`linePath`](#linepath)                                 | Generates an SVG path string for a line node.                                                                                                                                                                                                                                                                                                                                                                                      |
| [`markOverlayHtmlSynced`](#markoverlayhtmlsynced)       | Tells the overlay diff "this element's content already matches `html`" — for a consumer that just mutated an overlay's DOM imperatively (rather than through a scene redraw) and wants the NEXT redraw to recognize that and skip rewriting `innerHTML` over it.                                                                                                                                                                   |
| [`morphPathD`](#morphpathd)                             | Tweens one polygon path's `d` into another's, ending on `b` as given (or on an empty path when `b` is missing).                                                                                                                                                                                                                                                                                                                    |
| [`pairRings`](#pairrings)                               | Pairs the rings of two paths, largest with largest by area.                                                                                                                                                                                                                                                                                                                                                                        |
| [`parseGradient`](#parsegradient)                       | Decodes a `gradient:<json>` token, or returns null if `fill` is not one.                                                                                                                                                                                                                                                                                                                                                           |
| [`parsePreserveAspectRatio`](#parsepreserveaspectratio) | Parses an SVG `preserveAspectRatio` value the way Chromium does: an omitted, empty, or invalid value (including one with SVG 1.1's `defer` keyword) is the initial value, `xMidYMid meet`; an alignment alone implies `meet`; and `none` ignores `slice`.                                                                                                                                                                          |
| [`pathGlyphs`](#pathglyphs)                             | Splits a line into the pieces a path places one by one, in the order they appear from the path's start: single characters (grapheme clusters), or whole words in scripts whose letters join (Arabic, Indic, Thai…).                                                                                                                                                                                                                |
| [`pathRings`](#pathrings)                               | The closed rings of a path drawn with straight lines only (`M`, `L`, `H`, `V` and `Z`, absolute or relative), or null when it draws a curve, an arc, or a subpath left open.                                                                                                                                                                                                                                                       |
| [`pathTextBoxes`](#pathtextboxes)                       | The boxes a path text's glyphs cover, in the node's local coordinates: the line cut into pieces about one font size long, each turned to the path and spanning 0.8em above the baseline to 0.2em below.                                                                                                                                                                                                                            |
| [`patternTileSvg`](#patterntilesvg)                     | Builds standalone SVG markup for one tile of a `pattern:<json>` texture token, plus the tile's pixel dimensions.                                                                                                                                                                                                                                                                                                                   |
| [`persistTrailNode`](#persisttrailnode)                 | Builds a mark's persistent-trail scene node (Canvas backend) at progress `t`.                                                                                                                                                                                                                                                                                                                                                      |
| [`placeGlyphs`](#placeglyphs)                           | Places pieces along a path one after another from `start`, each at the point its midpoint reaches and turned to the path there.                                                                                                                                                                                                                                                                                                    |
| [`pointAtLength`](#pointatlength)                       | The point `distance` along a path and the path's direction there, or null when the distance falls off either end.                                                                                                                                                                                                                                                                                                                  |
| [`resetInjectedBoxes`](#resetinjectedboxes)             | Registers `selectors` with the box-model reset in the document (or shadow root) that holds `node`.                                                                                                                                                                                                                                                                                                                                 |
| [`rotatedBoxBounds`](#rotatedboxbounds)                 | The axis-aligned box around a rotated box's corners.                                                                                                                                                                                                                                                                                                                                                                               |
| [`sameTextLayout`](#sametextlayout)                     | Whether two text nodes draw the same text at the same place and size, along the same path.                                                                                                                                                                                                                                                                                                                                         |
| [`samplePath`](#samplepath)                             | Flattens an SVG path into points no more than `step` apart along its curves, with the distance along the path to each.                                                                                                                                                                                                                                                                                                             |
| [`seriesPath`](#seriespath)                             | The SVG path a series draws: the line through its `top` points, or the area between its `top` and `base` edges, with its curve.                                                                                                                                                                                                                                                                                                    |
| [`setCanvasBackend`](#setcanvasbackend)                 | Install the canvas backend `CanvasRenderer` uses.                                                                                                                                                                                                                                                                                                                                                                                  |
| [`strongDirection`](#strongdirection)                   | The direction of a string's first strongly-directional letter, or null when it has none (digits, punctuation).                                                                                                                                                                                                                                                                                                                     |
| [`textPathD`](#textpathd)                               | The `d` an SVG `<textPath>` follows for a `TextPath`: the path itself, or for `side: "right"` its flattened points in reverse.                                                                                                                                                                                                                                                                                                     |
| [`textPathSamples`](#textpathsamples)                   | The samples text follows for a `TextPath`: the path as drawn, or for `side: "right"` the same path run backwards.                                                                                                                                                                                                                                                                                                                  |
| [`transitionOrder`](#transitionorder)                   | The order to paint a sibling list in while it transitions: the target's nodes in the target's order (so a node entering beneath its siblings, such as a background, stays beneath them), and each exiting node right after the nearest node before it in the previous list that is still drawn, or first when none is.                                                                                                             |
| [`visualOrder`](#visualorder)                           | The left-to-right order the words of a line appear in.                                                                                                                                                                                                                                                                                                                                                                             |

| Variables                 | Description                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------- |
| [`FULL_TURN`](#full-turn) | d3.pie()'s span — a wedge's own startAngle/endAngle are always within [0, FULL_TURN]. |

| Interfaces                                    | Description                                                                                                                                                                                                 |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`AlignedLine`](#alignedline)                 | A placed line: the x to draw it at, its width, and for a justified line each word's x.                                                                                                                      |
| [`AlignLineInput`](#alignlineinput)           | One line to place: its width, and for justified text its words and whether it ends a paragraph.                                                                                                             |
| [`ArcGeometry`](#arcgeometry)                 | The polar parameters a Pie/Donut wedge's `d` was (or should be) built from.                                                                                                                                 |
| [`AreaNode`](#areanode)                       | Fields shared by every scene node.                                                                                                                                                                          |
| [`AriaSpec`](#ariaspec)                       | Accessibility metadata.                                                                                                                                                                                     |
| [`CanvasBackend`](#canvasbackend)             | The canvas surface `CanvasRenderer` paints into.                                                                                                                                                            |
| [`CircleNode`](#circlenode)                   | Fields shared by every scene node.                                                                                                                                                                          |
| [`DrawOptions`](#drawoptions)                 | Per-frame options for a drawScene call.                                                                                                                                                                     |
| [`EnterWindow`](#enterwindow)                 | The share of a transition's eased progress (0–1) an entering node animates over.                                                                                                                            |
| [`FadeSwap`](#fadeswap)                       | The fade-out and fade-in windows of a `TextNode.fadeSwap`, as shares (0–1) of a transition's eased progress.                                                                                                |
| [`FitRect`](#fitrect)                         | An axis-aligned rectangle.                                                                                                                                                                                  |
| [`FlipTransition`](#fliptransition)           | The drill-morph override for one draw: the box entering nodes collapse FROM and/or exiting nodes collapse TO, in place of their own degenerate center.                                                      |
| [`FontSpec`](#fontspec)                       | Resolved font metrics for a TextNode.                                                                                                                                                                       |
| [`GroupDiff`](#groupdiff)                     | The result of matching two child lists by key: nodes to add (enter), nodes present in both (update, as [previous, next] pairs), and nodes to remove (exit).                                                 |
| [`GroupNode`](#groupnode)                     | A transform/clip container; mirrors the nested <g> structure of the SVG output.                                                                                                                             |
| [`HtmlOverlayNode`](#htmloverlaynode)         | Embedded HTML at an absolute pixel position over the scene.                                                                                                                                                 |
| [`ImageNode`](#imagenode)                     | Fields shared by every scene node.                                                                                                                                                                          |
| [`InteractionPoint`](#interactionpoint)       | One point of a multi-point shape (Line/Area): its position in pre-zoom content space and the source datum it came from.                                                                                     |
| [`LineNode`](#linenode)                       | Fields shared by every scene node.                                                                                                                                                                          |
| [`NodeBase`](#nodebase)                       | Fields shared by every scene node.                                                                                                                                                                          |
| [`Paint`](#paint)                             | A fully-resolved paint description.                                                                                                                                                                         |
| [`PathGlyph`](#pathglyph)                     | One piece of text placed along a path, or a gap (empty text) between words.                                                                                                                                 |
| [`PathNode`](#pathnode)                       | Pre-serialized SVG path data (the Path shape, Geomap, d3-geo output).                                                                                                                                       |
| [`PathPoint`](#pathpoint)                     | A point on a path and the path's direction there, in radians.                                                                                                                                               |
| [`PathSamples`](#pathsamples)                 | A path flattened into points, with the distance along the path to each.                                                                                                                                     |
| [`PathSeries`](#pathseries)                   | The keyed points a line or area path's `d` is drawn through, in the path's own (transform-local) space.                                                                                                     |
| [`PathTextBox`](#pathtextbox)                 | A rotated box, by its center, size, and turn in degrees.                                                                                                                                                    |
| [`PickResult`](#pickresult)                   | The outcome of a hit-test: the topmost interactive node at a point.                                                                                                                                         |
| [`PlacedGlyph`](#placedglyph)                 | A piece of text placed on a path: its center point on the path and its turn, in radians.                                                                                                                    |
| [`PreserveAspectRatio`](#preserveaspectratio) | A parsed SVG `preserveAspectRatio` value.                                                                                                                                                                   |
| [`RectNode`](#rectnode)                       | Fields shared by every scene node.                                                                                                                                                                          |
| [`Renderer`](#renderer)                       | The pluggable backend contract.                                                                                                                                                                             |
| [`RenderHandle`](#renderhandle)               | The result of a drawScene call.                                                                                                                                                                             |
| [`RenderTarget`](#rendertarget)               | Describes where a renderer should mount.                                                                                                                                                                    |
| [`Scene`](#scene)                             | A complete, backend-agnostic description of one frame of a visualization.                                                                                                                                   |
| [`SceneEvent`](#sceneevent)                   | A backend-neutral pointer event, carrying the local point and the picked node (if any), so interaction handling is decoupled from DOM event targets.                                                        |
| [`SceneGradient`](#scenegradient)             | A resolved, serializable gradient fill, encoded into `Paint.fill` as the token `gradient:<json>` (the same scheme as the `pattern:<json>` texture token).                                                   |
| [`ShapeOwner`](#shapeowner)                   | A composite shape (Box, Whisker) that drew a scene node through one of its inner shapes, and the datum and index it drew that part from.                                                                    |
| [`TextLine`](#textline)                       | A single laid-out line of text within a TextNode.                                                                                                                                                           |
| [`TextNode`](#textnode)                       | Fields shared by every scene node.                                                                                                                                                                          |
| [`TextPath`](#textpath)                       | The path a text node's line follows (an SVG `<textPath>`).                                                                                                                                                  |
| [`TextRun`](#textrun)                         | An inline span within a TextLine with optional per-run style overrides (e.g. bold/italic produced by HTML markup in TextBox).                                                                               |
| [`TrailCatchup`](#trailcatchup)               | A skipped intermediate period and the trailed marks' positions there.                                                                                                                                       |
| [`Transform`](#transform)                     | A 2D affine transform, replacing the SVG transform string that Shape._applyTransform builds today.                                                                                                          |
| [`TransitionRect`](#transitionrect)           | A plain geometry box used by the drill-morph enter/exit override (`DrawOptions.enterFrom`/`exitTo`): flip-eligible entering/exiting nodes collapse to/from this box instead of their own degenerate center. |

| Type Aliases                        | Description                                                                                                                  |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [`AspectAlign`](#aspectalign)       | Where an image sits along one axis of its box: its start, center, or end.                                                    |
| [`ClipShape`](#clipshape)           |                                                                                                                              |
| [`CurveName`](#curvename)           |                                                                                                                              |
| [`FontStyle`](#fontstyle)           |                                                                                                                              |
| [`HitShape`](#hitshape)             |                                                                                                                              |
| [`Interp`](#interp)                 |                                                                                                                              |
| [`LineAnchor`](#lineanchor)         | The anchor a text node's lines are drawn with.                                                                               |
| [`MorphPoint`](#morphpoint)         | A point.                                                                                                                     |
| [`MorphRing`](#morphring)           | A closed ring of points, its closing point not repeated.                                                                     |
| [`RendererKind`](#rendererkind)     |                                                                                                                              |
| [`SceneEventType`](#sceneeventtype) |                                                                                                                              |
| [`SceneNode`](#scenenode)           |                                                                                                                              |
| [`TextAlign`](#textalign)           | A configured horizontal text alignment: `"start"`, `"middle"`, `"end"`, `"justify"`, or a percentage string such as `"25%"`. |

## Classes

<a id="canvasrenderer"></a>

### CanvasRenderer

Defined in: [canvas/CanvasRenderer.ts:61](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L61)

A Renderer backend that paints a Scene to a Canvas. It consumes the identical
scene the SVG backend does; geometry/style are already resolved, so painting is
a straight walk. Animation runs one requestAnimationFrame loop over interpolateScene.

#### Implements

- [`Renderer`](#renderer)

#### Constructors

<a id="constructor"></a>

##### Constructor

> **new CanvasRenderer**(): [`CanvasRenderer`](#canvasrenderer)

###### Returns

[`CanvasRenderer`](#canvasrenderer)

#### Methods

<a id="destroy"></a>

##### destroy()

> **destroy**(): `void`

Defined in: [canvas/CanvasRenderer.ts:578](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L578)

Tear down listeners, observers, and the drawing surface.

###### Returns

`void`

###### Implementation of

[`Renderer`](#renderer).[`destroy`](#destroy-2)

<a id="drawscene"></a>

##### drawScene()

> **drawScene**(`scene`: [`Scene`](#scene), `opts?`: [`DrawOptions`](#drawoptions)): [`RenderHandle`](#renderhandle)

Defined in: [canvas/CanvasRenderer.ts:166](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L166)

Reconcile the current output to `scene`, animating from the previously drawn
scene when `opts.duration` is positive. The single method that matters.

###### Parameters

| Parameter | Type                          |
| --------- | ----------------------------- |
| `scene`   | [`Scene`](#scene)             |
| `opts?`   | [`DrawOptions`](#drawoptions) |

###### Returns

[`RenderHandle`](#renderhandle)

###### Implementation of

[`Renderer`](#renderer).[`drawScene`](#drawscene-2)

<a id="elements"></a>

##### elements()

> **elements**(): `Element`[]

Defined in: [canvas/CanvasRenderer.ts:159](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L159)

The drawing surface and overlay host this renderer mounted.

###### Returns

`Element`[]

###### Implementation of

[`Renderer`](#renderer).[`elements`](#elements-2)

<a id="mount"></a>

##### mount()

> **mount**(`target`: [`RenderTarget`](#rendertarget)): `void`

Defined in: [canvas/CanvasRenderer.ts:114](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L114)

Attach to a target element and prepare the drawing surface.

###### Parameters

| Parameter | Type                            |
| --------- | ------------------------------- |
| `target`  | [`RenderTarget`](#rendertarget) |

###### Returns

`void`

###### Implementation of

[`Renderer`](#renderer).[`mount`](#mount-2)

<a id="on"></a>

##### on()

> **on**(`handler`: (`event`: [`SceneEvent`](#sceneevent)) => `void`): () => `void`

Defined in: [canvas/CanvasRenderer.ts:478](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L478)

Subscribe to pointer events on the surface. Returns an unsubscribe function.

###### Parameters

| Parameter | Type                                             |
| --------- | ------------------------------------------------ |
| `handler` | (`event`: [`SceneEvent`](#sceneevent)) => `void` |

###### Returns

() => `void`

###### Implementation of

[`Renderer`](#renderer).[`on`](#on-2)

<a id="pick"></a>

##### pick()

> **pick**(`point`: \[`number`, `number`\]): [`PickResult`](#pickresult) \| `null`

Defined in: [canvas/CanvasRenderer.ts:462](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L462)

Hit-test a point in surface-local coordinates. Returns the topmost interactive node.

###### Parameters

| Parameter | Type                   |
| --------- | ---------------------- |
| `point`   | \[`number`, `number`\] |

###### Returns

[`PickResult`](#pickresult) \| `null`

###### Implementation of

[`Renderer`](#renderer).[`pick`](#pick-2)

<a id="resize"></a>

##### resize()

> **resize**(`width`: `number`, `height`: `number`): `void`

Defined in: [canvas/CanvasRenderer.ts:136](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L136)

Update the surface dimensions (and re-scale for HiDPI on Canvas).

###### Parameters

| Parameter | Type     |
| --------- | -------- |
| `width`   | `number` |
| `height`  | `number` |

###### Returns

`void`

###### Implementation of

[`Renderer`](#renderer).[`resize`](#resize-2)

<a id="target"></a>

##### target()

> **target**(): [`RenderTarget`](#rendertarget) \| `undefined`

Defined in: [canvas/CanvasRenderer.ts:155](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L155)

Public view onto the mount target. See SvgRenderer.target — same
contract: host code uses this to detect container changes without
reaching into the private `_target` slot.

###### Returns

[`RenderTarget`](#rendertarget) \| `undefined`

###### Implementation of

[`Renderer`](#renderer).[`target`](#target-2)

<a id="tocanvas"></a>

##### toCanvas()

> **toCanvas**(): `HTMLCanvasElement`

Defined in: [canvas/CanvasRenderer.ts:574](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L574)

Rasterize the current surface to a canvas element.

###### Returns

`HTMLCanvasElement`

###### Implementation of

[`Renderer`](#renderer).[`toCanvas`](#tocanvas-1)

<a id="tosvgstring"></a>

##### toSVGString()

> **toSVGString**(): `string`

Defined in: [canvas/CanvasRenderer.ts:563](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L563)

Re-renders the retained scene through the SVG backend to produce an SVG string.

###### Returns

`string`

###### Implementation of

[`Renderer`](#renderer).[`toSVGString`](#tosvgstring-2)

<a id="whensettled"></a>

##### whenSettled()

> **whenSettled**(): `Promise`\<`void`\>

Defined in: [canvas/CanvasRenderer.ts:449](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L449)

Resolves once all in-flight image/texture decodes settle and a final frame
repaints. Server-side callers await this before reading pixels; the browser
repaints live and never needs it. See CanvasResources.

###### Returns

`Promise`\<`void`\>

###### Implementation of

[`Renderer`](#renderer).[`whenSettled`](#whensettled-1)

#### Properties

| Property                          | Modifier   | Type       | Defined in                                                                                                                 |
| --------------------------------- | ---------- | ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| <a id="property-kind"></a> `kind` | `readonly` | `"canvas"` | [canvas/CanvasRenderer.ts:62](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/CanvasRenderer.ts#L62) |

---

<a id="svgrenderer"></a>

### SvgRenderer

Defined in: [svg/SvgRenderer.ts:84](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L84)

The pluggable backend contract. Chart logic emits a Scene; a Renderer realizes
it. The same Scene must produce equivalent output and equivalent pick() results
across backends — that equivalence is the parity guarantee of the architecture.

#### Implements

- [`Renderer`](#renderer)

#### Constructors

<a id="constructor-1"></a>

##### Constructor

> **new SvgRenderer**(): [`SvgRenderer`](#svgrenderer)

###### Returns

[`SvgRenderer`](#svgrenderer)

#### Methods

<a id="destroy-1"></a>

##### destroy()

> **destroy**(): `void`

Defined in: [svg/SvgRenderer.ts:605](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L605)

Tear down listeners, observers, and the drawing surface.

###### Returns

`void`

###### Implementation of

[`Renderer`](#renderer).[`destroy`](#destroy-2)

<a id="drawscene-1"></a>

##### drawScene()

> **drawScene**(`scene`: [`Scene`](#scene), `opts?`: [`DrawOptions`](#drawoptions)): [`RenderHandle`](#renderhandle)

Defined in: [svg/SvgRenderer.ts:189](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L189)

Reconcile the current output to `scene`, animating from the previously drawn
scene when `opts.duration` is positive. The single method that matters.

###### Parameters

| Parameter | Type                          |
| --------- | ----------------------------- |
| `scene`   | [`Scene`](#scene)             |
| `opts?`   | [`DrawOptions`](#drawoptions) |

###### Returns

[`RenderHandle`](#renderhandle)

###### Implementation of

[`Renderer`](#renderer).[`drawScene`](#drawscene-2)

<a id="elements-1"></a>

##### elements()

> **elements**(): `Element`[]

Defined in: [svg/SvgRenderer.ts:182](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L182)

The drawing surface and overlay host this renderer mounted.

###### Returns

`Element`[]

###### Implementation of

[`Renderer`](#renderer).[`elements`](#elements-2)

<a id="mount-1"></a>

##### mount()

> **mount**(`target`: [`RenderTarget`](#rendertarget)): `void`

Defined in: [svg/SvgRenderer.ts:135](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L135)

Attach to a target element and prepare the drawing surface.

###### Parameters

| Parameter | Type                            |
| --------- | ------------------------------- |
| `target`  | [`RenderTarget`](#rendertarget) |

###### Returns

`void`

###### Implementation of

[`Renderer`](#renderer).[`mount`](#mount-2)

<a id="on-1"></a>

##### on()

> **on**(`handler`: (`event`: [`SceneEvent`](#sceneevent)) => `void`): () => `void`

Defined in: [svg/SvgRenderer.ts:522](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L522)

Subscribe to pointer events on the surface. Returns an unsubscribe function.

###### Parameters

| Parameter | Type                                             |
| --------- | ------------------------------------------------ |
| `handler` | (`event`: [`SceneEvent`](#sceneevent)) => `void` |

###### Returns

() => `void`

###### Implementation of

[`Renderer`](#renderer).[`on`](#on-2)

<a id="pick-1"></a>

##### pick()

> **pick**(`point`: \[`number`, `number`\]): [`PickResult`](#pickresult) \| `null`

Defined in: [svg/SvgRenderer.ts:485](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L485)

Hit-test a point in surface-local coordinates. Returns the topmost interactive node.

###### Parameters

| Parameter | Type                   |
| --------- | ---------------------- |
| `point`   | \[`number`, `number`\] |

###### Returns

[`PickResult`](#pickresult) \| `null`

###### Implementation of

[`Renderer`](#renderer).[`pick`](#pick-2)

<a id="resize-1"></a>

##### resize()

> **resize**(`width`: `number`, `height`: `number`): `void`

Defined in: [svg/SvgRenderer.ts:165](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L165)

Update the surface dimensions (and re-scale for HiDPI on Canvas).

###### Parameters

| Parameter | Type     |
| --------- | -------- |
| `width`   | `number` |
| `height`  | `number` |

###### Returns

`void`

###### Implementation of

[`Renderer`](#renderer).[`resize`](#resize-2)

<a id="target-1"></a>

##### target()

> **target**(): [`RenderTarget`](#rendertarget) \| `undefined`

Defined in: [svg/SvgRenderer.ts:178](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L178)

Public view onto the mount target. v4: callers (e.g. `Viz._drawSceneToTarget`)
use this to compare the current target's container against their
desired one without reaching into the private `_target` field.

###### Returns

[`RenderTarget`](#rendertarget) \| `undefined`

###### Implementation of

[`Renderer`](#renderer).[`target`](#target-2)

<a id="tosvgstring-1"></a>

##### toSVGString()

> **toSVGString**(): `string`

Defined in: [svg/SvgRenderer.ts:601](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L601)

Serialize the current scene to an SVG string (Canvas backends re-render via SVG).

###### Returns

`string`

###### Implementation of

[`Renderer`](#renderer).[`toSVGString`](#tosvgstring-2)

#### Properties

| Property                            | Modifier   | Type    | Defined in                                                                                                     |
| ----------------------------------- | ---------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| <a id="property-kind-1"></a> `kind` | `readonly` | `"svg"` | [svg/SvgRenderer.ts:85](https://github.com/d3plus/d3plus/blob/main/packages/render/src/svg/SvgRenderer.ts#L85) |

---

<a id="traillog"></a>

### TrailLog

Defined in: [animate/trailLog.ts:64](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L64)

#### Constructors

<a id="constructor-2"></a>

##### Constructor

> **new TrailLog**(): [`TrailLog`](#traillog)

###### Returns

[`TrailLog`](#traillog)

#### Methods

<a id="commit"></a>

##### commit()

> **commit**(`key`: `string` \| `number`, `parts`: `TrailParts`, `persist`: `number` \| `boolean`, `seq?`: `number`): `void`

Defined in: [animate/trailLog.ts:76](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L76)

Fold a mark's current geometry into its history, keyed by the timeline value
`seq`. Trails only grow as time moves FORWARD (`seq` increases): each forward
step commits the segment that was growing and starts the new one. Moving
BACKWARD retracts instead — the most recent segment animates away and is
dropped, rewinding the trail without drawing new history. Without a `seq`
(no timeline) nothing accumulates; a repaint at the same `seq` (e.g. a resize
or hover) just tracks the current position.

###### Parameters

| Parameter | Type                  |
| --------- | --------------------- |
| `key`     | `string` \| `number`  |
| `parts`   | `TrailParts`          |
| `persist` | `number` \| `boolean` |
| `seq?`    | `number`              |

###### Returns

`void`

<a id="prune"></a>

##### prune()

> **prune**(`seen`: `Set`\<`string` \| `number`\>): `void`

Defined in: [animate/trailLog.ts:166](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L166)

Drop history for keys no longer present, so the log tracks the live marks.

###### Parameters

| Parameter | Type                          |
| --------- | ----------------------------- |
| `seen`    | `Set`\<`string` \| `number`\> |

###### Returns

`void`

<a id="segments"></a>

##### segments()

> **segments**(`key`: `string` \| `number`): `object`

Defined in: [animate/trailLog.ts:171](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L171)

The live segments for a mark: the animating one (or null) and committed ones.

###### Parameters

| Parameter | Type                 |
| --------- | -------------------- |
| `key`     | `string` \| `number` |

###### Returns

`object`

| Name        | Type             | Defined in                                                                                                         |
| ----------- | ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| `animating` | `Anim` \| `null` | [animate/trailLog.ts:172](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L172) |
| `committed` | `TrailSeg`[]     | [animate/trailLog.ts:173](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L173) |

## Functions

<a id="addringpoints"></a>

### addRingPoints()

> **addRingPoints**(`ring`: [`MorphRing`](#morphring), `count`: `number`): [`MorphRing`](#morphring)

Defined in: [animate/morph.ts:103](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/morph.ts#L103)

`ring` with `count` more points, spread over its segments by length (the
closing segment included), every original point kept in order.

#### Parameters

| Parameter | Type                      | Description                |
| --------- | ------------------------- | -------------------------- |
| `ring`    | [`MorphRing`](#morphring) | The ring to add points to. |
| `count`   | `number`                  | How many points to add.    |

#### Returns

[`MorphRing`](#morphring)

---

<a id="alignlines"></a>

### alignLines()

> **alignLines**(`align`: `unknown`, `boxWidth`: `number`, `lines`: [`AlignLineInput`](#alignlineinput)[], `rtl?`: `boolean`): `object`

Defined in: [textAlign.ts:171](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L171)

Places each line of a text block in a box of `boxWidth`, returning the
anchor to draw the block with and each line's x.

- `start`, `middle`, `end` anchor every line at the box's start edge,
  center, or end edge (the start is the right edge in right-to-left text).
- A percentage places each line's anchor that share of the way across the
  box, as start-aligned text shifted by `p × (boxWidth − lineWidth)`, so
  `"0%"`, `"50%"`, and `"100%"` match `start`, `middle`, and `end`.
  Percentages follow the writing direction: in right-to-left text `"0%"`
  is the right edge.
- `justify` spreads the words of each line across the box, except lines
  that end a paragraph, which are start-aligned.

#### Parameters

| Parameter  | Type                                  | Default    | Description                           |
| ---------- | ------------------------------------- | ---------- | ------------------------------------- |
| `align`    | `unknown`                             | _required_ | The configured alignment.             |
| `boxWidth` | `number`                              | _required_ | The box's width.                      |
| `lines`    | [`AlignLineInput`](#alignlineinput)[] | _required_ | The lines to place.                   |
| `rtl?`     | `boolean`                             | `false`    | Whether the text reads right to left. |

#### Returns

`object`

| Name     | Type                            | Defined in                                                                                           |
| -------- | ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `anchor` | [`LineAnchor`](#lineanchor)     | [textAlign.ts:176](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L176) |
| `lines`  | [`AlignedLine`](#alignedline)[] | [textAlign.ts:176](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L176) |

---

<a id="alignrings"></a>

### alignRings()

> **alignRings**(`a`: [`MorphRing`](#morphring), `b`: [`MorphRing`](#morphring)): \[[`MorphRing`](#morphring), [`MorphRing`](#morphring)\]

Defined in: [animate/morph.ts:159](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/morph.ts#L159)

Two rings made ready to tween point by point: the same number of points
(see `addRingPoints`), turning the same way, and `b` turned so each of
its points starts near its partner in `a`.

#### Parameters

| Parameter | Type                      | Description             |
| --------- | ------------------------- | ----------------------- |
| `a`       | [`MorphRing`](#morphring) | The ring to tween from. |
| `b`       | [`MorphRing`](#morphring) | The ring to tween to.   |

#### Returns

\[[`MorphRing`](#morphring), [`MorphRing`](#morphring)\]

---

<a id="alignshare"></a>

### alignShare()

> **alignShare**(`align`: `unknown`): `number` \| `null`

Defined in: [textAlign.ts:59](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L59)

The share of the box a percentage alignment places a line at (`"25%"` is
0.25), clamped to 0–1, or null when the alignment is not a percentage.

#### Parameters

| Parameter | Type      | Description               |
| --------- | --------- | ------------------------- |
| `align`   | `unknown` | The configured alignment. |

#### Returns

`number` \| `null`

---

<a id="anchorside"></a>

### anchorSide()

> **anchorSide**(`anchor?`: `string`, `dir?`: `string`): `"left"` \| `"right"` \| `"center"`

Defined in: [textAlign.ts:26](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L26)

The physical side a line extends from its x: `start` is the left in
left-to-right text and the right in right-to-left text, and `end` the
opposite.

#### Parameters

| Parameter | Type     | Description                                      |
| --------- | -------- | ------------------------------------------------ |
| `anchor?` | `string` | The node's anchor (`start` when unset).          |
| `dir?`    | `string` | The node's writing direction (`ltr` when unset). |

#### Returns

`"left"` \| `"right"` \| `"center"`

---

<a id="applydeclarativeevents"></a>

### applyDeclarativeEvents()

> **applyDeclarativeEvents**(`host`: `HTMLElement`, `events`: `Record`\<`string`, `Partial`\<`Record`\<`string`, (`e`: `Event`) => `void`\>\>\> \| `undefined`): `void`

Defined in: [overlay.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/overlay.ts#L220)

Declarative event delegation for `HtmlOverlayNode.events`. Attaches
ONE delegated listener per event type on the host element; each
listener walks the live spec by `event.target.closest(selector)`
matching. The spec is stored on the host via `__d3plusEvents` so
subsequent draws can replace handlers in place without re-binding
DOM listeners.

Idempotent: safe to call on every draw — a host that already has
delegated listeners just gets its spec replaced.

#### Parameters

| Parameter | Type                                                                                            |
| --------- | ----------------------------------------------------------------------------------------------- |
| `host`    | `HTMLElement`                                                                                   |
| `events`  | `Record`\<`string`, `Partial`\<`Record`\<`string`, (`e`: `Event`) => `void`\>\>\> \| _required_ |

#### Returns

`void`

---

<a id="arcpath"></a>

### arcPath()

> **arcPath**(`params`: [`ArcGeometry`](#arcgeometry)): `string`

Defined in: [animate/interpolate.ts:53](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L53)

The SVG path `d` for an annular sector (a Pie/Donut wedge, a gauge band, …).

#### Parameters

| Parameter | Type                          |
| --------- | ----------------------------- |
| `params`  | [`ArcGeometry`](#arcgeometry) |

#### Returns

`string`

---

<a id="areapath"></a>

### areaPath()

> **areaPath**(`node`: [`AreaNode`](#areanode)): `string`

Defined in: [paths.ts:73](https://github.com/d3plus/d3plus/blob/main/packages/render/src/paths.ts#L73)

Generates an SVG path string for an area node. The topline and baseline share
x positions by index (as d3plus areas do); the area is filled between them.

#### Parameters

| Parameter | Type                    | Description    |
| --------- | ----------------------- | -------------- |
| `node`    | [`AreaNode`](#areanode) | The area node. |

#### Returns

`string`

---

<a id="collapse"></a>

### collapse()

> **collapse**(`node`: [`SceneNode`](#scenenode)): [`SceneNode`](#scenenode)

Defined in: [animate/interpolate.ts:464](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L464)

#### Parameters

| Parameter | Type                      |
| --------- | ------------------------- |
| `node`    | [`SceneNode`](#scenenode) |

#### Returns

[`SceneNode`](#scenenode)

---

<a id="collapseto"></a>

### collapseTo()

> **collapseTo**(`node`: [`SceneNode`](#scenenode), `rect`: [`TransitionRect`](#transitionrect), `body?`: [`TransitionRect`](#transitionrect), `entering?`: `boolean`): [`SceneNode`](#scenenode)

Defined in: [animate/interpolate.ts:629](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L629)

Produces the start form of an entering node (or end form of an exiting
node) for the drill-morph transition: the node's paint fades from/to 0
opacity, same as [collapse](#collapse), but its geometry collapses to/from an
explicit external box instead of its own center — e.g. a Treemap cell
entering from the clicked parent's on-screen rect, or a Bar exiting into
the reappearing parent's rect. Only called on nodes [isFlipEligible](#isflipeligible)
has already approved.

#### Parameters

| Parameter   | Type                                | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node`      | [`SceneNode`](#scenenode)           | The node to collapse.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `rect`      | [`TransitionRect`](#transitionrect) | The external box to collapse to/from.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `body?`     | [`TransitionRect`](#transitionrect) | The full layout's reference box (e.g. `viz._bodyRect`, in the same coordinate frame `node`'s own geometry is expressed in), if the caller has one. When present, Treemap cells (`rect`, not `shapeType: "Bar"`), Pack circles (`shapeType: "Pack"`), and Pie/Donut wedges (`shapeType: "Pie"`) map their position PROPORTIONALLY within `body` into `rect`, instead of each one individually becoming/filling `rect` — so the whole set of siblings scales/moves together as one unit (reading as "the clicked parent's rect zooming into the full layout"), preserving their relative positions and never overlapping. Absent, or for any other eligible node, falls back to the plain "become/fill `rect` on its own" behavior.                                                                                                                                  |
| `entering?` | `boolean`                           | True when collapsing an ENTERING node's start (not an exiting node's end). Two effects: (1) the node starts at its own real (target) opacity rather than fading up from 0 — growing INTO the clicked parent's rect already reads as "arriving," so a simultaneous opacity fade is redundant, and on a Treemap/Pie in particular it visibly dims the whole transition; an exit still fades out on top of its geometric collapse, since disappearing needs the fade to read as "gone." (2) gates `node.flipFromArc` (see `PathNode.flipFromArc`): it's a chart-computed _enter_ start, baked onto the node once at emit time, so a node that previously entered this way and is later collapsed as an EXIT (e.g. a child shrinking back into a reappearing parent on Back) must ignore its own stale `flipFromArc` rather than reapply it to a different transition. |

#### Returns

[`SceneNode`](#scenenode)

---

<a id="committrailcatchups"></a>

### commitTrailCatchups()

> **commitTrailCatchups**(`log`: [`TrailLog`](#traillog), `scene`: [`Scene`](#scene), `catchups`: [`TrailCatchup`](#trailcatchup)[]): `void`

Defined in: [animate/trailLog.ts:364](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L364)

Commit the trailed marks' positions at the intermediate periods a multi-period
forward jump skipped, so the trail bends through them instead of drawing one
coarse straight segment. Shape/size/color come from the current scene node;
the caller supplies only the positions. Run BEFORE commitTrailScene so the
catch-up periods land in ascending time order, ahead of the destination.

#### Parameters

| Parameter  | Type                              |
| ---------- | --------------------------------- |
| `log`      | [`TrailLog`](#traillog)           |
| `scene`    | [`Scene`](#scene)                 |
| `catchups` | [`TrailCatchup`](#trailcatchup)[] |

#### Returns

`void`

---

<a id="committrailscene"></a>

### commitTrailScene()

> **commitTrailScene**(`log`: [`TrailLog`](#traillog), `scene`: [`Scene`](#scene), `seq?`: `number`): `boolean`

Defined in: [animate/trailLog.ts:322](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L322)

Fold every trailed-persist node in a scene into the log (once per draw) at the
timeline value `seq`, pruning stale keys. Returns whether persistent trails
are ACTIVE this draw — true only when a `seq` is supplied (a single-period
timeline; the caller withholds it for range/brushing selections, which have
no single current time) and at least one persist node is present. When false,
a backend falls back to the plain ephemeral trail. `seq` orders the trail in
time: forward grows it, backward rewinds it.

#### Parameters

| Parameter | Type                    |
| --------- | ----------------------- |
| `log`     | [`TrailLog`](#traillog) |
| `scene`   | [`Scene`](#scene)       |
| `seq?`    | `number`                |

#### Returns

`boolean`

---

<a id="cubicinout"></a>

### cubicInOut()

> **cubicInOut**(`t`: `number`): `number`

Defined in: [animate/interpolate.ts:91](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L91)

The default easing curve, identical to d3-transition's default (cubic in-out),
so Canvas frame interpolation matches SVG transition motion.

#### Parameters

| Parameter | Type     | Description               |
| --------- | -------- | ------------------------- |
| `t`       | `number` | Normalized time in [0,1]. |

#### Returns

`number`

---

<a id="curvefor"></a>

### curveFor()

> **curveFor**(`name?`: `string`): `CurveFactory`

Defined in: [paths.ts:44](https://github.com/d3plus/d3plus/blob/main/packages/render/src/paths.ts#L44)

Resolves a curve name to a d3-shape curve factory, defaulting to linear.
Both the SVG and Canvas backends share this so a curve looks identical on each.

#### Parameters

| Parameter | Type     | Description                              |
| --------- | -------- | ---------------------------------------- |
| `name?`   | `string` | The curve name from a LineNode/AreaNode. |

#### Returns

`CurveFactory`

---

<a id="diffchildren"></a>

### diffChildren()

> **diffChildren**(`prev`: [`SceneNode`](#scenenode)[], `next`: [`SceneNode`](#scenenode)[]): [`GroupDiff`](#groupdiff)

Defined in: [animate/diff.ts:72](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L72)

Matches two sibling node lists by their stable `key`, classifying each into
enter/update/exit. This is the shared classification both backends rely on —
the SVG backend feeds it to a keyed d3 join; the Canvas backend feeds it to
interpolateScene.

#### Parameters

| Parameter | Type                        | Description                    |
| --------- | --------------------------- | ------------------------------ |
| `prev`    | [`SceneNode`](#scenenode)[] | The previously drawn children. |
| `next`    | [`SceneNode`](#scenenode)[] | The target children.           |

#### Returns

[`GroupDiff`](#groupdiff)

---

<a id="enterwindowprogress"></a>

### enterWindowProgress()

> **enterWindowProgress**(`t`: `number`, `window?`: [`EnterWindow`](#enterwindow)): `number`

Defined in: [animate/interpolate.ts:403](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L403)

An entering node's own progress at the transition's eased progress `t`,
given its `NodeBase.enterWindow`: 0 until the window's `start`, rising
linearly to 1 at its `end`, and 1 after. Without a window it is `t`
itself. A window that ends at or before it starts jumps from 0 to 1 at
`start`. Shares outside 0–1 are clamped.

#### Parameters

| Parameter | Type                          | Description                           |
| --------- | ----------------------------- | ------------------------------------- |
| `t`       | `number`                      | The transition's eased progress, 0–1. |
| `window?` | [`EnterWindow`](#enterwindow) | The node's enter window, if any.      |

#### Returns

`number`

---

<a id="explicitpathd"></a>

### explicitPathD()

> **explicitPathD**(`d`: `string`): `string`

Defined in: [paths.ts:123](https://github.com/d3plus/d3plus/blob/main/packages/render/src/paths.ts#L123)

A path's `d` with every segment's command written out. SVG lets a
command repeat by listing more arguments after it (`M0,0 10,0` draws a
line after its moveto, `L1,1 2,2` two lines); this writes each repeat
with its own letter (`M0,0L10,0`), the repeats after a moveto as
linetos. A path with no repeats comes back as is.

#### Parameters

| Parameter | Type     | Description        |
| --------- | -------- | ------------------ |
| `d`       | `string` | The SVG path data. |

#### Returns

`string`

---

<a id="fadeswapopacity"></a>

### fadeSwapOpacity()

> **fadeSwapOpacity**(`t`: `number`, `swap`: [`FadeSwap`](#fadeswap), `from`: `number`, `to`: `number`, `phase`: `"update"` \| `"enter"` \| `"exit"`): `object`

Defined in: [animate/interpolate.ts:371](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L371)

A `fadeSwap` node's opacity at eased progress `t`, and whether it has
taken its new layout yet. Updating, it fades from `from` to 0 over the
first `swap.out` share, sits hidden, then fades from 0 to `to` over the
last `swap.in` share, swapping layouts once it is hidden. Entering, it is
hidden until that last share; exiting, it only fades out.

#### Parameters

| Parameter | Type                                | Description                                         |
| --------- | ----------------------------------- | --------------------------------------------------- |
| `t`       | `number`                            | The transition's eased progress, 0–1.               |
| `swap`    | [`FadeSwap`](#fadeswap)             | The fade-out and fade-in windows.                   |
| `from`    | `number`                            | The opacity it starts at.                           |
| `to`      | `number`                            | The opacity it ends at.                             |
| `phase`   | `"update"` \| `"enter"` \| `"exit"` | Whether the node is updating, entering, or exiting. |

#### Returns

`object`

| Name      | Type      | Defined in                                                                                                               |
| --------- | --------- | ------------------------------------------------------------------------------------------------------------------------ |
| `opacity` | `number`  | [animate/interpolate.ts:377](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L377) |
| `swapped` | `boolean` | [animate/interpolate.ts:377](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L377) |

---

<a id="flattenpath"></a>

### flattenPath()

> **flattenPath**(`d`: `string`, `axis`: `"x"` \| `"y"`, `at`: `number`): `string`

Defined in: [paths.ts:94](https://github.com/d3plus/d3plus/blob/main/packages/render/src/paths.ts#L94)

A path's `d` collapsed onto the line where one coordinate equals `at`:
every point keeps its other coordinate and moves onto that line, so the
result has the same commands and point count as `d` and morphs into it
point by point. Relative commands keep a zero offset on the collapsed
axis.

#### Parameters

| Parameter | Type           | Description                                                                                                          |
| --------- | -------------- | -------------------------------------------------------------------------------------------------------------------- |
| `d`       | `string`       | The SVG path data.                                                                                                   |
| `axis`    | `"x"` \| `"y"` | The coordinate to collapse: `"x"` flattens onto the vertical line `x = at`, `"y"` onto the horizontal line `y = at`. |
| `at`      | `number`       | Where the collapsed coordinate lands.                                                                                |

#### Returns

`string`

---

<a id="getcanvasbackend"></a>

### getCanvasBackend()

> **getCanvasBackend**(): [`CanvasBackend`](#canvasbackend)

Defined in: [canvas/backend.ts:63](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/backend.ts#L63)

The currently-active canvas backend.

#### Returns

[`CanvasBackend`](#canvasbackend)

---

<a id="gradienttoken"></a>

### gradientToken()

> **gradientToken**(`g`: [`SceneGradient`](#scenegradient)): `string`

Defined in: [scene.ts:87](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L87)

Encodes a [SceneGradient](#scenegradient) as a `gradient:<json>` `Paint.fill` token.

#### Parameters

| Parameter | Type                              |
| --------- | --------------------------------- |
| `g`       | [`SceneGradient`](#scenegradient) |

#### Returns

`string`

---

<a id="hascurve"></a>

### hasCurve()

> **hasCurve**(`name?`: `string`): `boolean`

Defined in: [paths.ts:52](https://github.com/d3plus/d3plus/blob/main/packages/render/src/paths.ts#L52)

Whether `curveFor` knows a curve name (an unknown one draws linear).

#### Parameters

| Parameter | Type     | Description     |
| --------- | -------- | --------------- |
| `name?`   | `string` | The curve name. |

#### Returns

`boolean`

---

<a id="hitpathtext"></a>

### hitPathText()

> **hitPathText**(`node`: [`TextNode`](#textnode), `lx`: `number`, `ly`: `number`): `boolean`

Defined in: [textPath.ts:294](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L294)

Whether a point (in the node's local coordinates) falls on a path text's
glyphs, with the same loose margin as straight text.

#### Parameters

| Parameter | Type                    | Description                |
| --------- | ----------------------- | -------------------------- |
| `node`    | [`TextNode`](#textnode) | A text node with a `path`. |
| `lx`      | `number`                | The point's x.             |
| `ly`      | `number`                | The point's y.             |

#### Returns

`boolean`

---

<a id="imagefit"></a>

### imageFit()

> **imageFit**(`box`: [`FitRect`](#fitrect), `natural`: `object`, `par`: [`PreserveAspectRatio`](#preserveaspectratio)): `object`

Defined in: [preserveAspectRatio.ts:59](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L59)

Places an image of `natural` size in `box` per a parsed
`preserveAspectRatio`, as the source rectangle (in image pixels) and the
destination rectangle (in box units) of a 9-argument `drawImage`: `none`
stretches the whole image over the box, `meet` scales it to fit inside the
box and aligns it in the leftover space, and `slice` scales it to cover the
box and crops the overflow on the sides the alignment leaves out. An image
with no natural size stretches.

#### Parameters

| Parameter        | Type                                          | Description                           |
| ---------------- | --------------------------------------------- | ------------------------------------- |
| `box`            | [`FitRect`](#fitrect)                         | The image node's box.                 |
| `natural`        | \{ `height`: `number`; `width`: `number`; \}  | The image's natural width and height. |
| `natural.height` | `number`                                      | -                                     |
| `natural.width`  | `number`                                      | -                                     |
| `par`            | [`PreserveAspectRatio`](#preserveaspectratio) | The parsed `preserveAspectRatio`.     |

#### Returns

`object`

| Name     | Type                  | Defined in                                                                                                             |
| -------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `dest`   | [`FitRect`](#fitrect) | [preserveAspectRatio.ts:63](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L63) |
| `source` | [`FitRect`](#fitrect) | [preserveAspectRatio.ts:63](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L63) |

---

<a id="interpolatenode"></a>

### interpolateNode()

> **interpolateNode**(`from`: [`SceneNode`](#scenenode), `to`: [`SceneNode`](#scenenode)): [`Interp`](#interp)\<[`SceneNode`](#scenenode)\>

Defined in: [animate/interpolate.ts:224](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L224)

Builds an interpolator between two nodes of the same type. When the types differ
(a rare key reuse across shape kinds) it snaps to the target. Group children are
not recursed here — interpolateScene handles nested groups.

#### Parameters

| Parameter | Type                      | Description        |
| --------- | ------------------------- | ------------------ |
| `from`    | [`SceneNode`](#scenenode) | The starting node. |
| `to`      | [`SceneNode`](#scenenode) | The target node.   |

#### Returns

[`Interp`](#interp)\<[`SceneNode`](#scenenode)\>

---

<a id="interpolatepathd"></a>

### interpolatePathD()

> **interpolatePathD**(`a`: `string`, `b`: `string`): (`t`: `number`) => `string`

Defined in: [paths.ts:146](https://github.com/d3plus/d3plus/blob/main/packages/render/src/paths.ts#L146)

Tweens one path's `d` into another's, point by point, ending on `b` as
given, or on an empty path when `b` is missing (a shape the projection
can't draw). Both are written out first (see `explicitPathD`): the
tween reads one segment per command, so it would drop a repeat's
points, and a two-point line would vanish mid-tween.

#### Parameters

| Parameter | Type     | Description                  |
| --------- | -------- | ---------------------------- |
| `a`       | `string` | The path data to tween from. |
| `b`       | `string` | The path data to tween to.   |

#### Returns

(`t`: `number`) => `string`

---

<a id="interpolatescene"></a>

### interpolateScene()

> **interpolateScene**(`prev`: [`Scene`](#scene) \| `null`, `next`: [`Scene`](#scene), `log?`: [`TrailLog`](#traillog), `flip?`: [`FlipTransition`](#fliptransition)): [`Interp`](#interp)\<[`Scene`](#scene)\>

Defined in: [animate/diff.ts:358](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L358)

Builds a function that returns the interpolated scene at a given time, driving
the Canvas backend's requestAnimationFrame loop. Entering nodes grow/fade in,
exiting nodes shrink/fade out and are dropped at t === 1.

#### Parameters

| Parameter | Type                                | Description                                                |
| --------- | ----------------------------------- | ---------------------------------------------------------- |
| `prev`    | [`Scene`](#scene) \| `null`         | The previously drawn scene, or null for the first frame.   |
| `next`    | [`Scene`](#scene)                   | The target scene.                                          |
| `log?`    | [`TrailLog`](#traillog)             | -                                                          |
| `flip?`   | [`FlipTransition`](#fliptransition) | The drill-morph enter/exit override for this draw, if any. |

#### Returns

[`Interp`](#interp)\<[`Scene`](#scene)\>

---

<a id="interpolateseries"></a>

### interpolateSeries()

> **interpolateSeries**(`a`: [`PathSeries`](#pathseries), `b`: [`PathSeries`](#pathseries)): ((`t`: `number`) => [`PathSeries`](#pathseries)) \| `null`

Defined in: [animate/series.ts:98](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/series.ts#L98)

Tweens one series into another by key: a point both hold slides from
its old place to its new one, a point only `b` holds grows out of where
its nearest shared neighbor was, and a point only `a` holds folds into
where its nearest shared neighbor goes. The tween's points keep the
order both series draw in, a dropped point beside its old neighbors.
Returns null when the two can't be matched: they share no key, a key
repeats, their shared keys run in a different order, they draw with
different curves, or one is an area and the other a line.

#### Parameters

| Parameter | Type                        | Description               |
| --------- | --------------------------- | ------------------------- |
| `a`       | [`PathSeries`](#pathseries) | The series to tween from. |
| `b`       | [`PathSeries`](#pathseries) | The series to tween to.   |

#### Returns

((`t`: `number`) => [`PathSeries`](#pathseries)) \| `null`

---

<a id="isflipeligible"></a>

### isFlipEligible()

> **isFlipEligible**(`node`: [`SceneNode`](#scenenode)): `boolean`

Defined in: [animate/interpolate.ts:582](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L582)

Whether a node is eligible to collapse to/from an explicit
`DrawOptions.enterFrom`/`exitTo` box (the drill-morph transition) instead
of its own degenerate center. True for chart-body content — a plain
rect/circle/area with no `interactionGroup` tag, a `path` node
specifically stamped `shapeType: "Area"` (StackedArea/AreaPlot's band) or
`shapeType: "Pie"` (Pie/Donut's wedge), or a `text` node stamped
`shapeType: "Label"` (a chart-body shape's own label, e.g. Treemap/Pie's
label text — NOT title/subtitle/legend text, which is never stamped this
way) — and false for chrome (legend, timeline, back button — all stamped
by `Viz.toScene`) and for any other node type/shapeType with no
rect-collapse mapping (an untagged/unlabeled text node, a plain/Link
path, line, group, image).

#### Parameters

| Parameter | Type                      | Description       |
| --------- | ------------------------- | ----------------- |
| `node`    | [`SceneNode`](#scenenode) | The node to test. |

#### Returns

`boolean`

---

<a id="ispersisttrail"></a>

### isPersistTrail()

> **isPersistTrail**(`node`: [`SceneNode`](#scenenode)): `boolean`

Defined in: [animate/trailLog.ts:308](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L308)

Whether a node opts into a persistent trail (a positive count or `true`).

#### Parameters

| Parameter | Type                      |
| --------- | ------------------------- |
| `node`    | [`SceneNode`](#scenenode) |

#### Returns

`boolean`

---

<a id="lineleft"></a>

### lineLeft()

> **lineLeft**(`line`: `object`, `font?`: `Pick`\<[`FontSpec`](#fontspec), `"anchor"` \| `"dir"`\>): `number`

Defined in: [textAlign.ts:41](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L41)

The left edge of a laid-out line, from its x and width and the node's
anchor and direction.

#### Parameters

| Parameter    | Type                                                     | Description                                        |
| ------------ | -------------------------------------------------------- | -------------------------------------------------- |
| `line`       | \{ `width`: `number`; `x`: `number`; \}                  | The line's anchor x and width.                     |
| `line.width` | `number`                                                 | -                                                  |
| `line.x`     | `number`                                                 | -                                                  |
| `font?`      | `Pick`\<[`FontSpec`](#fontspec), `"anchor"` \| `"dir"`\> | The node's font (its `anchor` and `dir` are read). |

#### Returns

`number`

---

<a id="linepath"></a>

### linePath()

> **linePath**(`node`: [`LineNode`](#linenode)): `string`

Defined in: [paths.ts:60](https://github.com/d3plus/d3plus/blob/main/packages/render/src/paths.ts#L60)

Generates an SVG path string for a line node.

#### Parameters

| Parameter | Type                    | Description    |
| --------- | ----------------------- | -------------- |
| `node`    | [`LineNode`](#linenode) | The line node. |

#### Returns

`string`

---

<a id="markoverlayhtmlsynced"></a>

### markOverlayHtmlSynced()

> **markOverlayHtmlSynced**(`el`: `HTMLElement`, `html`: `string`): `void`

Defined in: [overlay.ts:103](https://github.com/d3plus/d3plus/blob/main/packages/render/src/overlay.ts#L103)

Tells the overlay diff "this element's content already matches `html`" —
for a consumer that just mutated an overlay's DOM imperatively (rather
than through a scene redraw) and wants the NEXT redraw to recognize that
and skip rewriting `innerHTML` over it. Without this, `applyOverlayToElement`
only ever learns an overlay's current content by writing it there itself
(tracked via the same `__d3plusHTML` this sets) — so an imperative
mutation (e.g. toggling an `<input>` open and focusing it) leaves that
tracking stale, and the next redraw's fresh `html` (which may describe
the exact same state the imperative mutation already produced) reads as
"changed" and gets rewritten wholesale, discarding focus/cursor/selection
along with the DOM it replaces.

#### Parameters

| Parameter | Type          |
| --------- | ------------- |
| `el`      | `HTMLElement` |
| `html`    | `string`      |

#### Returns

`void`

---

<a id="morphpathd"></a>

### morphPathD()

> **morphPathD**(`a`: `string`, `b`: `string`): (`t`: `number`) => `string`

Defined in: [animate/morph.ts:230](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/morph.ts#L230)

Tweens one polygon path's `d` into another's, ending on `b` as given
(or on an empty path when `b` is missing).
Two paths with the same commands tween point by point (see
`interpolatePathD`); polygons that differ pair their rings and resample
them (see `pairRings`), so an outline turns into a circle or square, or
back, without folding over itself. Anything else, such as a path with
curves, falls back to `interpolatePathD`.

#### Parameters

| Parameter | Type     | Description                  |
| --------- | -------- | ---------------------------- |
| `a`       | `string` | The path data to tween from. |
| `b`       | `string` | The path data to tween to.   |

#### Returns

(`t`: `number`) => `string`

---

<a id="pairrings"></a>

### pairRings()

> **pairRings**(`a`: [`MorphRing`](#morphring)[], `b`: [`MorphRing`](#morphring)[]): \[[`MorphRing`](#morphring), [`MorphRing`](#morphring)\][]

Defined in: [animate/morph.ts:178](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/morph.ts#L178)

Pairs the rings of two paths, largest with largest by area. A ring left
without a partner pairs with its own center, so it shrinks to (or grows
from) a point where it stands.

#### Parameters

| Parameter | Type                        | Description              |
| --------- | --------------------------- | ------------------------ |
| `a`       | [`MorphRing`](#morphring)[] | The rings to tween from. |
| `b`       | [`MorphRing`](#morphring)[] | The rings to tween to.   |

#### Returns

\[[`MorphRing`](#morphring), [`MorphRing`](#morphring)\][]

---

<a id="parsegradient"></a>

### parseGradient()

> **parseGradient**(`fill?`: `string`): [`SceneGradient`](#scenegradient) \| `null`

Defined in: [scene.ts:92](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L92)

Decodes a `gradient:<json>` token, or returns null if `fill` is not one.

#### Parameters

| Parameter | Type     |
| --------- | -------- |
| `fill?`   | `string` |

#### Returns

[`SceneGradient`](#scenegradient) \| `null`

---

<a id="parsepreserveaspectratio"></a>

### parsePreserveAspectRatio()

> **parsePreserveAspectRatio**(`value?`: `string` \| `null`): [`PreserveAspectRatio`](#preserveaspectratio)

Defined in: [preserveAspectRatio.ts:33](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L33)

Parses an SVG `preserveAspectRatio` value the way Chromium does: an
omitted, empty, or invalid value (including one with SVG 1.1's `defer`
keyword) is the initial value, `xMidYMid meet`; an alignment alone implies
`meet`; and `none` ignores `slice`.

#### Parameters

| Parameter | Type               | Description          |
| --------- | ------------------ | -------------------- |
| `value?`  | `string` \| `null` | The attribute value. |

#### Returns

[`PreserveAspectRatio`](#preserveaspectratio)

---

<a id="pathglyphs"></a>

### pathGlyphs()

> **pathGlyphs**(`runs`: `object`[], `rtl`: `boolean`, `measure`: (`text`: `string`, `font?`: `string`) => `number`): [`PathGlyph`](#pathglyph)[]

Defined in: [textPath.ts:155](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L155)

Splits a line into the pieces a path places one by one, in the order they
appear from the path's start: single characters (grapheme clusters), or
whole words in scripts whose letters join (Arabic, Indic, Thai…). Words
are ordered as `visualOrder` reads them, right-to-left words with their
characters reversed, and a gap is left where the line has a space.

#### Parameters

| Parameter | Type                                              | Description                                          |
| --------- | ------------------------------------------------- | ---------------------------------------------------- |
| `runs`    | `object`[]                                        | The line's text, as runs with an optional font each. |
| `rtl`     | `boolean`                                         | Whether the line reads right to left.                |
| `measure` | (`text`: `string`, `font?`: `string`) => `number` | Measures a piece's advance in a font.                |

#### Returns

[`PathGlyph`](#pathglyph)[]

---

<a id="pathrings"></a>

### pathRings()

> **pathRings**(`d`: `string`): [`MorphRing`](#morphring)[] \| `null`

Defined in: [animate/morph.ts:29](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/morph.ts#L29)

The closed rings of a path drawn with straight lines only (`M`, `L`,
`H`, `V` and `Z`, absolute or relative), or null when it draws a curve,
an arc, or a subpath left open.

#### Parameters

| Parameter | Type     | Description        |
| --------- | -------- | ------------------ |
| `d`       | `string` | The SVG path data. |

#### Returns

[`MorphRing`](#morphring)[] \| `null`

---

<a id="pathtextboxes"></a>

### pathTextBoxes()

> **pathTextBoxes**(`node`: [`TextNode`](#textnode)): [`PathTextBox`](#pathtextbox)[]

Defined in: [textPath.ts:260](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L260)

The boxes a path text's glyphs cover, in the node's local coordinates:
the line cut into pieces about one font size long, each turned to the
path and spanning 0.8em above the baseline to 0.2em below.

#### Parameters

| Parameter | Type                    | Description                |
| --------- | ----------------------- | -------------------------- |
| `node`    | [`TextNode`](#textnode) | A text node with a `path`. |

#### Returns

[`PathTextBox`](#pathtextbox)[]

---

<a id="patterntilesvg"></a>

### patternTileSvg()

> **patternTileSvg**(`token`: `string`): \{ `height`: `number`; `svg`: `string`; `width`: `number`; \} \| `null`

Defined in: [canvas/patternTile.ts:22](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/patternTile.ts#L22)

Builds standalone SVG markup for one tile of a `pattern:<json>` texture
token, plus the tile's pixel dimensions.

textures.js only knows how to emit SVG `<pattern>`s, which a Canvas 2D
context cannot consume directly. The Canvas backend rasterizes this markup
to an offscreen canvas and wraps it in a repeating `CanvasPattern` — the
pixel-for-pixel equivalent of the SVG backend's `url(#…)` pattern fill.

The token format matches what `SvgRenderer` materializes (and what
`Shape.texture()` emits): `{texture: "<class>", …textureConfig}`.

Returns `null` for a malformed or unknown token. Pure aside from building a
detached SVG element via the ambient `document` (browser or jsdom); nothing
is mounted.

#### Parameters

| Parameter | Type     |
| --------- | -------- |
| `token`   | `string` |

#### Returns

\{ `height`: `number`; `svg`: `string`; `width`: `number`; \} \| `null`

---

<a id="persisttrailnode"></a>

### persistTrailNode()

> **persistTrailNode**(`log`: [`TrailLog`](#traillog), `key`: `string` \| `number`, `t`: `number`): [`SceneNode`](#scenenode) \| `null`

Defined in: [animate/trailLog.ts:290](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L290)

Builds a mark's persistent-trail scene node (Canvas backend) at progress `t`.

#### Parameters

| Parameter | Type                    |
| --------- | ----------------------- |
| `log`     | [`TrailLog`](#traillog) |
| `key`     | `string` \| `number`    |
| `t`       | `number`                |

#### Returns

[`SceneNode`](#scenenode) \| `null`

---

<a id="placeglyphs"></a>

### placeGlyphs()

> **placeGlyphs**(`samples`: [`PathSamples`](#pathsamples), `start`: `number`, `glyphs`: [`PathGlyph`](#pathglyph)[]): [`PlacedGlyph`](#placedglyph)[]

Defined in: [textPath.ts:207](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L207)

Places pieces along a path one after another from `start`, each at the
point its midpoint reaches and turned to the path there. Pieces whose
midpoint falls off the path are left out, as SVG leaves them out.

#### Parameters

| Parameter | Type                          | Description                                               |
| --------- | ----------------------------- | --------------------------------------------------------- |
| `samples` | [`PathSamples`](#pathsamples) | The sampled path.                                         |
| `start`   | `number`                      | The distance along the path where the first piece begins. |
| `glyphs`  | [`PathGlyph`](#pathglyph)[]   | The pieces, in order (see `pathGlyphs`).                  |

#### Returns

[`PlacedGlyph`](#placedglyph)[]

---

<a id="pointatlength"></a>

### pointAtLength()

> **pointAtLength**(`samples`: [`PathSamples`](#pathsamples), `distance`: `number`): [`PathPoint`](#pathpoint) \| `null`

Defined in: [textPath.ts:101](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L101)

The point `distance` along a path and the path's direction there, or null
when the distance falls off either end.

#### Parameters

| Parameter  | Type                          | Description                  |
| ---------- | ----------------------------- | ---------------------------- |
| `samples`  | [`PathSamples`](#pathsamples) | The sampled path.            |
| `distance` | `number`                      | The distance along the path. |

#### Returns

[`PathPoint`](#pathpoint) \| `null`

---

<a id="resetinjectedboxes"></a>

### resetInjectedBoxes()

> **resetInjectedBoxes**(`node`: `Node` \| `null` \| `undefined`, `selectors`: readonly `string`[]): `void`

Defined in: [boxReset.ts:41](https://github.com/d3plus/d3plus/blob/main/packages/render/src/boxReset.ts#L41)

Registers `selectors` with the box-model reset in the document (or shadow
root) that holds `node`. Does nothing for a node that isn't attached yet.

#### Parameters

| Parameter   | Type                           |
| ----------- | ------------------------------ |
| `node`      | `Node` \| `null` \| _required_ |
| `selectors` | readonly `string`[]            |

#### Returns

`void`

---

<a id="rotatedboxbounds"></a>

### rotatedBoxBounds()

> **rotatedBoxBounds**(`box`: [`PathTextBox`](#pathtextbox)): `object`

Defined in: [textPath.ts:310](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L310)

The axis-aligned box around a rotated box's corners.

#### Parameters

| Parameter | Type                          | Description      |
| --------- | ----------------------------- | ---------------- |
| `box`     | [`PathTextBox`](#pathtextbox) | The rotated box. |

#### Returns

`object`

| Name     | Type     | Defined in                                                                                         |
| -------- | -------- | -------------------------------------------------------------------------------------------------- |
| `height` | `number` | [textPath.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L314) |
| `width`  | `number` | [textPath.ts:313](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L313) |
| `x`      | `number` | [textPath.ts:311](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L311) |
| `y`      | `number` | [textPath.ts:312](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L312) |

---

<a id="sametextlayout"></a>

### sameTextLayout()

> **sameTextLayout**(`a`: [`TextNode`](#textnode), `b`: [`TextNode`](#textnode)): `boolean`

Defined in: [animate/interpolate.ts:323](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L323)

Whether two text nodes draw the same text at the same place and size, along the same path.

#### Parameters

| Parameter | Type                    |
| --------- | ----------------------- |
| `a`       | [`TextNode`](#textnode) |
| `b`       | [`TextNode`](#textnode) |

#### Returns

`boolean`

---

<a id="samplepath"></a>

### samplePath()

> **samplePath**(`d`: `string`, `step?`: `number`): [`PathSamples`](#pathsamples)

Defined in: [textPath.ts:52](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L52)

Flattens an SVG path into points no more than `step` apart along its
curves, with the distance along the path to each. A closing `Z` returns to
the path's start. Results are cached by `d`.

#### Parameters

| Parameter | Type     | Default    | Description                                               |
| --------- | -------- | ---------- | --------------------------------------------------------- |
| `d`       | `string` | _required_ | The path's `d`.                                           |
| `step?`   | `number` | `2`        | The longest segment a curve is flattened into, in pixels. |

#### Returns

[`PathSamples`](#pathsamples)

---

<a id="seriespath"></a>

### seriesPath()

> **seriesPath**(`series`: [`PathSeries`](#pathseries)): `string`

Defined in: [animate/series.ts:16](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/series.ts#L16)

The SVG path a series draws: the line through its `top` points, or the
area between its `top` and `base` edges, with its curve. A point that
sits exactly on the one before it (as a point growing out of, or folding
into, its neighbor does at the ends of a tween) is drawn once, since
some curves (`monotoneX`) can't run through two points at one place.

#### Parameters

| Parameter | Type                        | Description       |
| --------- | --------------------------- | ----------------- |
| `series`  | [`PathSeries`](#pathseries) | The keyed points. |

#### Returns

`string`

---

<a id="setcanvasbackend"></a>

### setCanvasBackend()

> **setCanvasBackend**(`backend`: [`CanvasBackend`](#canvasbackend) \| `null`): `void`

Defined in: [canvas/backend.ts:58](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/backend.ts#L58)

Install the canvas backend `CanvasRenderer` uses. Pass `null` to restore the
default browser backend. Server code (e.g. `@d3plus/ssr`) installs a native
backend before rendering and restores the default afterward.

#### Parameters

| Parameter | Type                                        |
| --------- | ------------------------------------------- |
| `backend` | [`CanvasBackend`](#canvasbackend) \| `null` |

#### Returns

`void`

---

<a id="strongdirection"></a>

### strongDirection()

> **strongDirection**(`text`: `string`): `"ltr"` \| `"rtl"` \| `null`

Defined in: [textAlign.ts:74](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L74)

The direction of a string's first strongly-directional letter, or null
when it has none (digits, punctuation).

#### Parameters

| Parameter | Type     | Description         |
| --------- | -------- | ------------------- |
| `text`    | `string` | The string to read. |

#### Returns

`"ltr"` \| `"rtl"` \| `null`

---

<a id="textpathd"></a>

### textPathD()

> **textPathD**(`path`: [`TextPath`](#textpath)): `string`

Defined in: [textPath.ts:87](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L87)

The `d` an SVG `<textPath>` follows for a `TextPath`: the path itself, or
for `side: "right"` its flattened points in reverse.

#### Parameters

| Parameter | Type                    | Description      |
| --------- | ----------------------- | ---------------- |
| `path`    | [`TextPath`](#textpath) | The text's path. |

#### Returns

`string`

---

<a id="textpathsamples"></a>

### textPathSamples()

> **textPathSamples**(`path`: [`TextPath`](#textpath)): [`PathSamples`](#pathsamples)

Defined in: [textPath.ts:76](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L76)

The samples text follows for a `TextPath`: the path as drawn, or for
`side: "right"` the same path run backwards.

#### Parameters

| Parameter | Type                    | Description      |
| --------- | ----------------------- | ---------------- |
| `path`    | [`TextPath`](#textpath) | The text's path. |

#### Returns

[`PathSamples`](#pathsamples)

---

<a id="transitionorder"></a>

### transitionOrder()

> **transitionOrder**(`prev`: [`SceneNode`](#scenenode)[], `next`: [`SceneNode`](#scenenode)[]): [`SceneNode`](#scenenode)[]

Defined in: [animate/diff.ts:96](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L96)

The order to paint a sibling list in while it transitions: the target's
nodes in the target's order (so a node entering beneath its siblings,
such as a background, stays beneath them), and each exiting node right
after the nearest node before it in the previous list that is still
drawn, or first when none is. This is the order SVG's keyed join leaves
its elements in.

#### Parameters

| Parameter | Type                        | Description                    |
| --------- | --------------------------- | ------------------------------ |
| `prev`    | [`SceneNode`](#scenenode)[] | The previously drawn children. |
| `next`    | [`SceneNode`](#scenenode)[] | The target children.           |

#### Returns

[`SceneNode`](#scenenode)[]

---

<a id="visualorder"></a>

### visualOrder()

> **visualOrder**(`words`: `string`[], `rtl`: `boolean`): `number`[]

Defined in: [textAlign.ts:89](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L89)

The left-to-right order the words of a line appear in. Words run in the
line's direction, except that a run of words in the other direction keeps
its own order (as "New York" reads left to right in Arabic text). A word
with no letters takes the direction of the words around it when both
agree, and the line's direction otherwise.

#### Parameters

| Parameter | Type       | Description                           |
| --------- | ---------- | ------------------------------------- |
| `words`   | `string`[] | The line's words, in reading order.   |
| `rtl`     | `boolean`  | Whether the line reads right to left. |

#### Returns

`number`[]

## Variables

<a id="full_turn"></a>

### FULL\_TURN

> `const` **FULL\_TURN**: `number`

Defined in: [animate/interpolate.ts:43](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L43)

d3.pie()'s span — a wedge's own startAngle/endAngle are always within [0, FULL_TURN].

## Interfaces

<a id="alignedline"></a>

### AlignedLine

Defined in: [textAlign.ts:119](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L119)

A placed line: the x to draw it at, its width, and for a justified line each word's x.

#### Properties

| Property                             | Type       | Description                                                                                        | Defined in                                                                                           |
| ------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| <a id="property-width"></a> `width`  | `number`   | -                                                                                                  | [textAlign.ts:121](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L121) |
| <a id="property-wordx"></a> `wordX?` | `number`[] | Each word's x (read with the node's anchor and direction), in the order of `AlignLineInput.words`. | [textAlign.ts:123](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L123) |
| <a id="property-x"></a> `x`          | `number`   | -                                                                                                  | [textAlign.ts:120](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L120) |

---

<a id="alignlineinput"></a>

### AlignLineInput

Defined in: [textAlign.ts:109](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L109)

One line to place: its width, and for justified text its words and whether it ends a paragraph.

#### Properties

| Property                                           | Type       | Description                                                                                                               | Defined in                                                                                           |
| -------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| <a id="property-paragraphend"></a> `paragraphEnd?` | `boolean`  | Whether the line ends a paragraph (the last line, or one ending in a newline), which justified text leaves start-aligned. | [textAlign.ts:115](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L115) |
| <a id="property-width-1"></a> `width`              | `number`   | The line's rendered width.                                                                                                | [textAlign.ts:111](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L111) |
| <a id="property-words"></a> `words?`               | `object`[] | The line's words with their widths (not counting trailing spaces), for justified text.                                    | [textAlign.ts:113](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L113) |

---

<a id="arcgeometry"></a>

### ArcGeometry

Defined in: [scene.ts:391](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L391)

The polar parameters a Pie/Donut wedge's `d` was (or should be) built
from. Carrying these as plain numbers — not just the pre-serialized `d`
string — lets the animate layer interpolate a wedge geometrically (lerp
each number, rebuild `d` every frame via the real arc generator) instead
of morphing the `d` STRING itself: a generic point-resampling path
interpolator has no notion of "arc", so between two differently-curved
paths it visibly bulges/pinches the radius partway through the
transition. `@d3plus/render` depends on d3-shape already (every backend
ships it for Path/Geomap), so this is a pure-geometry utility, not a
chart-specific one.

#### Properties

| Property                                        | Type     | Defined in                                                                                   |
| ----------------------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| <a id="property-endangle"></a> `endAngle`       | `number` | [scene.ts:395](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L395) |
| <a id="property-innerradius"></a> `innerRadius` | `number` | [scene.ts:392](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L392) |
| <a id="property-outerradius"></a> `outerRadius` | `number` | [scene.ts:393](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L393) |
| <a id="property-padangle"></a> `padAngle?`      | `number` | [scene.ts:396](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L396) |
| <a id="property-startangle"></a> `startAngle`   | `number` | [scene.ts:394](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L394) |

---

<a id="areanode"></a>

### AreaNode

Defined in: [scene.ts:372](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L372)

Fields shared by every scene node.

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                     | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Inherited from                                                               | Defined in                                                                                   |
| ------------------------------------------------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-baseline"></a> `baseline`                    | \[`number`, `number`\][]                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:375](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L375) |
| <a id="property-curve"></a> `curve?`                         | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:376](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L376) |
| <a id="property-datum"></a> `datum?`                         | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-1"></a> `endAngle?`                 | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                 | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-gradientbounds"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                           | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                           | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                           | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                           | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-hit"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                     | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                           | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                           | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index"></a> `index?`                         | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                             | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                               | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                      | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-owners"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                    | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-shapetype"></a> `shapeType?`                 | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                   | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-1"></a> `startAngle?`             | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`). | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-topline"></a> `topline`                      | \[`number`, `number`\][]                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:374](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L374) |
| <a id="property-trail"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                        | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                             | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type"></a> `type`                            | `"area"`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:373](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L373) |
| <a id="property-z"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="ariaspec"></a>

### AriaSpec

Defined in: [scene.ts:176](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L176)

Accessibility metadata. The SVG backend applies these as role/aria-label
attributes; the Canvas backend has no per-node DOM and ignores them.

#### Properties

| Property                               | Type      | Defined in                                                                                   |
| -------------------------------------- | --------- | -------------------------------------------------------------------------------------------- |
| <a id="property-hidden"></a> `hidden?` | `boolean` | [scene.ts:179](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L179) |
| <a id="property-label"></a> `label?`   | `string`  | [scene.ts:178](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L178) |
| <a id="property-role"></a> `role?`     | `string`  | [scene.ts:177](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L177) |

---

<a id="canvasbackend"></a>

### CanvasBackend

Defined in: [canvas/backend.ts:20](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/backend.ts#L20)

The canvas surface `CanvasRenderer` paints into. A browser `HTMLCanvasElement`
and a native canvas both satisfy this; server backends return a native canvas
cast to `HTMLCanvasElement` (the renderer only touches DOM-specific members —
`style`, `className`, `remove`, listeners — behind the `dom` flag below).

#### Methods

<a id="createcanvas"></a>

##### createCanvas()

> **createCanvas**(`width`: `number`, `height`: `number`): `HTMLCanvasElement`

Defined in: [canvas/backend.ts:26](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/backend.ts#L26)

Create a drawing surface. The browser backend returns a detached
`<canvas>` (sized later by `resize`); native backends should honor the
passed dimensions.

###### Parameters

| Parameter | Type     |
| --------- | -------- |
| `width`   | `number` |
| `height`  | `number` |

###### Returns

`HTMLCanvasElement`

<a id="loadimage"></a>

##### loadImage()

> **loadImage**(`src`: `string`): `Promise`\<`HTMLImageElement`\>

Defined in: [canvas/backend.ts:28](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/backend.ts#L28)

Decode an image source (URL or `data:` URI) to a drawable, ready image.

###### Parameters

| Parameter | Type     |
| --------- | -------- |
| `src`     | `string` |

###### Returns

`Promise`\<`HTMLImageElement`\>

#### Properties

| Property                         | Type      | Description                                                                                                                                                                                                                                                                  | Defined in                                                                                                   |
| -------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| <a id="property-dom"></a> `dom?` | `boolean` | Whether created canvases are real DOM elements that can be inserted into a container, styled, and receive pointer listeners. Defaults to `true`. Server backends set this `false`: the renderer then skips all DOM mounting and interaction wiring and only produces pixels. | [canvas/backend.ts:35](https://github.com/d3plus/d3plus/blob/main/packages/render/src/canvas/backend.ts#L35) |

---

<a id="circlenode"></a>

### CircleNode

Defined in: [scene.ts:359](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L359)

Fields shared by every scene node.

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                       | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Inherited from                                                               | Defined in                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-1"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-1"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-cx"></a> `cx`                                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:361](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L361) |
| <a id="property-cy"></a> `cy`                                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:362](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L362) |
| <a id="property-datum-1"></a> `datum?`                         | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-2"></a> `endAngle?`                   | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow-1"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                 | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-gradientbounds-1"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-hit-1"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-1"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-1"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                     | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-1"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id-1"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-1"></a> `index?`                         | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-1"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                             | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-1"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                               | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-1"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                      | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-1"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-owners-1"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                    | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-1"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-r"></a> `r`                                    | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:363](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L363) |
| <a id="property-shapetype-1"></a> `shapeType?`                 | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                   | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-2"></a> `startAngle?`               | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`). | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-trail-1"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                        | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-1"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                             | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-1"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type-1"></a> `type`                            | `"circle"`                                | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:360](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L360) |
| <a id="property-z-1"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="drawoptions"></a>

### DrawOptions

Defined in: [Renderer.ts:22](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L22)

Per-frame options for a drawScene call. A duration of 0 (or omitted) commits
immediately; a positive duration animates from the previous scene.

#### Properties

| Property                                                   | Type                                | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Defined in                                                                                         |
| ---------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| <a id="property-duration"></a> `duration?`                 | `number`                            | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | [Renderer.ts:23](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L23)   |
| <a id="property-ease"></a> `ease?`                         | (`t`: `number`) => `number`         | Easing function mapping normalized time [0,1] → [0,1]; shared by both backends.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | [Renderer.ts:25](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L25)   |
| <a id="property-enterfrom"></a> `enterFrom?`               | [`TransitionRect`](#transitionrect) | Origin box flip-eligible entering nodes (rect/circle/area without an `interactionGroup` — chart body marks, not chrome) collapse FROM on this draw, instead of self-collapsing to their own center. Drives the drill-down "morph" transition (grow from the clicked parent's rect).                                                                                                                                                                                                                                                                                                                                                                                    | [Renderer.ts:48](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L48)   |
| <a id="property-enterfrombody"></a> `enterFromBody?`       | [`TransitionRect`](#transitionrect) | The full layout's reference box `enterFrom`-eligible nodes' own geometry is proportionally mapped FROM, into `enterFrom` (e.g. `viz._bodyRect` for the draw that resolved `enterFrom`) — so entering siblings scale together as one unit (a miniature of the whole layout growing out of the clicked parent's rect) rather than each individually filling `enterFrom`. Only consulted by node types/shapeTypes `collapseTo` opts into proportional mapping for (Treemap cells, Pack circles, Pie wedges); omit to keep every eligible node's plain "become `enterFrom`" behavior.                                                                                      | [Renderer.ts:60](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L60)   |
| <a id="property-exitto"></a> `exitTo?`                     | [`TransitionRect`](#transitionrect) | Target box flip-eligible exiting nodes collapse TO on this draw, instead of self-collapsing to their own center. Drives the drill-up morph (shrink into the reappearing parent's rect).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | [Renderer.ts:66](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L66)   |
| <a id="property-exittobody"></a> `exitToBody?`             | [`TransitionRect`](#transitionrect) | The `exitTo` counterpart of [DrawOptions.enterFromBody](#property-enterfrombody) — the OLD layout's reference box exiting nodes' own (frozen, pre-redraw) geometry is proportionally mapped FROM, into `exitTo`.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | [Renderer.ts:68](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L68)   |
| <a id="property-instantexitall"></a> `instantExitAll?`     | `boolean`                           | Removes every exiting node immediately, skipping its normal collapse animation entirely — the drill-up counterpart of `instantExitKey`, but for the WHOLE exit set rather than one key: a Back click's reunion always resolves to one parent's entire former child set exiting together, so there's no single key to name. Pairs with `instantEnterKey` so the reappearing parent instantly stands in for its vanished children instead of a cross-fade between them.                                                                                                                                                                                                  | [Renderer.ts:107](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L107) |
| <a id="property-instantexitkey"></a> `instantExitKey?`     | `string` \| `number`                | The key of a single exiting node to remove immediately, skipping its normal collapse animation entirely (not even at `duration: 0`'s snap-to- end — it's simply never drawn again, at any `t`). Used for the exact node a drill-down morph's `enterFrom` was captured from: since the entering nodes already start by filling that same box, the exiting original would otherwise render on top of them (exits paint after enters) while it animates its own, separate collapse — a visible double-image for the whole transition. Leave unset for every other exit, which keeps its normal animated collapse.                                                         | [Renderer.ts:80](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L80)   |
| <a id="property-onend"></a> `onEnd?`                       | () => `void`                        | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | [Renderer.ts:28](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L28)   |
| <a id="property-onframe"></a> `onFrame?`                   | (`t`: `number`) => `void`           | Called on each committed frame (Canvas) or transition tick (SVG).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | [Renderer.ts:27](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L27)   |
| <a id="property-reunionenterfrom"></a> `reunionEnterFrom?` | [`TransitionRect`](#transitionrect) | The box `reunionEnterKey`'s node starts from — see its doc for why.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | [Renderer.ts:97](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L97)   |
| <a id="property-reunionenterkey"></a> `reunionEnterKey?`   | `string` \| `number`                | The key of a single entering node that starts from `reunionEnterFrom` instead of collapsing in from its own center. Used for the drill-up morph's reunion node (the reappearing parent a Back click found a match for): it starts at the FULL size its former children currently occupy (`reunionEnterFrom` — the old, pre-Back body rect) and animates DOWN to its own real target geometry, at full opacity throughout (no fade) — the mirror of a forward click's entering children starting confined within the clicked parent's box and growing outward. Leave unset for every other entering node, which keeps its normal animated (collapse-from-center) enter. | [Renderer.ts:93](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L93)   |
| <a id="property-sequence"></a> `sequence?`                 | `number`                            | Monotonic timeline value for this draw (e.g. the current period). Orders persistent motion trails in time: a higher value than the last draw grows the trail forward, a lower one rewinds it. Omit when there's no timeline.                                                                                                                                                                                                                                                                                                                                                                                                                                           | [Renderer.ts:34](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L34)   |
| <a id="property-trailcatchup"></a> `trailCatchup?`         | [`TrailCatchup`](#trailcatchup)[]   | Positions of trailed marks at the intermediate periods a multi-period forward jump skipped, in ascending order, so a persistent trail bends through them instead of drawing one coarse straight segment. Committed before `sequence`.                                                                                                                                                                                                                                                                                                                                                                                                                                  | [Renderer.ts:41](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L41)   |

---

<a id="enterwindow"></a>

### EnterWindow

Defined in: [scene.ts:338](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L338)

The share of a transition's eased progress (0–1) an entering node animates over. See `NodeBase.enterWindow`.

#### Properties

| Property                            | Type     | Defined in                                                                                   |
| ----------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| <a id="property-end"></a> `end`     | `number` | [scene.ts:340](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L340) |
| <a id="property-start"></a> `start` | `number` | [scene.ts:339](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L339) |

---

<a id="fadeswap"></a>

### FadeSwap

Defined in: [scene.ts:590](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L590)

The fade-out and fade-in windows of a `TextNode.fadeSwap`, as shares (0–1) of a transition's eased progress.

#### Properties

| Property                        | Type     | Defined in                                                                                   |
| ------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| <a id="property-in"></a> `in`   | `number` | [scene.ts:592](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L592) |
| <a id="property-out"></a> `out` | `number` | [scene.ts:591](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L591) |

---

<a id="fitrect"></a>

### FitRect

Defined in: [preserveAspectRatio.ts:13](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L13)

An axis-aligned rectangle.

#### Properties

| Property                              | Type     | Defined in                                                                                                             |
| ------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| <a id="property-height"></a> `height` | `number` | [preserveAspectRatio.ts:17](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L17) |
| <a id="property-width-2"></a> `width` | `number` | [preserveAspectRatio.ts:16](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L16) |
| <a id="property-x-1"></a> `x`         | `number` | [preserveAspectRatio.ts:14](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L14) |
| <a id="property-y"></a> `y`           | `number` | [preserveAspectRatio.ts:15](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L15) |

---

<a id="fliptransition"></a>

### FlipTransition

Defined in: [animate/diff.ts:129](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L129)

The drill-morph override for one draw: the box entering nodes collapse
FROM and/or exiting nodes collapse TO, in place of their own degenerate
center. See `DrawOptions.enterFrom`/`exitTo`.

#### Properties

| Property                                                     | Type                                | Description                         | Defined in                                                                                                 |
| ------------------------------------------------------------ | ----------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| <a id="property-enterfrom-1"></a> `enterFrom?`               | [`TransitionRect`](#transitionrect) | -                                   | [animate/diff.ts:130](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L130) |
| <a id="property-enterfrombody-1"></a> `enterFromBody?`       | [`TransitionRect`](#transitionrect) | -                                   | [animate/diff.ts:131](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L131) |
| <a id="property-exitto-1"></a> `exitTo?`                     | [`TransitionRect`](#transitionrect) | -                                   | [animate/diff.ts:132](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L132) |
| <a id="property-exittobody-1"></a> `exitToBody?`             | [`TransitionRect`](#transitionrect) | -                                   | [animate/diff.ts:133](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L133) |
| <a id="property-instantexitall-1"></a> `instantExitAll?`     | `boolean`                           | See `DrawOptions.instantExitAll`.   | [animate/diff.ts:141](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L141) |
| <a id="property-instantexitkey-1"></a> `instantExitKey?`     | `string` \| `number`                | See `DrawOptions.instantExitKey`.   | [animate/diff.ts:135](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L135) |
| <a id="property-reunionenterfrom-1"></a> `reunionEnterFrom?` | [`TransitionRect`](#transitionrect) | See `DrawOptions.reunionEnterFrom`. | [animate/diff.ts:139](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L139) |
| <a id="property-reunionenterkey-1"></a> `reunionEnterKey?`   | `string` \| `number`                | See `DrawOptions.reunionEnterKey`.  | [animate/diff.ts:137](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L137) |

---

<a id="fontspec"></a>

### FontSpec

Defined in: [scene.ts:111](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L111)

Resolved font metrics for a TextNode. Text is laid out (wrapped, positioned)
during scene construction, so backends only paint pre-computed lines.

#### Properties

| Property                                     | Type                                        | Description                                              | Defined in                                                                                   |
| -------------------------------------------- | ------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-anchor"></a> `anchor?`       | `"start"` \| `"middle"` \| `"end"`          | -                                                        | [scene.ts:116](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L116) |
| <a id="property-baseline-1"></a> `baseline?` | `"middle"` \| `"alphabetic"` \| `"hanging"` | -                                                        | [scene.ts:117](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L117) |
| <a id="property-dir"></a> `dir?`             | `"ltr"` \| `"rtl"`                          | Writing direction; SVG maps this to the `dir` attribute. | [scene.ts:119](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L119) |
| <a id="property-family"></a> `family?`       | `string`                                    | -                                                        | [scene.ts:112](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L112) |
| <a id="property-size"></a> `size?`           | `number`                                    | -                                                        | [scene.ts:113](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L113) |
| <a id="property-style"></a> `style?`         | [`FontStyle`](#fontstyle)                   | -                                                        | [scene.ts:115](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L115) |
| <a id="property-weight"></a> `weight?`       | `string` \| `number`                        | -                                                        | [scene.ts:114](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L114) |

---

<a id="groupdiff"></a>

### GroupDiff

Defined in: [animate/diff.ts:58](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L58)

The result of matching two child lists by key: nodes to add (enter), nodes
present in both (update, as [previous, next] pairs), and nodes to remove (exit).

#### Properties

| Property                              | Type                                                       | Defined in                                                                                               |
| ------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| <a id="property-enter"></a> `enter`   | [`SceneNode`](#scenenode)[]                                | [animate/diff.ts:59](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L59) |
| <a id="property-exit"></a> `exit`     | [`SceneNode`](#scenenode)[]                                | [animate/diff.ts:61](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L61) |
| <a id="property-update"></a> `update` | \[[`SceneNode`](#scenenode), [`SceneNode`](#scenenode)\][] | [animate/diff.ts:60](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/diff.ts#L60) |

---

<a id="groupnode"></a>

### GroupNode

Defined in: [scene.ts:634](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L634)

A transform/clip container; mirrors the nested <g> structure of the SVG output.

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                       | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Inherited from                                                               | Defined in                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-2"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-2"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-children"></a> `children`                      | [`SceneNode`](#scenenode)[]               | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:636](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L636) |
| <a id="property-clip"></a> `clip?`                             | [`ClipShape`](#clipshape)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:637](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L637) |
| <a id="property-datum-2"></a> `datum?`                         | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-3"></a> `endAngle?`                   | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow-2"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                 | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-gradientbounds-2"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-hit-2"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-2"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-2"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                     | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-2"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id-2"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-2"></a> `index?`                         | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-2"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                             | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-2"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                               | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-2"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                      | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-2"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-owners-2"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                    | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-2"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-shapetype-2"></a> `shapeType?`                 | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                   | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-3"></a> `startAngle?`               | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`). | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-trail-2"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                        | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-2"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                             | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-2"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type-2"></a> `type`                            | `"group"`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:635](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L635) |
| <a id="property-z-2"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="htmloverlaynode"></a>

### HtmlOverlayNode

Defined in: [scene.ts:659](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L659)

Embedded HTML at an absolute pixel position over the scene. The renderer
mounts the HTML in a sibling `<div>` (NOT inside the SVG) positioned via
CSS. Backends that can't host DOM (pure-Canvas-export, server-side
rendering) skip these nodes — chart logic that depends on HTML overlays
(zoom controls, attribution links, the Tooltip portal) must degrade
gracefully when picked up by a non-DOM backend.

The `html` field is rendered as HTML (innerHTML). Callers that need
user-supplied text MUST sanitize before assigning.

Serializability note: `onMount` is the documented escape from the
"scene is pure data" principle. Pure scene types use no functions;
HtmlOverlay is the explicit interactive surface and accepts a callback
for post-mount event wiring (e.g. zoom control buttons). Renderers call
it once after the host div is first appended, and again on each update
so consumers can re-bind handlers if they replace innerHTML. Consumers
are responsible for idempotent wiring (remove old listeners first).

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                       | Type                                                                              | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Inherited from                                                               | Defined in                                                                                   |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-3"></a> `aboveRaised?`             | `boolean`                                                                         | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                                  | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-3"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                                                           | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-classname"></a> `className?`                   | `string`                                                                          | Optional CSS class names applied to the host <div>.                                                                                                                                                                                                                                                                                                                                                                                                                                   | -                                                                            | [scene.ts:672](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L672) |
| <a id="property-datum-3"></a> `datum?`                         | `DataPoint`                                                                       | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                                                  | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-4"></a> `endAngle?`                   | `number`                                                                          | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow-3"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)                                                     | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                                     | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-events"></a> `events?`                         | `Record`\<`string`, `Partial`\<`Record`\<`string`, (`e`: `Event`) => `void`\>\>\> | Declarative event wiring — a record of CSS-selector → event-name → handler. The renderer attaches one listener per (selector, event) pair and dispatches by `event.target.closest(selector)` matching. Prefer this over `onMount` for click/hover/keyboard wiring: the declarative form is serializable, survives scene snapshots, and keeps closures off the scene primitive. Example: events: { ".zoom-in": {click: e => viz.zoomIn()}, ".zoom-out": {click: e => viz.zoomOut()}, } | -                                                                            | [scene.ts:689](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L689) |
| <a id="property-gradientbounds-3"></a> `gradientBounds?`       | `object`                                                                          | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                                               | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                                                          | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                                                          | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                                                          | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                                                          | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-height-1"></a> `height?`                       | `number`                                                                          | Optional explicit height (defaults to content-driven).                                                                                                                                                                                                                                                                                                                                                                                                                                | -                                                                            | [scene.ts:668](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L668) |
| <a id="property-hit-3"></a> `hit?`                             | [`HitShape`](#hitshape)                                                           | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-3"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>                                                   | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-3"></a> `hoverMatch?`               | `object`                                                                          | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                                         | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                                                          | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                                                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-3"></a> `hoverPaint?`               | [`Paint`](#paint)                                                                 | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-html"></a> `html`                              | `string`                                                                          | Raw HTML (innerHTML) for the overlay. Caller is responsible for sanitization.                                                                                                                                                                                                                                                                                                                                                                                                         | -                                                                            | [scene.ts:670](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L670) |
| <a id="property-id-3"></a> `id?`                               | `string`                                                                          | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-3"></a> `index?`                         | `number`                                                                          | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-3"></a> `interactionGroup?`   | `string`                                                                          | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-3"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[]                                         | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                                                   | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-3"></a> `interactive?`             | `boolean`                                                                         | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                                          | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-3"></a> `key`                              | `string` \| `number`                                                              | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                                        | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-onmount"></a> `onMount?`                       | (`el`: `HTMLDivElement`) => `void`                                                | Optional callback fired ONCE after the overlay's host `<div>` is first created — AFTER `innerHTML` / `style` / `dimensions` are written so the consumer can `host.querySelector(...)` inside the callback. Prefer `events` over `onMount` when possible; this is the escape hatch for non-event setup (e.g. instantiating a third-party widget on the host element).                                                                                                                  | -                                                                            | [scene.ts:698](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L698) |
| <a id="property-onupdate"></a> `onUpdate?`                     | (`el`: `HTMLDivElement`) => `void`                                                | Optional callback fired on EVERY draw (including the first). Mirror of `onMount` for state that must reflect each render's data — typically reading `node.html` is enough and you don't need this. Use when listeners must rebind because their closures captured stale-by-design state.                                                                                                                                                                                              | -                                                                            | [scene.ts:707](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L707) |
| <a id="property-owners-3"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]                                                     | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                                        | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-3"></a> `paint?`                         | [`Paint`](#paint)                                                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-shapetype-3"></a> `shapeType?`                 | `string`                                                                          | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-4"></a> `startAngle?`               | `number`                                                                          | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`).                     | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-style-1"></a> `style?`                         | `Record`\<`string`, `string` \| `number`\>                                        | Optional inline-style key/value record applied to the host <div>.                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:674](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L674) |
| <a id="property-trail-3"></a> `trail?`                         | `boolean`                                                                         | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                                            | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-3"></a> `trailPersist?`           | `number` \| `boolean`                                                             | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                                                 | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-3"></a> `transform?`                 | [`Transform`](#transform)                                                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type-3"></a> `type`                            | `"htmlOverlay"`                                                                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | -                                                                            | [scene.ts:660](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L660) |
| <a id="property-width-3"></a> `width?`                         | `number`                                                                          | Optional explicit width (defaults to content-driven).                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:666](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L666) |
| <a id="property-x-2"></a> `x`                                  | `number`                                                                          | Top-left x position in scene coordinates.                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:662](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L662) |
| <a id="property-y-1"></a> `y`                                  | `number`                                                                          | Top-left y position in scene coordinates.                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:664](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L664) |
| <a id="property-z-3"></a> `z?`                                 | `number`                                                                          | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="imagenode"></a>

### ImageNode

Defined in: [scene.ts:493](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L493)

Fields shared by every scene node.

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                         | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Inherited from                                                               | Defined in                                                                                   |
| ---------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-4"></a> `aboveRaised?`               | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-4"></a> `aria?`                             | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-datum-4"></a> `datum?`                           | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-5"></a> `endAngle?`                     | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow-4"></a> `enterWindow?`               | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                 | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-gradientbounds-4"></a> `gradientBounds?`         | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                               | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                               | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                               | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                               | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-height-2"></a> `height`                          | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:498](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L498) |
| <a id="property-hit-4"></a> `hit?`                               | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-4"></a> `hoverKeys?`                   | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-4"></a> `hoverMatch?`                 | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                     | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                               | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                               | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-4"></a> `hoverPaint?`                 | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-href"></a> `href`                                | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:499](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L499) |
| <a id="property-id-4"></a> `id?`                                 | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-4"></a> `index?`                           | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-4"></a> `interactionGroup?`     | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                             | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-4"></a> `interactionPoints?`   | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                               | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-4"></a> `interactive?`               | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                      | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-4"></a> `key`                                | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-owners-4"></a> `owners?`                         | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                    | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-4"></a> `paint?`                           | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-preserveaspectratio"></a> `preserveAspectRatio?` | `string`                                  | SVG `preserveAspectRatio` value controlling how the image fits its `width`×`height` box: `none` stretches it, and an alignment (`xMinYMin` … `xMaxYMax`) with `meet` (CSS `contain`, the default) or `slice` (CSS `cover`) places it. Passed straight through by the SVG backend; the Canvas backend reads it the same way (see `parsePreserveAspectRatio`). Omitted or invalid = the SVG default, `xMidYMid meet`.                                               | -                                                                            | [scene.ts:509](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L509) |
| <a id="property-shapetype-4"></a> `shapeType?`                   | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                   | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-5"></a> `startAngle?`                 | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`). | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-trail-4"></a> `trail?`                           | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                        | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-4"></a> `trailPersist?`             | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                             | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-4"></a> `transform?`                   | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type-4"></a> `type`                              | `"image"`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:494](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L494) |
| <a id="property-width-4"></a> `width`                            | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:497](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L497) |
| <a id="property-x-3"></a> `x`                                    | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:495](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L495) |
| <a id="property-y-2"></a> `y`                                    | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:496](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L496) |
| <a id="property-z-4"></a> `z?`                                   | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="interactionpoint"></a>

### InteractionPoint

Defined in: [scene.ts:186](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L186)

One point of a multi-point shape (Line/Area): its position in pre-zoom
content space and the source datum it came from.

#### Properties

| Property                              | Type        | Defined in                                                                                   |
| ------------------------------------- | ----------- | -------------------------------------------------------------------------------------------- |
| <a id="property-datum-5"></a> `datum` | `DataPoint` | [scene.ts:189](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L189) |
| <a id="property-index-5"></a> `index` | `number`    | [scene.ts:190](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L190) |
| <a id="property-x-4"></a> `x`         | `number`    | [scene.ts:187](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L187) |
| <a id="property-y-3"></a> `y`         | `number`    | [scene.ts:188](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L188) |

---

<a id="linenode"></a>

### LineNode

Defined in: [scene.ts:366](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L366)

Fields shared by every scene node.

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                       | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Inherited from                                                               | Defined in                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-5"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-5"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-curve-1"></a> `curve?`                         | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:369](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L369) |
| <a id="property-datum-6"></a> `datum?`                         | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-6"></a> `endAngle?`                   | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow-5"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                 | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-gradientbounds-5"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-hit-5"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-5"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-5"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                     | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-5"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id-5"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-6"></a> `index?`                         | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-5"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                             | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-5"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                               | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-5"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                      | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-5"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-owners-5"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                    | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-5"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-points"></a> `points`                          | \[`number`, `number`\][]                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:368](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L368) |
| <a id="property-shapetype-5"></a> `shapeType?`                 | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                   | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-6"></a> `startAngle?`               | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`). | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-trail-5"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                        | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-5"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                             | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-5"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type-5"></a> `type`                            | `"line"`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:367](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L367) |
| <a id="property-z-5"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="nodebase"></a>

### NodeBase

Defined in: [scene.ts:209](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L209)

Fields shared by every scene node.

#### Extended by

- [`RectNode`](#rectnode)
- [`CircleNode`](#circlenode)
- [`LineNode`](#linenode)
- [`AreaNode`](#areanode)
- [`PathNode`](#pathnode)
- [`ImageNode`](#imagenode)
- [`TextNode`](#textnode)
- [`GroupNode`](#groupnode)
- [`HtmlOverlayNode`](#htmloverlaynode)

#### Properties

| Property                                                       | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Defined in                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-6"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                              | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-6"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-datum-7"></a> `datum?`                         | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                              | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-7"></a> `endAngle?`                   | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow-6"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                 | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-gradientbounds-6"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                           | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-hit-6"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-6"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                       | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-6"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                     | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-6"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                      | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id-6"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-7"></a> `index?`                         | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-6"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                             | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-6"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                               | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-6"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                      | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-6"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                    | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-owners-6"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                    | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-6"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-shapetype-6"></a> `shapeType?`                 | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                   | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-7"></a> `startAngle?`               | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`). | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-trail-6"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                        | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-6"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                             | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-6"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-z-6"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                      | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="paint"></a>

### Paint

Defined in: [scene.ts:22](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L22)

A fully-resolved paint description. No accessor functions survive into a scene —
every value here is a concrete primitive computed during scene construction,
which is what lets a backend paint without re-running data accessors.

#### Properties

| Property                                                 | Type                                | Description                                                                                                                                                                                                                                                                         | Defined in                                                                                 |
| -------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| <a id="property-fill"></a> `fill?`                       | `string`                            | Resolved color, or a serializable special-fill token a backend materializes: `pattern:<json>` for a textures.js texture, or `gradient:<json>` for a [SceneGradient](#scenegradient). Tokens keep the scene free of `url(#…)` references that only resolve against one SVG document. | [scene.ts:29](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L29) |
| <a id="property-fillopacity"></a> `fillOpacity?`         | `number`                            | -                                                                                                                                                                                                                                                                                   | [scene.ts:30](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L30) |
| <a id="property-opacity"></a> `opacity?`                 | `number`                            | Node-level alpha. Hover/active dimming is expressed here, not via DOM surgery.                                                                                                                                                                                                      | [scene.ts:40](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L40) |
| <a id="property-shaperendering"></a> `shapeRendering?`   | `string`                            | -                                                                                                                                                                                                                                                                                   | [scene.ts:38](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L38) |
| <a id="property-stroke"></a> `stroke?`                   | `string`                            | -                                                                                                                                                                                                                                                                                   | [scene.ts:31](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L31) |
| <a id="property-strokedasharray"></a> `strokeDasharray?` | `number`[]                          | Normalized to numbers (the SVG Shape stores this as a string).                                                                                                                                                                                                                      | [scene.ts:35](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L35) |
| <a id="property-strokelinecap"></a> `strokeLinecap?`     | `"butt"` \| `"round"` \| `"square"` | -                                                                                                                                                                                                                                                                                   | [scene.ts:36](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L36) |
| <a id="property-strokeopacity"></a> `strokeOpacity?`     | `number`                            | -                                                                                                                                                                                                                                                                                   | [scene.ts:33](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L33) |
| <a id="property-strokewidth"></a> `strokeWidth?`         | `number`                            | -                                                                                                                                                                                                                                                                                   | [scene.ts:32](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L32) |
| <a id="property-vectoreffect"></a> `vectorEffect?`       | `"none"` \| `"non-scaling-stroke"`  | -                                                                                                                                                                                                                                                                                   | [scene.ts:37](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L37) |

---

<a id="pathglyph"></a>

### PathGlyph

Defined in: [textPath.ts:128](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L128)

One piece of text placed along a path, or a gap (empty text) between words.

#### Properties

| Property                                | Type               | Description                                                                                                                  | Defined in                                                                                         |
| --------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| <a id="property-advance"></a> `advance` | `number`           | -                                                                                                                            | [textPath.ts:130](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L130) |
| <a id="property-dir-1"></a> `dir?`      | `"ltr"` \| `"rtl"` | The direction of the word the piece comes from, which a canvas draws it in (so brackets mirror only in right-to-left words). | [textPath.ts:132](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L132) |
| <a id="property-font"></a> `font?`      | `string`           | The run's font, when the line has styled runs.                                                                               | [textPath.ts:134](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L134) |
| <a id="property-text"></a> `text`       | `string`           | -                                                                                                                            | [textPath.ts:129](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L129) |

---

<a id="pathnode"></a>

### PathNode

Defined in: [scene.ts:415](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L415)

Pre-serialized SVG path data (the Path shape, Geomap, d3-geo output).

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                       | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Inherited from                                                               | Defined in                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-7"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-arc"></a> `arc?`                               | [`ArcGeometry`](#arcgeometry)             | This wedge's own current polar parameters (Pie/Donut only) — see [ArcGeometry](#arcgeometry).                                                                                                                                                                                                                                                                                                                                                                                                                                              | -                                                                            | [scene.ts:440](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L440) |
| <a id="property-aria-7"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-d"></a> `d`                                    | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:417](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L417) |
| <a id="property-datum-8"></a> `datum?`                         | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-emphasis"></a> `emphasis?`                     | `object`                                  | What hover and active emphasis change on this path beyond the thicker, darker stroke every emphasized mark takes: the `d` it is drawn with under each (an edge cut back inside its larger arrowheads, an arrowhead grown with its edge's stroke), and whether it is a filled glyph (an arrowhead) whose fill darkens instead of gaining an outline. Interaction metadata only — backends never read it for drawing.                                                                                                                        | -                                                                            | [scene.ts:435](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L435) |
| `emphasis.d?`                                                  | `object`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:436](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L436) |
| `emphasis.d.active?`                                           | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:436](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L436) |
| `emphasis.d.hover?`                                            | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:436](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L436) |
| `emphasis.fill?`                                               | `boolean`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:437](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L437) |
| <a id="property-endangle-8"></a> `endAngle?`                   | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterarc"></a> `enterArc?`                     | [`ArcGeometry`](#arcgeometry)             | Where this wedge starts whenever it enters: the chart's own collapsed start (e.g. a Sunburst arc sweeping back in from 0 or 2π on zoom-out). It grows from there at its own opacity, interpolated numerically against `arc`, instead of fading in where it lands.                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:482](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L482) |
| <a id="property-enterd"></a> `enterD?`                         | `string`                                  | Where this path starts whenever it enters: the chart's own collapsed `d` (e.g. a Violin's outline flattened onto its center line), with the same commands and point count as `d` so it morphs point by point. It grows from there at its own opacity instead of fading in where it lands. An `"Area"` path also sinks back onto it as it exits.                                                                                                                                                                                            | -                                                                            | [scene.ts:490](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L490) |
| <a id="property-enterwindow-7"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                                                                                          | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-flipfromarc"></a> `flipFromArc?`               | [`ArcGeometry`](#arcgeometry)             | A chart-computed override for the drill-morph enter start (see `collapseTo`'s `shapeType: "Pie"` case): this wedge's real polar parameters, already confined to the clicked parent's angular range at full final radius — interpolated numerically against `arc` (angle by angle, exact radius throughout) instead of `collapseTo`'s generic shared-transform fallback, since only the chart that owns the arc generator can construct a geometrically real "narrower slice of the same arc" shape.                                        | -                                                                            | [scene.ts:458](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L458) |
| <a id="property-gradientbounds-7"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-hit-7"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-7"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-7"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-7"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                                                                                               | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id-7"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                                                                                         | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-8"></a> `index?`                         | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-7"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-7"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                        | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-7"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                                                                                               | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-7"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-morph"></a> `morph?`                           | `boolean`                                 | Tweens a change of `d` as a polygon morph (see `morphPathD`): the rings of the old and new outlines are paired and resampled, so a region's outline turns into a circle or square and back without folding over itself. Read from the new node.                                                                                                                                                                                                                                                                                            | -                                                                            | [scene.ts:447](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L447) |
| <a id="property-owners-7"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                                                                                             | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-7"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-reunionfromarc"></a> `reunionFromArc?`         | [`ArcGeometry`](#arcgeometry)             | The drill-UP counterpart of `flipFromArc`, for the reappearing parent wedge a Back click's reunion resolved (`DrawOptions.reunionEnterKey`): a full circle (startAngle 0, endAngle a full turn) at this wedge's own real radii — "instantly" showing the full layout its children currently occupy (a filled-in ring/disc, matching how a Treemap reunion parent starts at the FULL body rect its children occupied), then animating the angles down to its own real slice. Interpolated numerically against `arc`, same as `flipFromArc`. | -                                                                            | [scene.ts:469](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L469) |
| <a id="property-series"></a> `series?`                         | [`PathSeries`](#pathseries)               | The keyed points `d` is the line (or, with a `base`, the area) through. When a path's previous and next draws both carry one, it tweens point by point by key: a kept point slides to its new place, a new point grows out of its nearest kept neighbor, and a dropped point folds into its nearest kept neighbor, with `d` rebuilt from the points each frame. Streaming data then slides along instead of morphing.                                                                                                                      | -                                                                            | [scene.ts:426](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L426) |
| <a id="property-shapetype-7"></a> `shapeType?`                 | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                            | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-8"></a> `startAngle?`               | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`).                                                                          | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-sweep"></a> `sweep?`                           | `object`                                  | The full angular range this wedge's ring spans (Pie/Donut only), when it isn't one turn from 12 o'clock: a wedge entering or exiting without a drill grows from, or shrinks into, whichever end of it is nearer.                                                                                                                                                                                                                                                                                                                           | -                                                                            | [scene.ts:475](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L475) |
| `sweep.endAngle`                                               | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:475](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L475) |
| `sweep.startAngle`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:475](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L475) |
| <a id="property-trail-7"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-7"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                                                                                                      | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-7"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type-6"></a> `type`                            | `"path"`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | -                                                                            | [scene.ts:416](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L416) |
| <a id="property-z-7"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                                                                                               | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="pathpoint"></a>

### PathPoint

Defined in: [textPath.ts:22](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L22)

A point on a path and the path's direction there, in radians.

#### Properties

| Property                            | Type     | Defined in                                                                                       |
| ----------------------------------- | -------- | ------------------------------------------------------------------------------------------------ |
| <a id="property-angle"></a> `angle` | `number` | [textPath.ts:25](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L25) |
| <a id="property-x-5"></a> `x`       | `number` | [textPath.ts:23](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L23) |
| <a id="property-y-4"></a> `y`       | `number` | [textPath.ts:24](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L24) |

---

<a id="pathsamples"></a>

### PathSamples

Defined in: [textPath.ts:13](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L13)

A path flattened into points, with the distance along the path to each.

#### Properties

| Property                                | Type                     | Description                                                    | Defined in                                                                                       |
| --------------------------------------- | ------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| <a id="property-lengths"></a> `lengths` | `number`[]               | The distance along the path to each point (`lengths[0]` is 0). | [textPath.ts:16](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L16) |
| <a id="property-points-1"></a> `points` | \[`number`, `number`\][] | -                                                              | [textPath.ts:14](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L14) |
| <a id="property-total"></a> `total`     | `number`                 | The path's length.                                             | [textPath.ts:18](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L18) |

---

<a id="pathseries"></a>

### PathSeries

Defined in: [scene.ts:403](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L403)

The keyed points a line or area path's `d` is drawn through, in the
path's own (transform-local) space. See `PathNode.series`.

#### Properties

| Property                               | Type                     | Description                                                         | Defined in                                                                                   |
| -------------------------------------- | ------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-base"></a> `base?`     | \[`number`, `number`\][] | An area's base edge, point for point with `top`; absent for a line. | [scene.ts:409](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L409) |
| <a id="property-curve-2"></a> `curve?` | `string`                 | The curve the path is drawn with (see `curveFor`).                  | [scene.ts:411](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L411) |
| <a id="property-keys"></a> `keys`      | (`string` \| `number`)[] | Each point's stable key (such as its x value), in drawing order.    | [scene.ts:405](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L405) |
| <a id="property-top"></a> `top`        | \[`number`, `number`\][] | The line's points, or an area's top edge.                           | [scene.ts:407](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L407) |

---

<a id="pathtextbox"></a>

### PathTextBox

Defined in: [textPath.ts:233](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L233)

A rotated box, by its center, size, and turn in degrees.

#### Properties

| Property                                | Type     | Defined in                                                                                         |
| --------------------------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| <a id="property-angle-1"></a> `angle`   | `number` | [textPath.ts:238](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L238) |
| <a id="property-height-3"></a> `height` | `number` | [textPath.ts:237](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L237) |
| <a id="property-width-5"></a> `width`   | `number` | [textPath.ts:236](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L236) |
| <a id="property-x-6"></a> `x`           | `number` | [textPath.ts:234](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L234) |
| <a id="property-y-5"></a> `y`           | `number` | [textPath.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L235) |

---

<a id="pickresult"></a>

### PickResult

Defined in: [Renderer.ts:123](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L123)

The outcome of a hit-test: the topmost interactive node at a point.

#### Properties

| Property                               | Type                      | Defined in                                                                                         |
| -------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------- |
| <a id="property-datum-9"></a> `datum?` | `DataPoint`               | [Renderer.ts:125](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L125) |
| <a id="property-index-9"></a> `index?` | `number`                  | [Renderer.ts:126](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L126) |
| <a id="property-node"></a> `node`      | [`SceneNode`](#scenenode) | [Renderer.ts:124](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L124) |

---

<a id="placedglyph"></a>

### PlacedGlyph

Defined in: [textPath.ts:190](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L190)

A piece of text placed on a path: its center point on the path and its turn, in radians.

#### Properties

| Property                              | Type               | Defined in                                                                                         |
| ------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------- |
| <a id="property-angle-2"></a> `angle` | `number`           | [textPath.ts:195](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L195) |
| <a id="property-dir-2"></a> `dir?`    | `"ltr"` \| `"rtl"` | [textPath.ts:192](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L192) |
| <a id="property-font-1"></a> `font?`  | `string`           | [textPath.ts:196](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L196) |
| <a id="property-text-1"></a> `text`   | `string`           | [textPath.ts:191](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L191) |
| <a id="property-x-7"></a> `x`         | `number`           | [textPath.ts:193](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L193) |
| <a id="property-y-6"></a> `y`         | `number`           | [textPath.ts:194](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textPath.ts#L194) |

---

<a id="preserveaspectratio"></a>

### PreserveAspectRatio

Defined in: [preserveAspectRatio.ts:5](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L5)

A parsed SVG `preserveAspectRatio` value.

#### Properties

| Property                                        | Type                                                                                      | Description                                                           | Defined in                                                                                                           |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| <a id="property-align"></a> `align`             | `"none"` \| \{ `x`: [`AspectAlign`](#aspectalign); `y`: [`AspectAlign`](#aspectalign); \} | `"none"` stretches the image to its box; otherwise its x/y alignment. | [preserveAspectRatio.ts:7](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L7) |
| <a id="property-meetorslice"></a> `meetOrSlice` | `"meet"` \| `"slice"`                                                                     | `meet` fits the whole image inside the box, `slice` covers the box.   | [preserveAspectRatio.ts:9](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L9) |

---

<a id="rectnode"></a>

### RectNode

Defined in: [scene.ts:343](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L343)

Fields shared by every scene node.

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                       | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Inherited from                                                               | Defined in                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-8"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-8"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-datum-10"></a> `datum?`                        | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                              | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-9"></a> `endAngle?`                   | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterrect"></a> `enterRect?`                   | `object`                                  | Where this rect starts whenever it enters: the chart's own collapsed start (e.g. an Icicle rect growing back in from an edge on zoom-out). It grows from there at its own opacity instead of fading in where it lands.                                                                                                                                                                                                                                            | -                                                                            | [scene.ts:356](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L356) |
| `enterRect.height`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:356](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L356) |
| `enterRect.width`                                              | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:356](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L356) |
| `enterRect.x`                                                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:356](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L356) |
| `enterRect.y`                                                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:356](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L356) |
| <a id="property-enterwindow-8"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                 | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-gradientbounds-8"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-height-4"></a> `height`                        | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:348](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L348) |
| <a id="property-hit-8"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-8"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-8"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                     | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-8"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id-8"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-10"></a> `index?`                        | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-8"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                             | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-8"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                               | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-8"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                      | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-8"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-owners-8"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                    | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-8"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-rx"></a> `rx?`                                 | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:349](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L349) |
| <a id="property-ry"></a> `ry?`                                 | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:350](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L350) |
| <a id="property-shapetype-8"></a> `shapeType?`                 | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                   | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-9"></a> `startAngle?`               | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`). | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-trail-8"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                        | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-8"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                             | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-8"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-type-7"></a> `type`                            | `"rect"`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:344](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L344) |
| <a id="property-width-6"></a> `width`                          | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:347](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L347) |
| <a id="property-x-8"></a> `x`                                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:345](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L345) |
| <a id="property-y-7"></a> `y`                                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | -                                                                            | [scene.ts:346](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L346) |
| <a id="property-z-8"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                      | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="renderer"></a>

### Renderer

Defined in: [Renderer.ts:163](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L163)

The pluggable backend contract. Chart logic emits a Scene; a Renderer realizes
it. The same Scene must produce equivalent output and equivalent pick() results
across backends — that equivalence is the parity guarantee of the architecture.

#### Methods

<a id="destroy-2"></a>

##### destroy()

> **destroy**(): `void`

Defined in: [Renderer.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L217)

Tear down listeners, observers, and the drawing surface.

###### Returns

`void`

<a id="drawscene-2"></a>

##### drawScene()

> **drawScene**(`scene`: [`Scene`](#scene), `opts?`: [`DrawOptions`](#drawoptions)): [`RenderHandle`](#renderhandle)

Defined in: [Renderer.ts:195](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L195)

Reconcile the current output to `scene`, animating from the previously drawn
scene when `opts.duration` is positive. The single method that matters.

###### Parameters

| Parameter | Type                          |
| --------- | ----------------------------- |
| `scene`   | [`Scene`](#scene)             |
| `opts?`   | [`DrawOptions`](#drawoptions) |

###### Returns

[`RenderHandle`](#renderhandle)

<a id="elements-2"></a>

##### elements()?

> `optional` **elements**(): `Element`[]

Defined in: [Renderer.ts:189](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L189)

The elements the renderer added to its container: its drawing surface
(`<svg>` or `<canvas>`) and its HTML overlay host, so host code can
tag them (such as with a chart's CSS classes). Empty before `mount` and
for backends that mount no DOM.

###### Returns

`Element`[]

<a id="mount-2"></a>

##### mount()

> **mount**(`target`: [`RenderTarget`](#rendertarget)): `void`

Defined in: [Renderer.ts:167](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L167)

Attach to a target element and prepare the drawing surface.

###### Parameters

| Parameter | Type                            |
| --------- | ------------------------------- |
| `target`  | [`RenderTarget`](#rendertarget) |

###### Returns

`void`

<a id="on-2"></a>

##### on()

> **on**(`handler`: (`event`: [`SceneEvent`](#sceneevent)) => `void`): () => `void`

Defined in: [Renderer.ts:201](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L201)

Subscribe to pointer events on the surface. Returns an unsubscribe function.

###### Parameters

| Parameter | Type                                             |
| --------- | ------------------------------------------------ |
| `handler` | (`event`: [`SceneEvent`](#sceneevent)) => `void` |

###### Returns

() => `void`

<a id="pick-2"></a>

##### pick()

> **pick**(`point`: \[`number`, `number`\]): [`PickResult`](#pickresult) \| `null`

Defined in: [Renderer.ts:198](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L198)

Hit-test a point in surface-local coordinates. Returns the topmost interactive node.

###### Parameters

| Parameter | Type                   |
| --------- | ---------------------- |
| `point`   | \[`number`, `number`\] |

###### Returns

[`PickResult`](#pickresult) \| `null`

<a id="resize-2"></a>

##### resize()

> **resize**(`width`: `number`, `height`: `number`): `void`

Defined in: [Renderer.ts:170](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L170)

Update the surface dimensions (and re-scale for HiDPI on Canvas).

###### Parameters

| Parameter | Type     |
| --------- | -------- |
| `width`   | `number` |
| `height`  | `number` |

###### Returns

`void`

<a id="target-2"></a>

##### target()?

> `optional` **target**(): [`RenderTarget`](#rendertarget) \| `undefined`

Defined in: [Renderer.ts:182](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L182)

Return the mount target the renderer is currently attached to.
Used by hosts that need to compare against their own DOM (e.g. to
decide whether to remount on container change) without reaching
into renderer-private fields.

Optional so that third-party Renderer implementations that predate
this method still satisfy the interface — callers must tolerate
`undefined` and fall back to a remount-on-change strategy.

###### Returns

[`RenderTarget`](#rendertarget) \| `undefined`

<a id="tocanvas-1"></a>

##### toCanvas()?

> `optional` **toCanvas**(): `HTMLCanvasElement`

Defined in: [Renderer.ts:207](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L207)

Rasterize the current surface to a canvas element.

###### Returns

`HTMLCanvasElement`

<a id="tosvgstring-2"></a>

##### toSVGString()?

> `optional` **toSVGString**(): `string`

Defined in: [Renderer.ts:204](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L204)

Serialize the current scene to an SVG string (Canvas backends re-render via SVG).

###### Returns

`string`

<a id="whensettled-1"></a>

##### whenSettled()?

> `optional` **whenSettled**(): `Promise`\<`void`\>

Defined in: [Renderer.ts:214](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L214)

Resolve once all in-flight async resources (images, texture patterns) have
decoded and a final frame has painted. Server-side callers await this
before reading pixels; the browser repaints live and never needs it.

###### Returns

`Promise`\<`void`\>

#### Properties

| Property                            | Modifier   | Type                            | Defined in                                                                                         |
| ----------------------------------- | ---------- | ------------------------------- | -------------------------------------------------------------------------------------------------- |
| <a id="property-kind-2"></a> `kind` | `readonly` | [`RendererKind`](#rendererkind) | [Renderer.ts:164](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L164) |

---

<a id="renderhandle"></a>

### RenderHandle

Defined in: [Renderer.ts:114](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L114)

The result of a drawScene call. `finished` resolves when any animation completes,
letting callers (e.g. Viz.render) await a stable, painted state.

#### Methods

<a id="cancel"></a>

##### cancel()

> **cancel**(): `void`

Defined in: [Renderer.ts:117](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L117)

Abort an in-flight animation, leaving the surface at its current frame.

###### Returns

`void`

#### Properties

| Property                                  | Type                | Defined in                                                                                         |
| ----------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------- |
| <a id="property-finished"></a> `finished` | `Promise`\<`void`\> | [Renderer.ts:115](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L115) |

---

<a id="rendertarget"></a>

### RenderTarget

Defined in: [Renderer.ts:10](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L10)

Describes where a renderer should mount. The container is renderer-agnostic
(a plain element); the backend creates its own <svg> or <canvas> inside it.

#### Properties

| Property                                       | Type      | Description                                                                         | Defined in                                                                                       |
| ---------------------------------------------- | --------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| <a id="property-container"></a> `container`    | `Element` | -                                                                                   | [Renderer.ts:11](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L11) |
| <a id="property-height-5"></a> `height`        | `number`  | -                                                                                   | [Renderer.ts:13](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L13) |
| <a id="property-pixelratio"></a> `pixelRatio?` | `number`  | Device pixel ratio for HiDPI canvas rendering; defaults to window.devicePixelRatio. | [Renderer.ts:15](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L15) |
| <a id="property-width-7"></a> `width`          | `number`  | -                                                                                   | [Renderer.ts:12](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L12) |

---

<a id="scene"></a>

### Scene

Defined in: [scene.ts:730](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L730)

A complete, backend-agnostic description of one frame of a visualization.

#### Properties

| Property                                | Type                      | Description                                         | Defined in                                                                                   |
| --------------------------------------- | ------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-height-6"></a> `height` | `number`                  | -                                                   | [scene.ts:733](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L733) |
| <a id="property-meta"></a> `meta?`      | `object`                  | -                                                   | [scene.ts:734](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L734) |
| `meta.background?`                      | `string`                  | -                                                   | [scene.ts:735](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L735) |
| `meta.pixelRatio?`                      | `number`                  | Device pixel ratio hint for HiDPI canvas rendering. | [scene.ts:737](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L737) |
| <a id="property-root"></a> `root`       | [`GroupNode`](#groupnode) | -                                                   | [scene.ts:731](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L731) |
| <a id="property-width-8"></a> `width`   | `number`                  | -                                                   | [scene.ts:732](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L732) |

---

<a id="sceneevent"></a>

### SceneEvent

Defined in: [Renderer.ts:145](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L145)

A backend-neutral pointer event, carrying the local point and the picked node
(if any), so interaction handling is decoupled from DOM event targets.

#### Properties

| Property                                        | Type                                  | Defined in                                                                                         |
| ----------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| <a id="property-nativeevent"></a> `nativeEvent` | `Event`                               | [Renderer.ts:149](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L149) |
| <a id="property-pick"></a> `pick`               | [`PickResult`](#pickresult) \| `null` | [Renderer.ts:148](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L148) |
| <a id="property-point"></a> `point`             | \[`number`, `number`\]                | [Renderer.ts:147](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L147) |
| <a id="property-type-8"></a> `type`             | `string`                              | [Renderer.ts:146](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L146) |

---

<a id="scenegradient"></a>

### SceneGradient

Defined in: [scene.ts:65](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L65)

A resolved, serializable gradient fill, encoded into `Paint.fill` as the
token `gradient:<json>` (the same scheme as the `pattern:<json>` texture
token). Coordinates are in objectBoundingBox units (0–1), so a backend
scales the gradient to the painted node's bounds: the SVG backend maps
them straight onto a `<linearGradient>` (whose default `gradientUnits` is
already objectBoundingBox); the Canvas backend multiplies them by the
node's bounding box to build a `CanvasGradient`.

#### Properties

| Property                             | Type                   | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Defined in                                                                                 |
| ------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| <a id="property-from"></a> `from`    | \[`number`, `number`\] | Start point — objectBoundingBox units (0–1), or absolute for userSpaceOnUse.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | [scene.ts:79](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L79) |
| <a id="property-stops"></a> `stops`  | `object`[]             | Color stops; `offset` in 0–1, sorted ascending.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [scene.ts:83](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L83) |
| <a id="property-to"></a> `to`        | \[`number`, `number`\] | End point — objectBoundingBox units (0–1), or absolute for userSpaceOnUse.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | [scene.ts:81](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L81) |
| <a id="property-type-9"></a> `type`  | `"linear"`             | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [scene.ts:66](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L66) |
| <a id="property-units"></a> `units?` | `"userSpaceOnUse"`     | Coordinate space for `from`/`to`. Default (omitted) is objectBoundingBox (0–1, scaled to the node's bounds). `"userSpaceOnUse"` treats them as absolute scene coordinates — used by motion trails so the gradient stays put as the path's bounding box grows, instead of remapping (and snapping), and by marks colored by their values. On a node, they are the node's own coordinates (inside its `transform`), so the SVG backend keeps one `<linearGradient>` per node and paint, rewritten as the node's gradient changes from draw to draw. | [scene.ts:77](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L77) |

---

<a id="shapeowner"></a>

### ShapeOwner

Defined in: [scene.ts:197](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L197)

A composite shape (Box, Whisker) that drew a scene node through one of its
inner shapes, and the datum and index it drew that part from.

#### Properties

| Property                                      | Type        | Description                                                            | Defined in                                                                                   |
| --------------------------------------------- | ----------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-datum-11"></a> `datum`        | `DataPoint` | The composite's own datum for this part (a Box's box record).          | [scene.ts:201](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L201) |
| <a id="property-index-11"></a> `index`        | `number`    | The datum's position in the composite's data.                          | [scene.ts:203](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L203) |
| <a id="property-shapetype-9"></a> `shapeType` | `string`    | The composite shape's type, as `"click.<shapeType>"` handlers name it. | [scene.ts:199](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L199) |

---

<a id="textline"></a>

### TextLine

Defined in: [scene.ts:513](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L513)

A single laid-out line of text within a TextNode.

#### Properties

| Property                              | Type                    | Description                                                               | Defined in                                                                                   |
| ------------------------------------- | ----------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-runs"></a> `runs?`    | [`TextRun`](#textrun)[] | Optional inline runs with style overrides (bold/italic from HTML markup). | [scene.ts:519](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L519) |
| <a id="property-text-2"></a> `text`   | `string`                | -                                                                         | [scene.ts:514](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L514) |
| <a id="property-width-9"></a> `width` | `number`                | -                                                                         | [scene.ts:517](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L517) |
| <a id="property-x-9"></a> `x`         | `number`                | -                                                                         | [scene.ts:515](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L515) |
| <a id="property-y-8"></a> `y`         | `number`                | -                                                                         | [scene.ts:516](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L516) |

---

<a id="textnode"></a>

### TextNode

Defined in: [scene.ts:538](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L538)

Fields shared by every scene node.

#### Extends

- [`NodeBase`](#nodebase)

#### Properties

| Property                                                       | Type                                      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Inherited from                                                               | Defined in                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-aboveraised-9"></a> `aboveRaised?`             | `boolean`                                 | Keeps the node over its raised (hovered, active or highlighted) siblings, as a label drawn outside its shape stays over every shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`aboveRaised`](#property-aboveraised-6)             | [scene.ts:291](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L291) |
| <a id="property-aria-9"></a> `aria?`                           | [`AriaSpec`](#ariaspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`aria`](#property-aria-6)                           | [scene.ts:283](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L283) |
| <a id="property-datum-12"></a> `datum?`                        | `DataPoint`                               | The original (unwrapped) datum, carried for interaction callbacks — not for drawing.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [`NodeBase`](#nodebase).[`datum`](#property-datum-7)                         | [scene.ts:219](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L219) |
| <a id="property-endangle-10"></a> `endAngle?`                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`endAngle`](#property-endangle-7)                   | [scene.ts:325](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L325) |
| <a id="property-enterwindow-9"></a> `enterWindow?`             | [`EnterWindow`](#enterwindow)             | When this node enters, the share of the transition it animates over, instead of the whole: it holds its enter start until `start`, then animates to its target over `[start, end]`. Both are shares (0–1) of the transition's eased progress, so nodes given consecutive windows enter one after another within the draw's one duration. Ignored when the node is updating or exiting. See `enterWindowProgress`.                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`enterWindow`](#property-enterwindow-6)             | [scene.ts:334](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L334) |
| <a id="property-fadeswap"></a> `fadeSwap?`                     | [`FadeSwap`](#fadeswap)                   | Moves by fading instead of gliding: when an animated draw changes this label's text, position, or size, it fades out in place over the first `out` share of the transition's eased progress, takes its new layout while hidden, and fades back in over the last `in` share. Entering, it stays hidden until that last share; exiting, it fades out over the first. A draw that leaves it unchanged leaves it alone. See `fadeSwapOpacity`.                                                                                                                                                                    | -                                                                            | [scene.ts:575](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L575) |
| <a id="property-flipfromtransform"></a> `flipFromTransform?`   | `object`                                  | A chart-computed override for the drill-morph enter start (see `collapseTo`'s `shapeType: "Label"` case): this label's own real position (`transform.x/y`), remapped the same geometric way its shape is — e.g. a Pie/Donut label keeps its own radius but has its ANGLE confined within the clicked parent's old angular range, mirroring `PathNode.flipFromArc` — instead of `collapseTo`'s generic Cartesian body→target point mapping (`proportionalPoint`), which has no notion of a circular layout and puts the label somewhere unrelated to where its own (angularly confined) shape actually starts. | -                                                                            | [scene.ts:565](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L565) |
| `flipFromTransform.x`                                          | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:565](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L565) |
| `flipFromTransform.y`                                          | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:565](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L565) |
| <a id="property-font-2"></a> `font`                            | [`FontSpec`](#fontspec)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:544](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L544) |
| <a id="property-gradientbounds-9"></a> `gradientBounds?`       | `object`                                  | Explicit bounding box for an objectBoundingBox gradient fill on a node the Canvas backend can't measure geometrically (a `path`). The SVG backend derives the box from the element automatically; Canvas reads this instead of parsing `d`. Used by motion-trail cones.                                                                                                                                                                                                                                                                                                                                       | [`NodeBase`](#nodebase).[`gradientBounds`](#property-gradientbounds-6)       | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.h`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.w`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.x`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| `gradientBounds.y`                                             | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:314](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L314) |
| <a id="property-halo"></a> `halo?`                             | `boolean`                                 | Paints the text's stroke (`paint.stroke`, `paint.strokeWidth`) under its fill with round joins, as a halo that keeps it readable over the marks behind it.                                                                                                                                                                                                                                                                                                                                                                                                                                                    | -                                                                            | [scene.ts:581](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L581) |
| <a id="property-height-7"></a> `height?`                       | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:553](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L553) |
| <a id="property-hit-9"></a> `hit?`                             | [`HitShape`](#hitshape)                   | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`hit`](#property-hit-6)                             | [scene.ts:282](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L282) |
| <a id="property-hoverkeys-9"></a> `hoverKeys?`                 | `Record`\<`string`, `unknown`\>           | Values a mark stands for beyond its datum, keyed by field, that `hoverMatch` labels match as if the datum held them (a polar wedge's slot). Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                                                                                                                                                   | [`NodeBase`](#nodebase).[`hoverKeys`](#property-hoverkeys-6)                 | [scene.ts:265](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L265) |
| <a id="property-hovermatch-9"></a> `hoverMatch?`               | `object`                                  | The value a chrome label stands for, such as a discrete axis tick: while marks are hovered (or active, or highlighted), the label keeps full opacity when a matched mark's datum, or a datum it wraps, has `field` equal to `value`, and dims with the other marks otherwise. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                 | [`NodeBase`](#nodebase).[`hoverMatch`](#property-hovermatch-6)               | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.field`                                             | `string`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| `hoverMatch.value`                                             | `unknown`                                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:259](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L259) |
| <a id="property-hoverpaint-9"></a> `hoverPaint?`               | [`Paint`](#paint)                         | Paint laid over the node's own while its datum is hovered, as a bar's hit area shows its slot as a band. Interaction metadata only: the chart applies it before the scene reaches a backend.                                                                                                                                                                                                                                                                                                                                                                                                                  | [`NodeBase`](#nodebase).[`hoverPaint`](#property-hoverpaint-6)               | [scene.ts:271](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L271) |
| <a id="property-id-9"></a> `id?`                               | `string`                                  | An explicit DOM id, emitted as the SVG element's `id` attribute. Distinct from `key` (a renderer-only identity for diffing) so callers can address a mounted element from outside the scene graph.                                                                                                                                                                                                                                                                                                                                                                                                            | [`NodeBase`](#nodebase).[`id`](#property-id-6)                               | [scene.ts:217](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L217) |
| <a id="property-index-12"></a> `index?`                        | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`index`](#property-index-7)                         | [scene.ts:220](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L220) |
| <a id="property-interactiongroup-9"></a> `interactionGroup?`   | `string`                                  | The chart-level interactive component this node belongs to ("legend"), stamped by Viz.toScene so the pointer bridge can route component-scoped handlers on every backend — including Canvas, where there is no per-shape DOM to walk. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                                                         | [`NodeBase`](#nodebase).[`interactionGroup`](#property-interactiongroup-6)   | [scene.ts:251](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L251) |
| <a id="property-interactionpoints-9"></a> `interactionPoints?` | [`InteractionPoint`](#interactionpoint)[] | For a multi-point shape (Line/Area), the per-point positions in pre-zoom content space paired with each point's source datum. Lets the pointer bridge resolve which point is nearest the cursor (e.g. for a series tooltip) instead of always reporting the whole-series aggregate. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                           | [`NodeBase`](#nodebase).[`interactionPoints`](#property-interactionpoints-6) | [scene.ts:228](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L228) |
| <a id="property-interactive-9"></a> `interactive?`             | `boolean`                                 | When false, hit-testing ignores the node and the pointer passes through to whatever is painted beneath it. On a group this covers everything inside it, on both backends (SVG writes `pointer-events: none`, which the group's contents inherit): a child's own `interactive: true` does not opt it back in.                                                                                                                                                                                                                                                                                                  | [`NodeBase`](#nodebase).[`interactive`](#property-interactive-6)             | [scene.ts:281](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L281) |
| <a id="property-key-9"></a> `key`                              | `string` \| `number`                      | Stable identity for enter/update/exit diffing and tween pairing (= Shape._id).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`key`](#property-key-6)                             | [scene.ts:211](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L211) |
| <a id="property-lines"></a> `lines`                            | [`TextLine`](#textline)[]                 | Pre-wrapped, pre-positioned lines — backends do not re-measure or re-wrap.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | -                                                                            | [scene.ts:543](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L543) |
| <a id="property-owners-9"></a> `owners?`                       | [`ShapeOwner`](#shapeowner)[]             | The composite shapes this node was drawn as part of, innermost first. A Box draws its parts through inner shapes, so its whisker line carries `shapeType: "Line"` and `owners: [{shapeType: "Whisker", …}, {shapeType: "Box", …}]`. The pointer bridge fires each owner's shape-class-scoped handlers (`"click.Box"`) with that owner's datum. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                | [`NodeBase`](#nodebase).[`owners`](#property-owners-6)                       | [scene.ts:244](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L244) |
| <a id="property-paint-9"></a> `paint?`                         | [`Paint`](#paint)                         | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`paint`](#property-paint-6)                         | [scene.ts:272](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L272) |
| <a id="property-path"></a> `path?`                             | [`TextPath`](#textpath)                   | Draws the first line along a path instead of at its x/y.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | -                                                                            | [scene.ts:546](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L546) |
| <a id="property-shapetype-10"></a> `shapeType?`                | `string`                                  | The emitting shape's type (`Shape._name`: "Bar", "Line", "Circle", …), carried so pointer handlers can route shape-class-scoped events (`"click.Bar"`) without reconstructing the source shape. Interaction metadata only — backends never read it for drawing.                                                                                                                                                                                                                                                                                                                                               | [`NodeBase`](#nodebase).[`shapeType`](#property-shapetype-6)                 | [scene.ts:235](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L235) |
| <a id="property-startangle-10"></a> `startAngle?`              | `number`                                  | A radial node's angular range in radians (currently only Pie/Donut wedges). Interaction metadata only — backends never read it for drawing. Lets the drill-down morph's click capture (chart-agnostic) carry the clicked node's angular position through to the next draw, where the same chart that emitted it (the only place with an arc generator) can build a geometrically real entering-wedge start shape confined within it (see `PathNode.flipFromArc`).                                                                                                                                             | [`NodeBase`](#nodebase).[`startAngle`](#property-startangle-7)               | [scene.ts:324](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L324) |
| <a id="property-trail-9"></a> `trail?`                         | `boolean`                                 | Hint for the animate layer to draw a motion trail (a tapering cone that fades from the mark's color at its current position to transparent at its previous one) as it moves between frames — e.g. points sliding year-to-year on Timeline play. Honored for point (circle) and rect marks.                                                                                                                                                                                                                                                                                                                    | [`NodeBase`](#nodebase).[`trail`](#property-trail-6)                         | [scene.ts:298](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L298) |
| <a id="property-trailpersist-9"></a> `trailPersist?`           | `number` \| `boolean`                     | How many past moves the trail keeps visible (a persistent trail). `0`/unset is the default ephemeral trail (only the current move, fading out on arrival). A number keeps that many step-segments, fading older ones to transparent; `true` keeps a long slowly-fading tail. The animate layer chains each segment's cone geometry and gradient so the path curves and fades continuously through the mark's history.                                                                                                                                                                                         | [`NodeBase`](#nodebase).[`trailPersist`](#property-trailpersist-6)           | [scene.ts:307](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L307) |
| <a id="property-transform-9"></a> `transform?`                 | [`Transform`](#transform)                 | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [`NodeBase`](#nodebase).[`transform`](#property-transform-6)                 | [scene.ts:273](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L273) |
| <a id="property-truncated"></a> `truncated?`                   | `boolean`                                 | Whether the text was cut short to fit its box, so `lines` hold less than the whole text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | -                                                                            | [scene.ts:586](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L586) |
| <a id="property-type-10"></a> `type`                           | `"text"`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:539](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L539) |
| <a id="property-width-10"></a> `width?`                        | `number`                                  | Layout box width/height (the wrap box the lines were positioned in). Used only as a fallback to center a font-size transition's scale when a node has no laid-out lines.                                                                                                                                                                                                                                                                                                                                                                                                                                      | -                                                                            | [scene.ts:552](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L552) |
| <a id="property-x-10"></a> `x`                                 | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:540](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L540) |
| <a id="property-y-9"></a> `y`                                  | `number`                                  | -                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -                                                                            | [scene.ts:541](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L541) |
| <a id="property-z-9"></a> `z?`                                 | `number`                                  | Z-order within the parent group; stable sort key replacing DOM append order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | [`NodeBase`](#nodebase).[`z`](#property-z-6)                                 | [scene.ts:285](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L285) |

---

<a id="textpath"></a>

### TextPath

Defined in: [scene.ts:527](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L527)

The path a text node's line follows (an SVG `<textPath>`). The line's `x`
is then its distance along the path, read with the node's anchor and
direction, and its `y` is unused: the baseline sits on the path.

#### Properties

| Property                           | Type                  | Description                                                                                                                                                                                      | Defined in                                                                                   |
| ---------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| <a id="property-d-1"></a> `d`      | `string`              | The path's `d`, in the node's local coordinates.                                                                                                                                                 | [scene.ts:529](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L529) |
| <a id="property-side"></a> `side?` | `"left"` \| `"right"` | Which side of the path the text sits on, read in the path's direction: `"left"` (the default) follows the path as drawn, and `"right"` follows it backwards, so the text sits on its other side. | [scene.ts:535](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L535) |

---

<a id="textrun"></a>

### TextRun

Defined in: [scene.ts:127](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L127)

An inline span within a TextLine with optional per-run style overrides
(e.g. bold/italic produced by HTML markup in TextBox). Backends emit
nested <tspan>s for SVG or weight-aware paints for Canvas.

#### Properties

| Property                               | Type                      | Description                                                                                                                                                                              | Defined in                                                                                   |
| -------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| <a id="property-style-2"></a> `style?` | `object`                  | -                                                                                                                                                                                        | [scene.ts:135](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L135) |
| `style.style?`                         | [`FontStyle`](#fontstyle) | -                                                                                                                                                                                        | [scene.ts:137](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L137) |
| `style.weight?`                        | `string` \| `number`      | -                                                                                                                                                                                        | [scene.ts:136](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L136) |
| <a id="property-text-3"></a> `text`    | `string`                  | -                                                                                                                                                                                        | [scene.ts:128](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L128) |
| <a id="property-x-11"></a> `x?`        | `number`                  | Positions the run on its own: its x is read like a line's, with the node's anchor and direction (justified text places each word this way). A run without one follows the run before it. | [scene.ts:134](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L134) |

---

<a id="trailcatchup"></a>

### TrailCatchup

Defined in: [animate/trailLog.ts:352](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L352)

A skipped intermediate period and the trailed marks' positions there.

#### Properties

| Property                                    | Type       | Defined in                                                                                                         |
| ------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------ |
| <a id="property-positions"></a> `positions` | `object`[] | [animate/trailLog.ts:354](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L354) |
| <a id="property-sequence-1"></a> `sequence` | `number`   | [animate/trailLog.ts:353](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/trailLog.ts#L353) |

---

<a id="transform"></a>

### Transform

Defined in: [scene.ts:47](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L47)

A 2D affine transform, replacing the SVG transform string that
Shape._applyTransform builds today. Uniform scale only, matching Shape._scale.

#### Properties

| Property                                           | Type                   | Description          | Defined in                                                                                 |
| -------------------------------------------------- | ---------------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| <a id="property-rotate"></a> `rotate?`             | `number`               | Rotation in degrees. | [scene.ts:52](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L52) |
| <a id="property-rotateanchor"></a> `rotateAnchor?` | \[`number`, `number`\] | -                    | [scene.ts:53](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L53) |
| <a id="property-scale"></a> `scale?`               | `number`               | -                    | [scene.ts:50](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L50) |
| <a id="property-x-12"></a> `x?`                    | `number`               | -                    | [scene.ts:48](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L48) |
| <a id="property-y-10"></a> `y?`                    | `number`               | -                    | [scene.ts:49](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L49) |

---

<a id="transitionrect"></a>

### TransitionRect

Defined in: [scene.ts:165](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L165)

A plain geometry box used by the drill-morph enter/exit override
(`DrawOptions.enterFrom`/`exitTo`): flip-eligible entering/exiting nodes
collapse to/from this box instead of their own degenerate center.

#### Properties

| Property                                | Type     | Defined in                                                                                   |
| --------------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| <a id="property-height-8"></a> `height` | `number` | [scene.ts:169](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L169) |
| <a id="property-width-11"></a> `width`  | `number` | [scene.ts:168](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L168) |
| <a id="property-x-13"></a> `x`          | `number` | [scene.ts:166](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L166) |
| <a id="property-y-11"></a> `y`          | `number` | [scene.ts:167](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L167) |

## Type Aliases

<a id="aspectalign"></a>

### AspectAlign

> **AspectAlign** = `"min"` \| `"mid"` \| `"max"`

Defined in: [preserveAspectRatio.ts:2](https://github.com/d3plus/d3plus/blob/main/packages/render/src/preserveAspectRatio.ts#L2)

Where an image sits along one axis of its box: its start, center, or end.

---

<a id="clipshape"></a>

### ClipShape

> **ClipShape** = \{ `height`: `number`; `type`: `"rect"`; `width`: `number`; `x`: `number`; `y`: `number`; \} \| \{ `d`: `string`; `type`: `"path"`; \}

Defined in: [scene.ts:146](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L146)

---

<a id="curvename"></a>

### CurveName

> **CurveName** = `string`

Defined in: [scene.ts:15](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L15)

---

<a id="fontstyle"></a>

### FontStyle

> **FontStyle** = `"normal"` \| `"italic"`

Defined in: [scene.ts:105](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L105)

---

<a id="hitshape"></a>

### HitShape

> **HitShape** = \{ `height`: `number`; `type`: `"rect"`; `width`: `number`; `x`: `number`; `y`: `number`; \} \| \{ `cx`: `number`; `cy`: `number`; `r`: `number`; `type`: `"circle"`; \} \| \{ `d`: `string`; `type`: `"path"`; \}

Defined in: [scene.ts:155](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L155)

---

<a id="interp"></a>

### Interp

> **Interp**\<`T`\> = (`t`: `number`) => `T`

Defined in: [animate/interpolate.ts:84](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/interpolate.ts#L84)

#### Type Parameters

| Type Parameter                    |
| --------------------------------- |
| <a id="type-parameter-t"></a> `T` |

#### Parameters

| Parameter | Type     |
| --------- | -------- |
| `t`       | `number` |

#### Returns

`T`

---

<a id="lineanchor"></a>

### LineAnchor

> **LineAnchor** = `"start"` \| `"middle"` \| `"end"`

Defined in: [textAlign.ts:11](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L11)

The anchor a text node's lines are drawn with.

---

<a id="morphpoint"></a>

### MorphPoint

> **MorphPoint** = \[`number`, `number`\]

Defined in: [animate/morph.ts:16](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/morph.ts#L16)

A point.

---

<a id="morphring"></a>

### MorphRing

> **MorphRing** = [`MorphPoint`](#morphpoint)[]

Defined in: [animate/morph.ts:18](https://github.com/d3plus/d3plus/blob/main/packages/render/src/animate/morph.ts#L18)

A closed ring of points, its closing point not repeated.

---

<a id="rendererkind"></a>

### RendererKind

> **RendererKind** = `"svg"` \| `"canvas"` \| `"webgl"`

Defined in: [Renderer.ts:156](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L156)

---

<a id="sceneeventtype"></a>

### SceneEventType

> **SceneEventType** = `"click"` \| `"dblclick"` \| `"contextmenu"` \| `"mouseenter"` \| `"mouseleave"` \| `"mousemove"`

Defined in: [Renderer.ts:133](https://github.com/d3plus/d3plus/blob/main/packages/render/src/Renderer.ts#L133)

---

<a id="scenenode"></a>

### SceneNode

> **SceneNode** = [`RectNode`](#rectnode) \| [`CircleNode`](#circlenode) \| [`LineNode`](#linenode) \| [`AreaNode`](#areanode) \| [`PathNode`](#pathnode) \| [`ImageNode`](#imagenode) \| [`TextNode`](#textnode) \| [`GroupNode`](#groupnode) \| [`HtmlOverlayNode`](#htmloverlaynode)

Defined in: [scene.ts:716](https://github.com/d3plus/d3plus/blob/main/packages/render/src/scene.ts#L716)

---

<a id="textalign"></a>

### TextAlign

> **TextAlign** = [`LineAnchor`](#lineanchor) \| `"justify"` \| `` `${number}%` ``

Defined in: [textAlign.ts:17](https://github.com/d3plus/d3plus/blob/main/packages/render/src/textAlign.ts#L17)

A configured horizontal text alignment: `"start"`, `"middle"`, `"end"`,
`"justify"`, or a percentage string such as `"25%"`.
