<!-- npm-readme:start -->

<p align="center">
  <img src="docs/media/logo.svg" alt="react-svg-worldmap" width="460" />
</p>

# react-svg-worldmap [![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](https://opensource.org/licenses/MIT) [![npm version](https://img.shields.io/npm/v/react-svg-worldmap.svg?style=flat)](https://www.npmjs.com/package/react-svg-worldmap) [![CI](https://github.com/yanivam/react-svg-worldmap/actions/workflows/ci.yml/badge.svg)](https://github.com/yanivam/react-svg-worldmap/actions/workflows/ci.yml)

A free, open-source React component that draws a world map as SVG: no map service, no API key, no usage limits.

<p align="center">
  <img src="docs/media/hero.gif" alt="World map demo: typed captions on black explain the map while the cloud regions example zooms from the world into the United States, down to the states and their names, shows a pin tooltip, and zooms back out" width="800" />
</p>

## Why react-svg-worldmap

- **Open source and free, with no limits.** MIT licensed. No account, no API key, no hosted tiles, no quota.
- **Equal Earth.** `preset="v3"` draws the equal-area [Equal Earth](https://en.wikipedia.org/wiki/Equal_Earth_projection) projection, so countries keep their true relative size. Mercator stays the default without it.
- **Open map data.** Countries, regions, oceans and lakes come from [Natural Earth](https://www.naturalearthdata.com/) (public domain), under a documented [neutrality policy](#data-sources-and-neutrality-policy).
- **Tiny and self-contained for simple cases.** The package is under 200 kB packed, with the world map inside it. A map of countries makes no network requests.
- **Finer detail only when you want it.** Sharper borders, oceans and lakes, and states, provinces and other regions (with the optional [`react-svg-worldmap-regions`](https://www.npmjs.com/package/react-svg-worldmap-regions) package) load dynamically, one file at a time as you zoom in, or ahead of time with `preloadDetailedCountryGeometry()` and `preloadRegions()`.
- **Small API.** One component and its props. Ships ESM, CJS and TypeScript types, targets WCAG 2.2 AA, and keeps 2.x code working unchanged.

Live examples and documentation: [yanivam.github.io/react-svg-worldmap](https://yanivam.github.io/react-svg-worldmap).

## Install

Requires React `>=16.8` (and `react-dom >=16.8` in the browser).

```bash
npm install react-svg-worldmap
```

For states and provinces, also install the optional regions package:

```bash
npm install react-svg-worldmap-regions
```

## Usage

The map in the animation above: Equal Earth, zoom up to 64x with the names of countries, states, oceans, seas and lakes, and a pin per cloud region. The [full example](https://yanivam.github.io/react-svg-worldmap/examples/regions) has every AWS, Azure and Google Cloud region.

```tsx
import WorldMap, { type MapPin } from "react-svg-worldmap";
import { createRegionsDetailProvider } from "react-svg-worldmap-regions";

// Create the provider once. Each country's states and provinces download
// the first time you zoom in on it, and never before.
const regions = createRegionsDetailProvider();

const cloudRegionPins: MapPin[] = [
  {
    caption: "us-east-1",
    tooltip: "AWS · US East (N. Virginia)",
    coordinates: [-81.64, 36.88],
    color: "#C46A00",
    shape: "square",
  },
  {
    caption: "europe-west1",
    tooltip: "Google Cloud · Belgium",
    coordinates: [4.29, 50.12],
    color: "#EA4335",
  },
];

export default function Regions() {
  return (
    <WorldMap
      title="Cloud regions"
      data={[]}
      // The 3.x look: Equal Earth, the atlasLight theme, and zoom up to 64x
      // with the names of countries, states, oceans, seas and lakes.
      preset="v3"
      // States and provinces, drawn once zoomed in.
      detailProvider={regions}
      // A pin per cloud region. Hover or Tab to one for its name.
      pins={cloudRegionPins}
    />
  );
}
```

Without the regions package, leave out `detailProvider`: the map works the same, with countries only.

### A simple data map

`data` is the only required prop: values by [ISO 3166-1 alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1_alpha-2) country code. Countries with a value are shaded by it; the rest stay blank.

```tsx
import WorldMap, { type Data } from "react-svg-worldmap";

const data: Data = [
  { country: "cn", value: 1389618778 },
  { country: "in", value: 1311559204 },
  { country: "us", value: 331883986 },
  { country: "id", value: 264935824 },
  { country: "br", value: 210301591 },
];

<WorldMap
  data={data}
  preset="v3"
  color="red"
  title="Most populous countries"
  valueSuffix="people"
/>;
```

Leave out `preset` for the 2.x look: Mercator, no zoom, a fixed size.

## The v3 Preset

`preset="v3"` sets these props in one:

```tsx
<WorldMap
  data={data}
  theme="atlasLight"
  projection="equalEarth"
  size="responsive"
  detailLevel="regions"
  zoom={{
    maxScale: 64,
    countryLabelFormat: "auto",
    showRegionLabels: true,
    showWater: true,
    pinMinSize: 0.5,
    pinCaptionMinScale: 4,
    keepOverlappingPins: true,
  }}
/>
```

Props you pass win over the preset. A `zoom` object is merged over the preset's zoom options (`zoom={{ maxScale: 16 }}` keeps the rest), and `zoom={false}` turns zoom off. Regions need a `detailProvider`; without one, `detailLevel` does nothing. Without `preset`, the map is exactly as before.

## Projections

Mercator is the default. Pass `projection="equalEarth"` (or `preset="v3"`) for the equal-area [Equal Earth](https://en.wikipedia.org/wiki/Equal_Earth_projection) projection, where countries keep their true relative size. Equal Earth uses a 2:1 SVG frame and draws a globe outline in `borderColor`.

```tsx
<WorldMap data={data} projection="equalEarth" />
```

## Themes

`theme="atlasLight"` (set by `preset="v3"`) draws pale blue water inside the globe, white land, soft grey borders and dotted region borders. `theme="atlas"` is the classic atlas look of 2.7: blue water, slate borders, and light land for countries without data, with borders that stay one pixel wide. Colour props you set (`backgroundColor`, `borderColor`, `styleFunction`, ...) override the theme. Without `theme`, the map is unchanged.

```tsx
<WorldMap data={data} theme="atlas" />
```

## Zoom, Pins And Labels

Pass `zoom` (or `preset="v3"`) for zoom and pan with buttons, drag, double-click, keyboard, and ctrl / ⌘ + wheel (a plain wheel still scrolls the page). Zooming also shows country names that fit inside their countries. `pins` draws captioned markers at `[longitude, latitude]`, with or without zoom.

```tsx
<WorldMap
  data={data}
  zoom={{ maxScale: 6 }}
  onZoomChange={(state) => console.log(state.scale)}
  pins={[{ caption: "Paris", coordinates: [2.35, 48.86], countryCode: "FR" }]}
/>
```

When zoomed in to 2x or more, the map draws sharper (Natural Earth 10m) country borders, loaded on demand as a separate file that is not part of the default bundle; `preloadDetailedCountryGeometry()` loads it ahead of time. `zoom.showWater` labels the oceans, seas and largest lakes from another file loaded on first use.

Colors are props: `pinColor`, `pinTextColor`, `pinOutlineColor`, `labelColor`, and `labelHaloColor`. Both projections are supported. Without `zoom`, `richInteraction` and the default render are unchanged. See the [API docs](https://yanivam.github.io/react-svg-worldmap/api#zoom-and-pan).

## States And Provinces

The optional [`react-svg-worldmap-regions`](https://www.npmjs.com/package/react-svg-worldmap-regions) package adds the regions (states, provinces) that have their own government, in 109 countries, or every first-level division of 175 countries with `tier: "all"`. Each country is its own file that downloads only when the map is zoomed in on it (dynamic), or ahead of time with `preloadRegions(["US", "CA"])` (static); without the package, nothing changes.

```tsx
import { createRegionsDetailProvider } from "react-svg-worldmap-regions";

const regions = createRegionsDetailProvider(); // once, outside the component

<WorldMap data={data} preset="v3" detailProvider={regions} />;
```

Any object with `supports` and `loadRegions` can be a `detailProvider`, so you can also serve your own region GeoJSON. See the [API docs](https://yanivam.github.io/react-svg-worldmap/api).

## Data Sources And Neutrality Policy

The bundled map is a small-scale thematic visualization for charts and dashboards. It is not presented as a legal, diplomatic, or authoritative boundary reference.

The project uses a documented source hierarchy instead of treating one raw dataset as authoritative for every geopolitical question:

1. `UNSD M49` and `UNTERM` for neutral naming, codes, and terminology
2. `Natural Earth Admin 0 Countries` for the bundled small-scale geometry
3. A repo-maintained overrides register for disputed or recognition-sensitive cases

This project aims to stay neutral by documenting how naming, geometry, and disputed territories are handled. For sensitive cases, maintainers prefer reviewable documentation and coarse small-scale representation over silent or over-precise political claims.

The package exposes Tier 1 dispute metadata for Crimea, Palestinian Territories, Taiwan, Kashmir, Western Sahara, and Kosovo, with shapes for the disputed territories themselves (for example Crimea rather than all of Ukraine, and the Kashmir areas rather than India, Pakistan, and China). The default map does not change. Turn on the overlay to highlight the territories, with tooltips listing status, recognized sovereign, controlling power, and parties:

```tsx
import { WorldMap } from "react-svg-worldmap";

<WorldMap
  data={[]}
  showDisputedTerritories
  onDisputedTerritoryClick={({ territoryName, dispute }) =>
    console.log(territoryName, dispute.unStanding)
  }
/>;
```

Country callbacks also receive the metadata as `context.dispute`, for example to style the countries involved.

Source attribution and policy details:

- [Map data policy](https://github.com/yanivam/react-svg-worldmap/blob/main/docs/map-data-policy.md)
- [Sensitive-case overrides register](https://github.com/yanivam/react-svg-worldmap/blob/main/docs/map-data-overrides.json)
- [Natural Earth Admin 0 Countries](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/)
- [Natural Earth Admin 0 Breakaway and Disputed Areas](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-breakaway-disputed-areas/) (disputed-territory overlay)
- [UNSD M49](https://unstats.un.org/unsd/methodology/m49/)
- [UNTERM](https://unterm.un.org/)

## Notes

- Country codes use ISO 3166-1 alpha-2 values such as `us`, `fr`, and `jp`.
- The default map is bundled locally with the package.
- The component does not fetch map geometry from a remote API at runtime.

## Accessibility

The component targets WCAG 2.2 AA at the component level:

- A map with nothing interactive in it is an image (`role="img"`) named by `title` (or "World map"). A map with clickable countries, zoom or pins with tooltips is a group (`role="group"`) with the same name, so its controls are not hidden inside an image.
- Each country path carries a `<title>` with its name and value. Clickable countries are buttons (or links) in the tab order; when zoomed in, countries out of view leave it.
- Tooltips open on keyboard focus as on hover, and `Escape` closes them.
- Pins with a `tooltip` have a 24 px target, a tab stop and the tooltip as their name; `shape` lets pins differ by more than colour.
- `dataList` lists every country with data in HTML, for users who cannot hover the map. Colour (fill opacity, by default) is otherwise the only cue to a country's value: pass `dataList`, or a `styleFunction` or `color` with enough contrast, when values matter.
- Regions (`detailLevel="regions"`), region labels and water labels are visual context only and hidden from assistive technology.
- The zoom buttons are named and the zoom level is announced. In `atlasLight`, labels meet 4.5:1 and borders 3:1 against the land; `atlas` keeps its 2.x borders, and the default theme's fill opacities do not reach 3:1.
- Decorative layers are `aria-hidden`.

### Responsibilities of the consuming application

Because `<WorldMap>` is a self-contained SVG widget and not a full page, the host application should provide page-level landmarks:

| Requirement | WCAG criterion | What to do |
| --- | --- | --- |
| Skip link | 2.4.1 Bypass Blocks | Add a visually-hidden `<a href="#main-content">Skip to main content</a>` as the first focusable element in your page shell |
| `<main>` landmark | 1.3.1 Info and Relationships | Wrap the primary page content in `<main id="main-content">` |
| `<nav>` landmark | 1.3.1 Info and Relationships | Wrap your site navigation in `<nav aria-label="Main">` |

<!-- npm-readme:end -->

## Repository Development

This repository is a Yarn workspace with two packages:

- `lib` for the published component package
- `website` for the documentation and examples site

### Prerequisites

- Node `>=18`
- Yarn

```bash
yarn install
```

### Build the package

```bash
yarn build:package
```

To build and pack a local tarball for testing from the package directory:

```bash
cd lib
yarn build:local
```

### Run the documentation site

The site imports the local package build from `lib/dist`, so build the package first:

```bash
yarn build:package
yarn start:website
```

The development server starts at `http://localhost:3000`.

### Build the full site

```bash
yarn build
```

This runs `build:package` and then `build:website`.

### README workflow

- `README.md` is the canonical source for package-facing documentation.
- `lib/README.md` is generated from the marked npm README section in the root README.
- Run `yarn generate:readme` after editing package-facing README content.
- CI fails if the generated package README is out of date.

## License

MIT
