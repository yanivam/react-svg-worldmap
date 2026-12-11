---
sidebar_position: 3
---

# Customization

## Custom Styling

This is an optional more advanced customization option. When used, the developer has full control to define the color, opacity and any other style element of a country with data record.

This is done by passing your custom implementation of the `styleFunction`. The function receives as input the country context that includes `country`, `countryValue`, `color`, `minValue` and `maxValue`, and returns a React `CSSProperties` object. Note that `countryValue` can be a number, string, or undefined, for which case you may need to handle the styling differently.

For example:

```tsx
import { CountryContext } from "react-svg-worldmap";

const stylingFunction = ({
  countryValue,
  minValue,
  maxValue,
  countryCode,
  color,
}: CountryContext) => {
  const calculatedValue =
    typeof countryValue === "string" ? minValue : countryValue;
  const opacityLevel =
    calculatedValue !== undefined
      ? 0.1 + (1.5 * (calculatedValue - minValue)) / (maxValue - minValue)
      : 0;
  return {
    fill: countryCode === "US" ? "blue" : color,
    fillOpacity: opacityLevel,
    stroke: "green",
    strokeWidth: 1,
    strokeOpacity: 0.2,
    cursor: "pointer",
  };
};
```

## Styling and testing hooks

The map's SVG carries stable attributes you can target from CSS or tests, so you don't depend on element order:

- Each country `<path>` has `data-country-code` (ISO code, e.g. `US`) and `data-country-name` (e.g. `United States`).
- The map is drawn in layers. Each layer is a `<g>` directly under the `<svg>` with `data-map-layer` and `data-map-layer-order` (paint order, back to front): `ocean`, `countries`, `disputed-territories` (only with `showDisputedTerritories`), `labels` (from `textLabelFunction`), `region-labels` (only with `zoom.showRegionLabels` and regions shown), `water-labels` (only with `zoom.showWater`), `country-labels` (only with `zoom`), and `pins` (only with `pins`). The list is exported as `mapRenderingLayers`. Layers that move with the map share the `countries` layer's `transform`.
- Each pin is a `<g data-map-pin>` (its `kind`, default `pin`) with `data-country-code` when the pin has a `countryCode`. Each country label is a `<text data-country-code>` in the `country-labels` layer.
- With `zoom`, the `<svg>` has `data-zoom-scale` (the current zoom level) and sits in a `<div class="worldmap__zoom-viewport">` together with the zoom buttons.
- The `ocean` layer holds one `<rect data-map-ocean>` filled with `backgroundColor`. It has the same colour as the figure behind it, so the map looks the same as before.
- With `frame`, the frame is a `<rect data-map-frame>` drawn between the ocean and the countries.

```css
.my-map [data-map-ocean] {
  fill: #a0d7eb;
}
.my-map [data-country-code="FR"] {
  stroke-width: 2;
}
```

```ts
screen.getByRole("img").querySelector('[data-country-code="US"]');
```

## Strict Content Security Policy

By default the map styles its countries with `style` attributes. When the page is rendered on the server (Next.js, Remix, `renderToString`) and its Content Security Policy has `style-src` without `'unsafe-inline'`, the browser drops those attributes and the map shows black. Pages rendered only in the browser are not affected.

Pass `styleMode="attributes"` and import the stylesheet once:

```tsx
import WorldMap from "react-svg-worldmap";
import "react-svg-worldmap/styles.css";

<WorldMap data={data} styleMode="attributes" />;
```

The countries and disputed territories then get SVG presentation attributes (`fill`, `fill-opacity`, `stroke`, ...), which a CSP does not block, and the other parts of the map (the hidden data list, the zoom buttons, the zoom transition) get class names that `styles.css` styles. Serve the stylesheet from your own origin, as `style-src 'self'` allows. The figure's background colour is set from script after the page loads.

In this mode `styleFunction` applies only its presentation properties: `fill`, `fillOpacity`, `fillRule`, `stroke`, `strokeWidth`, `strokeOpacity`, `strokeDasharray`, `strokeDashoffset`, `strokeLinecap`, `strokeLinejoin`, `strokeMiterlimit`, `opacity`, `cursor`, `filter`, `clipPath`, `mask`, `pointerEvents`, `visibility`, `display`, `color`, `paintOrder`, `shapeRendering` and `vectorEffect`. Others (such as `transition`) are left out; set them in your own stylesheet with `regionClassName`. A nonce does not help here: CSP nonces apply to `<style>` elements, not to `style` attributes.

## Sizing

The `size` can be a number specifying the width of the map, in pixels. It can also be one of the following aliases:

| Alias | Width |
| ----- | ----- |
| `sm`  | 240   |
| `md`  | 336   |
| `lg`  | 480   |
| `xl`  | 640   |
| `xxl` | 1200  |

When the `size` is set to `responsive`, the map fills the width of its container and grows and shrinks continuously as the container resizes. The height is always `width * 3/4`.

