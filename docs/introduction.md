---
sidebar_position: 1
slug: /
---

# Introduction

![react-svg-worldmap](./media/logo.svg)

## Why is it different?

Focus on simple and free.

- **Open source and free, with no limits.** MIT licensed. No registration, no API key, no map service, no quota: it is just a React component.
- **Equal Earth.** The equal-area Equal Earth projection shows every country at its true relative size. The familiar Mercator stays the default.
- **Open map data.** Countries, regions, oceans and lakes come from Natural Earth, in the public domain, under a documented [map data policy](https://github.com/yanivam/react-svg-worldmap/blob/main/docs/map-data-policy.md).
- **Small and self-contained for simple cases.** The core is under 90 kB minified and gzipped, with its dependencies and the world map included, and a map of countries makes no network requests. Finer detail is in separate files that load only when used; see [Size](https://github.com/yanivam/react-svg-worldmap#size).
- **Finer detail only when you want it.** Sharper borders, oceans and lakes, and states, provinces and other regions (with the optional [`react-svg-worldmap-regions`](https://www.npmjs.com/package/react-svg-worldmap-regions) package) load dynamically as you zoom in, or ahead of time with `preloadDetailedCountryGeometry()` and `preloadRegions()`.
- **Easy to learn, easy to use, easy to customize.** `preset="v3"` sets up the 3.x look in one prop.

See it all together in the [states and provinces example](/examples/regions):

```tsx
<WorldMap
  title="Cloud regions"
  data={[]}
  preset="v3"
  detailProvider={regions}
  pins={cloudRegionPins}
/>
```

## Yet another package for world map...but why?

It all started with a fun project that I was building and needed to draw simple yet beautiful world's map. Searching for solutions I found many potential solutions like MapBox and Google Maps, but they were "too smart" for what I needed. They needed to "call home" for the data, they supported tons of options I didn't need, and while they included react-integrations, they were not completely native to the react world. There was definitely something missing. And that's when react-svg-worldmap started.
