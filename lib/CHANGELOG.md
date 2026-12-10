# react-svg-worldmap

## 3.0.2

### Patch Changes

- New opt-in `styleMode` prop (#155): `styleMode="attributes"` draws the countries and disputed territories with SVG presentation attributes (`fill`, `fill-opacity`, `stroke`, ...) instead of `style` attributes, and gives the data list, zoom buttons, zoom status and zoom transition class names styled by the new `react-svg-worldmap/styles.css`. Server-rendered maps (Next.js, `renderToString`) then keep their colors under a Content Security Policy whose `style-src` has no `'unsafe-inline'`; before, the browser dropped the style attributes and the map showed black. In this mode `styleFunction` applies only its presentation properties. Without `styleMode`, or with `styleMode="inline"`, the map renders exactly as before. New exports: the `StyleMode` type and `styleModeOptions`.

## 3.0.1

### Patch Changes

- New `preset` prop (#210): `preset="v3"` sets up the 3.x look in one prop: `theme="atlasLight"`, `projection="equalEarth"`, `size="responsive"`, `detailLevel="regions"` and `zoom` up to 64x with country, region and water labels and small, non-overlapping pins (`countryLabelFormat: "auto"`, `showRegionLabels`, `showWater`, `pinMinSize: 0.5`, `pinCaptionMinScale: 4`, `keepOverlappingPins`). Props you pass override the preset; a `zoom` object is merged over its zoom options, and `zoom={false}` turns zoom off. Regions still need a `detailProvider`. Without `preset`, the map renders exactly as before. New export: the `MapPreset` type.

  The main example now uses `preset="v3"`, and the README, npm README, docs and hero animation lead with it and with why to use the map: open source and free with no limits, Equal Earth, open map data, under 200 kB and self-contained, with finer detail loaded only when wanted.

## 3.0.0

### Major Changes

- 3.0.0 introduces the regions map: states, provinces and other first-level regions through the new, optional `react-svg-worldmap-regions` package (`createRegionsDetailProvider()`), loaded one country at a time as you zoom in. Code written for 2.x works unchanged and every new feature is opt-in, with one visible change to the default map, approved by the maintainer for this major as an exception to the constitution's unchanged-default-render rule, recorded in the constitution (1.2.0, principle V):

  **Migration: Antarctica is now drawn by default.** It is land without data, after the country paths, and carries no `data-country-code`, so country selectors, data and tooltips are unaffected. Pass `showAntarctica={false}` for exactly the 2.x map.

  - New `theme="atlasLight"`: pale blue water drawn only inside the globe (Equal Earth), white land, soft grey borders.
  - New `zoom.countryLabelFormat` (`"long"` by default, as in 2.x; `"short"` or `"auto"`) and the `countryShortNames` export: country labels can use the UN three-letter code (USA, ISR) where the name does not fit.
  - New `zoom.showRegionLabels` (default `false`), `zoom.regionLabelFormat` (`"auto"`, `"long"` or `"short"`) and `regionLabelColor`: region names where they fit, or their short names (`RegionFeature.shortName`, such as MA for Massachusetts), never overlapping country labels.
  - `atlasLight` uses a clean sans-serif label font (Roboto where installed; medium weight for countries, regular for regions) and draws region borders as dots, so they never read as country borders. `atlas` keeps its 2.x look: the page's font and dashed region borders.
  - New `zoom.showWater` (default `false`) and `waterLabelColor`: italic labels for the oceans, seas and the 100 largest lakes (kept over water: moved, put on two lines, or for oceans shrunk to a third when needed), and those lakes drawn as water, from a lazily loaded file (`dist/map-assets/water.cjs`, about 350 kB, 95 kB gzipped).
  - New `MapPin.color` (a pin's own marker colour, over `pinColor`) and `MapPin.tooltip` (a tooltip on hover, styled like the country tooltips). New `zoom.pinMinSize`, `zoom.pinCaptionMinScale` and `zoom.keepOverlappingPins` (defaults keep 2.x pins): pins can start smaller and without captions and grow as you zoom in.
  - New `showAntarctica` prop: Antarctica drawn as land without data, 110m by default and 10m when zoomed in. The bundle grows by about 4 kB gzipped; the detailed file by 140 kB.
  - `DetailProvider` can have an optional `viewKey`: the map then passes the view (`DetailView`: zoom and bounds in degrees) to `loadRegions` and asks again when the key changes, keeping the earlier regions until the new ones are ready. Providers without it work as before.
  - The default theme keeps the dashed region borders and the page font of 2.x.
  - `mapRenderingLayers` lists the two new label layers, `region-labels` and `water-labels`, between `labels` and `country-labels`, so the `data-map-layer-order` of `country-labels` and `pins` moves from 4 and 5 to 6 and 7 (the numbers describe relative paint order only).
  - Accessibility (WCAG 2.2 AA review): pins with a `tooltip` get a 24 px target, a tab stop, the tooltip as their name and the tooltip on focus; new `MapPin.shape` (`"pin"`, `"square"`, `"diamond"`) so pins can differ by more than colour; a map with clickable countries, zoom or such pins is a `role="group"` instead of an image (a map with nothing interactive stays `role="img"`); zoomed in, countries and pins out of view leave the tab order; `Escape` closes an open tooltip before it resets the zoom; zoom announcements include the level; the title is read once; the layers' transition also stops for reduced motion without zoom; the zoom buttons' hover hints name the keys; new opt-in `dataList` lists the countries with data in HTML; darker water labels and borders in `atlas` and `atlasLight` for 4.5:1 text and 3:1 borders.
  - Docs and a new main example (`/examples/regions`) show `atlasLight`, Equal Earth, zoom up to 64x and labelled regions together.
  - Faster zoom, in the spirit of map tiles. The detailed country borders come in two levels: the whole world, simplified, from zoom 2 (`countries-detailed.cjs`, 1.1 MB, 230 kB gzipped, down from 2.4 MB), and each country in view at full source resolution from zoom 16 (`countries-fine/XX.cjs`), prefetched while idle one step earlier, so borders stay sharp to 64x. Only the countries, parts of countries, regions and lakes in view get detailed geometry; detailed paths are rounded to a hundredth of a map unit; water labels are placed against a cached land mask, only around the view. In the docs example, blocking per zoom step went from 300–560 ms to 100–250 ms, and the geometry in the page at 32x from about 42 M to 1.4 M characters.

## 2.7.0

### Minor Changes

- 6cf30d9: Add an opt-in `theme` prop with an `"atlas"` theme. `theme="atlas"` draws blue water (`#A0D7EB`), slate borders and frame (`#607d86`), and light land (`#F4F2F2`, fully opaque) for countries without data, and keeps borders one pixel wide (`vector-effect: non-scaling-stroke`) with or without zoom. The land is drawn once beneath the countries (`<path class="worldmap__land" data-map-sublayer="land">` in the countries layer), so countries with data keep the `color` prop and its opacity scale and read against land rather than water. Country labels are `#263238` with a `#F4F2F2` halo and pin captions are `#263238`. Any colour prop you pass (`backgroundColor`, `borderColor`, `frameColor`, the pin and label colour props) overrides the theme, and `styleFunction` replaces the theme's country style. Works with both projections, `zoom`, the detailed borders and region detail. New exports: the `MapTheme` type and `mapThemeOptions`. Without `theme` (or with `theme="default"`) the map renders exactly as before.

## 2.6.0

### Minor Changes

- 37839ad: Add sharper borders when zoomed in and a region-detail API. With `zoom`, the map now draws detailed country borders (Natural Earth 10m) once zoomed in to 2x or more (`detailedGeometryMinScale`), and the default borders below that. The detailed data is a separate file (`dist/map-assets/countries-detailed.cjs`, about 2.4 MB, 360 kB gzipped) loaded with `import()` the first time it is needed, so the default bundle grows by only a few kB and Vite and webpack emit the data as its own chunk. It has the same countries, names and codes as the default map, with Crimea as part of Ukraine in both. `zoom={{ detailedGeometry: false }}` turns it off and `preloadDetailedCountryGeometry()` loads it ahead of time. New `detailLevel="regions"`, `detailProvider` and `onDetailStatusChange` props draw the regions of the countries in view as dashed borders once zoomed in to `regionDetailMinScale` (default 4); providers return GeoJSON in longitude / latitude, which the map projects with the current projection. New exports: `createReadyDetailResult`, `createUnavailableDetailResult`, `createFailedDetailResult`, `createIdleDetailResult`, `isReadyDetailResult`, and the `DetailProvider`, `DetailProviderResult`, `DetailLevel`, `DetailStatus`, `RegionCollection`, `RegionFeature` and `RegionCoverageStatus` types. Without `zoom`, including with `richInteraction`, the default render is unchanged and the detailed data is never loaded.

## 2.5.0

### Minor Changes

- 5469453: Add opt-in zoom and pan, map pins and country labels. `zoom` (or `zoom={{ ... }}` with `ZoomOptions`) adds zoom in / zoom out / reset buttons, drag to pan, double-click zoom, keyboard zoom and pan (`+`, `-`, arrow keys, `Escape`) and ctrl / ⌘ + wheel or trackpad pinch; a plain wheel still scrolls the page. The map stays inside its viewport in both projections, zoom changes are announced to screen readers, the zoom animation respects `prefers-reduced-motion`, borders keep a constant width, and `maxScale` (default 8) caps every zoom gesture. With zoom on, country names are drawn where they fit. `onZoomChange` reports each change from the interaction itself, so storing the state in a parent can't cause a render loop. New `pins` prop draws captioned markers at longitude / latitude, with or without zoom. New colour props: `pinColor`, `pinTextColor`, `pinOutlineColor`, `labelColor` and `labelHaloColor`. New `country-labels` and `pins` map layers (existing layer ids and order numbers are unchanged) and new type exports `ZoomOptions`, `ZoomState`, `MapPin` and `CountryLabelCandidate`. Without `zoom`, the default render and `richInteraction` behave exactly as before. `WorldMap` is now typed as returning `React.ReactElement` instead of `JSX.Element`, so its declarations also type-check with the React 19 types.

## 2.4.0

### Minor Changes

- f723122: Add stable hooks for styling and testing. Each country path has `data-country-code` and `data-country-name`. The map is drawn in layers, each a `<g>` under the `<svg>` with `data-map-layer` and `data-map-layer-order`: `ocean`, `countries`, `disputed-territories` (with `showDisputedTerritories`) and `labels`. The new `ocean` layer is one `<rect data-map-ocean>` filled with `backgroundColor`, the same colour as the figure behind it. The frame rect has `data-map-frame`. New exports: `mapRenderingLayers`, `mapRenderingLayerOrder` and the `MapRenderingLayerId` type. The default render looks the same as before; code that selected the first `<g>` or `<rect>` of the SVG should switch to these attributes.

## 2.3.0

### Minor Changes

- 49757bc: Add an opt-in `projection` prop. `projection="equalEarth"` draws the map in the equal-area Equal Earth projection, so countries keep their true relative size. The default stays `"mercator"` and renders exactly as before. Equal Earth uses a 2:1 frame (height = width / 2) to match its shape and draws the outline of the globe in `borderColor`. Also exports the `ProjectionOption` type and the `projectionOptions` list. Equal Earth is generally available and fully supported; Mercator remains the default, and any future change of default would only come in a major release, based on user feedback.

## 2.2.0

### Minor Changes

- dd8521e: Add Tier 1 geopolitical dispute metadata (Crimea, Palestinian Territories, Taiwan, Kashmir, Western Sahara, Kosovo). New exports: `disputedTerritories`, `disputeIds`, `disputesByCountryCode`, `getDisputeById`, `getDisputeByCountryCode`, and the `Dispute*` types. Callback context gains an optional `dispute` field for countries linked to a dispute. Each dispute also records its UN standing (`unStanding`). New opt-in `showDisputedTerritories` prop draws the disputed territories themselves (Crimea, the Kashmir areas, West Bank, Gaza, Western Sahara, Kosovo, Taiwan; from Natural Earth 5.1.2) as a red overlay, with `disputedTerritoryColor`, `disputedTerritoryTooltipFunction`, `onDisputedTerritoryClick`, and the `disputedTerritoryAreas` export. With the prop off, the default map geometry and rendering are unchanged. The map data policy now documents the Tier 1 scope, inclusion criteria, and review outcomes.

## 2.1.0

### Minor Changes

- d9b6e96: `size="responsive"` now fills the full width of its container instead of stopping at 75% of the smaller viewport dimension. The map measures its `<figure>` rather than the outer wrapper, so the figure's margins no longer make the SVG overflow. To limit the size, constrain the container (for example with `max-width`) or pass a number as `size`.

### Patch Changes

- d9b6e96: Remove duplicated geometry from the bundled world map: France no longer lists Corsica twice (which could leave Corsica unfilled under `fill-rule: evenodd`), and a degenerate single-point polygon in North Korea, zero-length arcs, and repeated points have been dropped. Country shapes are otherwise unchanged.
