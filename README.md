<!-- npm-readme:start -->

<p align="center">
  <img src="docs/media/logo.svg" alt="react-svg-worldmap" width="560" />
</p>

<p align="center">
  <strong>A free, open-source React world map, drawn as SVG.</strong><br />
  No map service, no API key, no usage limits.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/react-svg-worldmap"><img src="https://img.shields.io/npm/v/react-svg-worldmap.svg?style=flat" alt="npm version" /></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/license-MIT-yellow.svg" alt="License: MIT" /></a>
  <a href="https://github.com/yanivam/react-svg-worldmap/actions/workflows/ci.yml"><img src="https://github.com/yanivam/react-svg-worldmap/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

<p align="center">
  <a href="https://yanivam.github.io/react-svg-worldmap"><strong>Documentation</strong></a> ·
  <a href="https://yanivam.github.io/react-svg-worldmap/examples/regions"><strong>Live demo</strong></a> ·
  <a href="https://yanivam.github.io/react-svg-worldmap/api"><strong>API</strong></a>
</p>

<p align="center">
  <img src="docs/media/hero.gif" alt="Video: the react-svg-worldmap logo, why to use it, a demo zooming from the world into the United States and its states, the code behind it, and how to install it" width="800" />
</p>

## Why react-svg-worldmap

- **Open source and free, with no limits.** MIT licensed. No account, no API key, no hosted tiles, no quota.
- **Equal Earth.** Every country at its true relative size.
- **Open map data.** [Natural Earth](https://www.naturalearthdata.com/), in the public domain, under a documented [neutrality policy](https://github.com/yanivam/react-svg-worldmap/blob/main/docs/map-data-policy.md).
- **Small and self-contained.** The core is under 90 kB minified and gzipped, with its dependencies and the world map included, and makes no network requests. Finer detail is in separate files your app downloads only when they are used (see [Size](#size)).
- **Finer detail only when you want it.** Sharper borders, oceans and lakes, and states and provinces load as you zoom in, or ahead of time.

## Quick start

```bash
npm install react-svg-worldmap
```

```tsx
import WorldMap from "react-svg-worldmap";

const data = [
  { country: "cn", value: 1389618778 },
  { country: "in", value: 1311559204 },
  { country: "us", value: 331883986 },
];

<WorldMap data={data} preset="v3" title="Population" />;
```

`preset="v3"` gives the 3.x look in one prop: Equal Earth, the `atlasLight` theme, a responsive size, and zoom up to 64x with the names of countries, oceans, seas and lakes. Leave it out for the 2.x map.

For states and provinces, add the optional regions package and pass its provider:

```bash
npm install react-svg-worldmap-regions
```

```tsx
import { createRegionsDetailProvider } from "react-svg-worldmap-regions";

const regions = createRegionsDetailProvider(); // once, outside the component

<WorldMap data={data} preset="v3" detailProvider={regions} />;
```

## Size

What your users download, minified and gzipped. Only the core loads up front; each other file loads the first time it is needed.

| Part | Loads | Min + gzip | Raw |
| --- | --- | --- | --- |
| Core: the component, the world map, `d3-geo`, `topojson-client` | always | 89 kB | 224 kB minified |
| Detailed borders (`countries-detailed.cjs`) | with `zoom`, from 2x | 229 kB | 1.1 MB |
| Full-resolution borders (`countries-fine/XX.cjs`, one per country) | from 16x, countries in view | 4 kB typical, 157 kB largest (Canada) | 5.0 MB for all 176 |
| Oceans, seas and lakes (`water.cjs`) | with `zoom.showWater` | 95 kB | 360 kB |
| Regions add-on: entry | with `react-svg-worldmap-regions` | 10 kB | 62 kB |
| Regions add-on: one country (`XX.cjs`) | from 4x, countries in view | 3 kB typical, 28 kB largest (US 19 kB) |  |
| Regions add-on: detail chunks | from 8x, the part in view | 9 kB typical, 112 kB largest |  |

The npm packages are larger, because they ship every detail file: `react-svg-worldmap` is 1.9 MB packed (7.1 MB unpacked), and `react-svg-worldmap-regions` is 5.8 MB packed (16.6 MB unpacked). A map without `zoom` loads only the core.

## Learn more

|  |  |
| --- | --- |
| **[Quick start](https://yanivam.github.io/react-svg-worldmap/quick-start)** | Install and draw your first map |
| **[Examples](https://yanivam.github.io/react-svg-worldmap/examples/regions)** | Live examples with their code: states and provinces, projections and themes, tooltips, zoom and pins, and more |
| **[Customization](https://yanivam.github.io/react-svg-worldmap/customization)** | Themes, projections, sizing, styles, zoom, pins and labels |
| **[API](https://yanivam.github.io/react-svg-worldmap/api)** | Every prop and export |
| **[Accessibility](https://yanivam.github.io/react-svg-worldmap/accessibility)** | WCAG 2.2 AA support, and what your page should add |
| **[Map data policy](https://github.com/yanivam/react-svg-worldmap/blob/main/docs/map-data-policy.md)** | Sources, naming, and how disputed territories are handled |

Requires React `>=16.8`. Ships ESM, CJS and TypeScript types. Country codes are ISO 3166-1 alpha-2 (`us`, `fr`, `jp`). The map is a thematic visualization, not a legal boundary reference.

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
