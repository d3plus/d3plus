# @d3plus/color API Reference

| Functions                           | Description                                                                                                                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`colorAdd`](#coloradd)             | Adds two colors together.                                                                                                                                                          |
| [`colorAssign`](#colorassign)       | Assigns a color to a value using a predefined set of defaults.                                                                                                                     |
| [`colorContrast`](#colorcontrast)   | Based on the color provided, this function will return a "white" or "black" color that is suitable for text placed on top of that provided color.                                  |
| [`colorGrayscale`](#colorgrayscale) | Strips a color's saturation while keeping its lightness and alpha, so a de-emphasized mark keeps the contrast it had (and a transparent fill stays transparent).                   |
| [`colorLegible`](#colorlegible)     | Darkens a color so that it will appear legible on a white background.                                                                                                              |
| [`colorLighter`](#colorlighter)     | Similar to d3.color.brighter, except that this also reduces saturation so that colors don't appear neon.                                                                           |
| [`colorRamp`](#colorramp)           | Builds an `n`-step single-hue ramp from a pale tint to the given base color, stepped evenly in OKLab so each step looks equally far from the next.                                 |
| [`colorRampDark`](#colorrampdark)   | Builds an `n`-step single-hue ramp for a dark background: from a deep, low-chroma tint of the base just above the background up to the bright base color, stepped evenly in OKLab. |
| [`colorSubtract`](#colorsubtract)   | Subtracts one color from another.                                                                                                                                                  |
| [`colorValidate`](#colorvalidate)   | Validates a chart color palette against the computable accessibility checks.                                                                                                       |

| Variables                         | Description                                                                                                                              |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| [`colorDefaults`](#colordefaults) | A set of default color values used when assigning colors based on data.                                                                  |
| [`colorGray`](#colorgray)         | The gray scale d3plus uses for neutral ink (axes, gridlines, missing data), keyed by lightness step from 50 (lightest) to 900 (darkest). |

| Interfaces                                      | Description                                        |
| ----------------------------------------------- | -------------------------------------------------- |
| [`ColorCheck`](#colorcheck)                     | One computed check in a palette validation report. |
| [`ColorDefaults`](#colordefaults)               |                                                    |
| [`ColorRampDarkOptions`](#colorrampdarkoptions) | Options for colorRampDark.                         |
| [`ColorRampOptions`](#colorrampoptions)         | Options for colorRamp.                             |
| [`ColorValidateOptions`](#colorvalidateoptions) | Options for colorValidate.                         |
| [`ColorValidation`](#colorvalidation)           | The result of validating a palette.                |

| Type Aliases                | Description                  |
| --------------------------- | ---------------------------- |
| [`CheckState`](#checkstate) | The state of a single check. |

## Functions

<a id="coloradd"></a>

### colorAdd()

> **colorAdd**(`c1`: `string`, `c2`: `string`, `o1?`: `number`, `o2?`: `number`): `string`

Defined in: [add.ts:10](https://github.com/d3plus/d3plus/blob/main/packages/color/src/add.ts#L10)

Adds two colors together.

#### Parameters

| Parameter | Type     | Default    | Description                                      |
| --------- | -------- | ---------- | ------------------------------------------------ |
| `c1`      | `string` | _required_ | The first color, a valid CSS color string.       |
| `c2`      | `string` | _required_ | The second color, also a valid CSS color string. |
| `o1?`     | `number` | `1`        | Value from 0 to 1 of the first color's opacity.  |
| `o2?`     | `number` | `1`        | Value from 0 to 1 of the first color's opacity.  |

#### Returns

`string`

---

<a id="colorassign"></a>

### colorAssign()

> **colorAssign**(`c`: `string` \| `boolean` \| `null` \| `undefined`, `u?`: `Partial`\<[`ColorDefaults`](#colordefaults)\>): `string`

Defined in: [assign.ts:9](https://github.com/d3plus/d3plus/blob/main/packages/color/src/assign.ts#L9)

Assigns a color to a value using a predefined set of defaults.

#### Parameters

| Parameter | Type                                           | Description                                           |
| --------- | ---------------------------------------------- | ----------------------------------------------------- |
| `c`       | `string` \| `boolean` \| `null` \| _required_  | A valid CSS color string.                             |
| `u?`      | `Partial`\<[`ColorDefaults`](#colordefaults)\> | An object containing overrides of the default colors. |

#### Returns

`string`

---

<a id="colorcontrast"></a>

### colorContrast()

> **colorContrast**(`c`: `string`, `u?`: `Partial`\<[`ColorDefaults`](#colordefaults)\>): `string`

Defined in: [contrast.ts:9](https://github.com/d3plus/d3plus/blob/main/packages/color/src/contrast.ts#L9)

Based on the color provided, this function will return a "white" or "black" color that is suitable for text placed on top of that provided color. The choice maximizes the WCAG 2.x contrast ratio against the background, so the more legible of the two text tokens always wins.

#### Parameters

| Parameter | Type                                           | Description                                           |
| --------- | ---------------------------------------------- | ----------------------------------------------------- |
| `c`       | `string`                                       | A valid CSS color string.                             |
| `u?`      | `Partial`\<[`ColorDefaults`](#colordefaults)\> | An object containing overrides of the default colors. |

#### Returns

`string`

---

<a id="colorgrayscale"></a>

### colorGrayscale()

> **colorGrayscale**(`c`: `string`): `string`

Defined in: [grayscale.ts:10](https://github.com/d3plus/d3plus/blob/main/packages/color/src/grayscale.ts#L10)

Strips a color's saturation while keeping its lightness and alpha, so a
de-emphasized mark keeps the contrast it had (and a transparent fill stays
transparent). Values d3-color can't parse, such as `"none"`, are returned
unchanged.

#### Parameters

| Parameter | Type     | Description         |
| --------- | -------- | ------------------- |
| `c`       | `string` | A CSS color string. |

#### Returns

`string`

---

<a id="colorlegible"></a>

### colorLegible()

> **colorLegible**(`c`: `string`): `string`

Defined in: [legible.ts:7](https://github.com/d3plus/d3plus/blob/main/packages/color/src/legible.ts#L7)

Darkens a color so that it will appear legible on a white background.

#### Parameters

| Parameter | Type     | Description               |
| --------- | -------- | ------------------------- |
| `c`       | `string` | A valid CSS color string. |

#### Returns

`string`

---

<a id="colorlighter"></a>

### colorLighter()

> **colorLighter**(`c`: `string`, `i?`: `number`): `string`

Defined in: [lighter.ts:8](https://github.com/d3plus/d3plus/blob/main/packages/color/src/lighter.ts#L8)

Similar to d3.color.brighter, except that this also reduces saturation so that colors don't appear neon.

#### Parameters

| Parameter | Type     | Default    | Description                                     |
| --------- | -------- | ---------- | ----------------------------------------------- |
| `c`       | `string` | _required_ | A valid CSS color string.                       |
| `i?`      | `number` | `0.5`      | Strength of the lightening effect, from 0 to 1. |

#### Returns

`string`

---

<a id="colorramp"></a>

### colorRamp()

> **colorRamp**(`base`: `string`, `n`: `number`, `options?`: [`ColorRampOptions`](#colorrampoptions)): `string`[]

Defined in: [ramp.ts:30](https://github.com/d3plus/d3plus/blob/main/packages/color/src/ramp.ts#L30)

Builds an `n`-step single-hue ramp from a pale tint to the given base color,
stepped evenly in OKLab so each step looks equally far from the next.

This replaces lightening in HSL (which desaturates toward pure white and
shifts hue, so the pale end loses its identity and can render as white). In
OKLab the hue is held fixed and lightness/chroma taper together, so the ramp
reads as one hue getting lighter.

Returned lightest→darkest; the darkest step is the base color itself for a
continuous ramp.

#### Parameters

| Parameter  | Type                                    | Description                                                |
| ---------- | --------------------------------------- | ---------------------------------------------------------- |
| `base`     | `string`                                | The saturated dark anchor of the ramp — a valid CSS color. |
| `n`        | `number`                                | How many steps to produce.                                 |
| `options?` | [`ColorRampOptions`](#colorrampoptions) | Ramp shaping options.                                      |

#### Returns

`string`[]

---

<a id="colorrampdark"></a>

### colorRampDark()

> **colorRampDark**(`base`: `string`, `n`: `number`, `options?`: [`ColorRampDarkOptions`](#colorrampdarkoptions)): `string`[]

Defined in: [rampDark.ts:34](https://github.com/d3plus/d3plus/blob/main/packages/color/src/rampDark.ts#L34)

Builds an `n`-step single-hue ramp for a dark background: from a deep,
low-chroma tint of the base just above the background up to the bright base
color, stepped evenly in OKLab. Low values recede into the background and
high values glow, the mirror of [colorRamp](#colorramp) on a light background.

Returned dimmest→brightest (low→high), so it swaps in for `colorRamp`
wherever a ramp maps low values to its first step. The brightest step is
the base color itself for a continuous ramp.

#### Parameters

| Parameter  | Type                                            | Description                                        |
| ---------- | ----------------------------------------------- | -------------------------------------------------- |
| `base`     | `string`                                        | The bright anchor of the ramp — a valid CSS color. |
| `n`        | `number`                                        | How many steps to produce.                         |
| `options?` | [`ColorRampDarkOptions`](#colorrampdarkoptions) | Ramp shaping options.                              |

#### Returns

`string`[]

---

<a id="colorsubtract"></a>

### colorSubtract()

> **colorSubtract**(`c1`: `string`, `c2`: `string`, `o1?`: `number`, `o2?`: `number`): `string`

Defined in: [subtract.ts:10](https://github.com/d3plus/d3plus/blob/main/packages/color/src/subtract.ts#L10)

Subtracts one color from another.

#### Parameters

| Parameter | Type     | Default    | Description                                                             |
| --------- | -------- | ---------- | ----------------------------------------------------------------------- |
| `c1`      | `string` | _required_ | The base color, a valid CSS color string.                               |
| `c2`      | `string` | _required_ | The color to remove from the base color, also a valid CSS color string. |
| `o1?`     | `number` | `1`        | Value from 0 to 1 of the first color's opacity.                         |
| `o2?`     | `number` | `1`        | Value from 0 to 1 of the first color's opacity.                         |

#### Returns

`string`

---

<a id="colorvalidate"></a>

### colorValidate()

> **colorValidate**(`palette`: `string`[], `options?`: [`ColorValidateOptions`](#colorvalidateoptions)): [`ColorValidation`](#colorvalidation)

Defined in: [validate.ts:267](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L267)

Validates a chart color palette against the computable accessibility checks.

#### Parameters

| Parameter  | Type                                            | Description                                    |
| ---------- | ----------------------------------------------- | ---------------------------------------------- |
| `palette`  | `string`[]                                      | An array of CSS color strings, in slot order.  |
| `options?` | [`ColorValidateOptions`](#colorvalidateoptions) | Mode, surface, pair scope, and ordinal toggle. |

#### Returns

[`ColorValidation`](#colorvalidation)

## Variables

<a id="colordefaults-1"></a>

### colorDefaults

> `const` **colorDefaults**: [`ColorDefaults`](#colordefaults)

Defined in: [defaults.ts:59](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L59)

A set of default color values used when assigning colors based on data.

The categorical `scale` is CVD-checked: its first eight slots (the identity
tier) are [open-color](https://yeun.github.io/open-color/) steps chosen to sit inside the OKLCH lightness band,
clear the chroma floor, and stay distinguishable under protanopia and
deuteranopia — validate them with `colorValidate`. The slot order is the
colorblind-safety mechanism and should not be reshuffled. Slots nine and up
are a lighter second ring of the same hues, for high-cardinality fallback
(past ~8 series, prefer grouping the tail into "Other").

`sequential` is the default single-hue anchor for magnitude ramps (blue).

`dark` and `light` are the two text colors `colorContrast` picks between;
`neutral` is a light fill (it starts as the same gray as `light`).

`off`, `caution`, and `on` are a traffic light: red for bad, amber for the
step between, green for good (e.g. a Plot's `valueColors` bands).

#### Default Value

```
{
  caution: "#f08c00",
  dark: "#495057",
  light: "#f8f9fa",
  missing: "#ced4da",
  neutral: "#f8f9fa",
  off: "#c92a2a",
  on: "#2b8a3e",
  sequential: "#1c7ed6",
  scale: d3.scaleOrdinal().range([
    "#4c6ef5", "#e67700", "#e03131",
    "#2f9e44", "#d9480f", "#ae3ec9",
    "#1098ad", "#d6336c", "#748ffc",
    "#ffd43b", "#ff8787", "#69db7c",
    "#ffa94d", "#da77f2", "#3bc9db",
    "#f783ac"
  ])
}
```

---

<a id="colorgray"></a>

### colorGray

> `const` **colorGray**: `object`

Defined in: [gray.ts:6](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L6)

The gray scale d3plus uses for neutral ink (axes, gridlines, missing data),
keyed by lightness step from 50 (lightest) to 900 (darkest). Values are the
[open-color](https://yeun.github.io/open-color/) gray steps (MIT).

#### Type Declaration

| Name                            | Type        | Default     | Defined in                                                                              |
| ------------------------------- | ----------- | ----------- | --------------------------------------------------------------------------------------- |
| <a id="property-100"></a> `100` | `"#f1f3f5"` | `"#f1f3f5"` | [gray.ts:8](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L8)   |
| <a id="property-200"></a> `200` | `"#e9ecef"` | `"#e9ecef"` | [gray.ts:9](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L9)   |
| <a id="property-300"></a> `300` | `"#dee2e6"` | `"#dee2e6"` | [gray.ts:10](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L10) |
| <a id="property-400"></a> `400` | `"#ced4da"` | `"#ced4da"` | [gray.ts:11](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L11) |
| <a id="property-50"></a> `50`   | `"#f8f9fa"` | `"#f8f9fa"` | [gray.ts:7](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L7)   |
| <a id="property-500"></a> `500` | `"#adb5bd"` | `"#adb5bd"` | [gray.ts:12](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L12) |
| <a id="property-600"></a> `600` | `"#868e96"` | `"#868e96"` | [gray.ts:13](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L13) |
| <a id="property-700"></a> `700` | `"#495057"` | `"#495057"` | [gray.ts:14](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L14) |
| <a id="property-800"></a> `800` | `"#343a40"` | `"#343a40"` | [gray.ts:15](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L15) |
| <a id="property-900"></a> `900` | `"#212529"` | `"#212529"` | [gray.ts:16](https://github.com/d3plus/d3plus/blob/main/packages/color/src/gray.ts#L16) |

## Interfaces

<a id="colorcheck"></a>

### ColorCheck

Defined in: [validate.ts:100](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L100)

One computed check in a palette validation report.

#### Properties

| Property                              | Type                        | Defined in                                                                                        |
| ------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------- |
| <a id="property-detail"></a> `detail` | `string`                    | [validate.ts:103](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L103) |
| <a id="property-name"></a> `name`     | `string`                    | [validate.ts:101](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L101) |
| <a id="property-state"></a> `state`   | [`CheckState`](#checkstate) | [validate.ts:102](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L102) |

---

<a id="colordefaults"></a>

### ColorDefaults

Defined in: [defaults.ts:4](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L4)

#### Properties

| Property                                      | Type                                 | Description                                                                                                          | Defined in                                                                                      |
| --------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| <a id="property-caution"></a> `caution`       | `string`                             | The caution step between `off` and `on`: an amber (the middle band of a traffic light).                              | [defaults.ts:6](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L6)   |
| <a id="property-dark"></a> `dark`             | `string`                             | -                                                                                                                    | [defaults.ts:7](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L7)   |
| <a id="property-light"></a> `light`           | `string`                             | -                                                                                                                    | [defaults.ts:8](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L8)   |
| <a id="property-missing"></a> `missing`       | `string`                             | -                                                                                                                    | [defaults.ts:9](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L9)   |
| <a id="property-neutral"></a> `neutral`       | `string`                             | A light neutral fill (not text): a diverging color scale's midpoint, timeline handles, and the tooltip's background. | [defaults.ts:11](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L11) |
| <a id="property-off"></a> `off`               | `string`                             | -                                                                                                                    | [defaults.ts:12](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L12) |
| <a id="property-on"></a> `on`                 | `string`                             | -                                                                                                                    | [defaults.ts:13](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L13) |
| <a id="property-scale"></a> `scale`           | `ScaleOrdinal`\<`string`, `string`\> | -                                                                                                                    | [defaults.ts:14](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L14) |
| <a id="property-sequential"></a> `sequential` | `string`                             | -                                                                                                                    | [defaults.ts:15](https://github.com/d3plus/d3plus/blob/main/packages/color/src/defaults.ts#L15) |

---

<a id="colorrampdarkoptions"></a>

### ColorRampDarkOptions

Defined in: [rampDark.ts:5](https://github.com/d3plus/d3plus/blob/main/packages/color/src/rampDark.ts#L5)

Options for [colorRampDark](#colorrampdark).

#### Properties

| Property                                       | Type      | Description                                                                                                                                                                                                                           | Defined in                                                                                      |
| ---------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| <a id="property-background"></a> `background?` | `string`  | The dark surface the ramp is drawn on. The ramp's dim end sits a fixed step of OKLab lightness above it, so the lowest step still reads as a mark rather than as empty background. Defaults to `#212529` (gray 900).                  | [rampDark.ts:11](https://github.com/d3plus/d3plus/blob/main/packages/color/src/rampDark.ts#L11) |
| <a id="property-ordinal"></a> `ordinal?`       | `boolean` | Build an ordered/ordinal ramp rather than a continuous sequential one. Ordinal ramps lift the dim end further off the background and keep more chroma across the range, since every step is a discrete mark a reader must tell apart. | [rampDark.ts:18](https://github.com/d3plus/d3plus/blob/main/packages/color/src/rampDark.ts#L18) |

---

<a id="colorrampoptions"></a>

### ColorRampOptions

Defined in: [ramp.ts:4](https://github.com/d3plus/d3plus/blob/main/packages/color/src/ramp.ts#L4)

Options for [colorRamp](#colorramp).

#### Properties

| Property                                   | Type      | Description                                                                                                                                                                                                                                                                                                                                           | Defined in                                                                              |
| ------------------------------------------ | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| <a id="property-ordinal-1"></a> `ordinal?` | `boolean` | Build an ordered/ordinal ramp rather than a continuous sequential one. Ordinal ramps hold the palest step darker (so it still reads against the surface) and keep more chroma across the range, since every step is a discrete mark a reader must tell apart. Continuous ramps let the light end fade nearly into the surface (it means "near zero"). | [ramp.ts:12](https://github.com/d3plus/d3plus/blob/main/packages/color/src/ramp.ts#L12) |

---

<a id="colorvalidateoptions"></a>

### ColorValidateOptions

Defined in: [validate.ts:113](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L113)

Options for [colorValidate](#colorvalidate).

#### Properties

| Property                                   | Type                    | Description                                                           | Defined in                                                                                        |
| ------------------------------------------ | ----------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| <a id="property-mode"></a> `mode?`         | `"light"` \| `"dark"`   | Surface mode — sets the lightness band and default surface.           | [validate.ts:115](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L115) |
| <a id="property-ordinal-2"></a> `ordinal?` | `boolean`               | Validate as an ordered one-hue ramp instead of a categorical palette. | [validate.ts:121](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L121) |
| <a id="property-pairs"></a> `pairs?`       | `"adjacent"` \| `"all"` | `adjacent` (bars/lines/stacks) or `all` (scatter/bubble/maps).        | [validate.ts:119](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L119) |
| <a id="property-surface"></a> `surface?`   | `string`                | Chart surface color the marks are drawn on.                           | [validate.ts:117](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L117) |

---

<a id="colorvalidation"></a>

### ColorValidation

Defined in: [validate.ts:107](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L107)

The result of validating a palette. `ok` is true when no check hard-fails.

#### Properties

| Property                              | Type                          | Defined in                                                                                        |
| ------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------- |
| <a id="property-checks"></a> `checks` | [`ColorCheck`](#colorcheck)[] | [validate.ts:109](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L109) |
| <a id="property-ok"></a> `ok`         | `boolean`                     | [validate.ts:108](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L108) |

## Type Aliases

<a id="checkstate"></a>

### CheckState

> **CheckState** = `"pass"` \| `"warn"` \| `"fail"`

Defined in: [validate.ts:97](https://github.com/d3plus/d3plus/blob/main/packages/color/src/validate.ts#L97)

The state of a single check. `warn` passes but obligates secondary encoding.