Because the map is not capped by the viewport height, a wide container can produce a map taller than the screen. To limit it, constrain the container, for example with `max-width`, or pass a number as the `size`.

The container needs a width that doesn't depend on its content, such as a block element or a flex item with `width: 100%` or `flex: 1`. In a shrink-to-fit container (a flex item with no width or `flex-grow`, `inline-block`, a float, or an `auto` grid column), the map and its container size each other, so the map can shrink but will not grow back.

:::info

The algorithm used in responsive sizing is:

```js
const width = availableWidth; // measured container width
```

:::

## Rich interactions

`richInteraction` captures a few events inside the SVG:

- Double-clicking zooms in twice, then restores the original scale.
- With the map focused, `+` zooms in to the centre (up to 4x) and `-` resets.

## Zoom, pins and labels

For full zoom and pan, pass `zoom` (or `preset="v3"`, which turns it on up to 64x with labels) instead: buttons, drag, double-click, keyboard, and ctrl / ⌘ + wheel or trackpad pinch, with `maxScale` and other [options](./api.md#zoom-and-pan). It also shows country names that fit inside their countries. `pins` draws captioned markers at longitude / latitude, with or without `zoom`.

```tsx
<WorldMap
  data={data}
  zoom={{ maxScale: 6 }}
  pins={[{ caption: "Paris", coordinates: [2.35, 48.86], countryCode: "FR" }]}
/>
```

Their colors are props, so they can follow your theme (for example a dark mode):

| Prop | Default | Used for |
| --- | --- | --- |
| `pinColor` | `#b91c1c` | Fill of the pin markers. |
| `pinTextColor` | `#1f2937` | Pin captions. |
| `pinOutlineColor` | `#fff` | Outline of the markers and halo behind the captions. |
| `labelColor` | `#222` | Country labels. |
| `labelHaloColor` | none | Optional halo behind the country labels. |

The zoom buttons can be styled through `[aria-label="Map zoom controls"] button`, or hidden with `zoom={{ showControls: false }}`.

## Themes

`theme="atlas"` gives the map a classic atlas look, unchanged since 2.7. `theme="atlasLight"` (new in 3.0) is a lighter one whose water is drawn only inside the globe, with a map label font and dotted region borders; it is the look of the main example, and `preset="v3"` sets it. Both are opt-in; without `theme` (or with `theme="default"`) the map renders exactly as before.

```tsx
<WorldMap data={data} theme="atlas" />
```

| Value | `default` | `atlas` | `atlasLight` |
| --- | --- | --- | --- |
| `backgroundColor` (water) | `white` | `#A0D7EB` | `#DCEFF9`, only inside the globe (Equal Earth) |
| `borderColor` | `black` | `#607d86` | `#6F8691` |
| `frameColor` | `black` | `#607d86` | `#CFD8DC` |
| Countries without data | transparent | `#F4F2F2`, fully opaque | `#FFFFFF`, fully opaque |
| Borders | scale with zoom | always one pixel wide (`vector-effect: non-scaling-stroke`) | always one pixel wide |
| `labelColor` / `labelHaloColor` | `#222` / none | `#263238` / `#F4F2F2` | `#3C4043` / `#FFFFFF` |
| Label font | the page's | the page's | `Roboto, "Helvetica Neue", Arial, sans-serif`; countries 500, regions 400 |
| `regionLabelColor` | `#555` | `#546e7a` | `#5F6368` |
| `waterLabelColor` | `#4A7A9C` | `#245170` | `#36648A` |
| `pinTextColor` | `#1f2937` | `#263238` | `#263238` |
| Region borders (`detailLevel="regions"`) | dashed, `0.75` wide, at `strokeOpacity` | dashed, as `default` | dotted, `#455A64` at opacity `0.75` |

- Countries with data keep the `color` prop and its opacity scale. Under `atlas` the land is drawn once beneath the countries (`<path class="worldmap__land" data-map-sublayer="land">` in the countries layer), so they read against land, not water.
- Any colour prop you pass wins over the theme: `backgroundColor`, `borderColor`, `frameColor`, the pin and label colour props, and `styleFunction`, which replaces the theme's country style entirely.
- Works with both projections, `zoom`, detailed borders, region detail, pins and the disputed-territory overlay.

See the [Projections and themes example](/examples/projections-and-themes).

## Projections

`WorldMap` uses Mercator by default. Pass `projection="equalEarth"` for the [Equal Earth](https://en.wikipedia.org/wiki/Equal_Earth_projection) equal-area projection, where countries keep their true relative size.

```tsx
<WorldMap data={data} projection="equalEarth" />
```

- Default stays `mercator`, so existing maps are unchanged.
- Equal Earth uses a 2:1 SVG frame (height = width / 2) and draws a globe outline in `borderColor`.
- Tooltips, callbacks, `richInteraction`, `zoom`, `pins`, and `showDisputedTerritories` work in both projections.
- `textLabelFunction` positions are SVG pixels; labels placed for Mercator may need new coordinates in Equal Earth.

See the [Projections and themes example](/examples/projections-and-themes).
