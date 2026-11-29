import type GeoJSON from "geojson";
import { useEffect, useState } from "react";
import type { GeoPath } from "d3-geo";
import { feature as topoFeature } from "topojson-client";

export type CountryFeature = GeoJSON.Feature & {
  properties: { N: string; I: string };
};

let pending: Promise<CountryFeature[]> | undefined = undefined;
let loaded: CountryFeature[] | undefined = undefined;
// The import() calls for each country's full-detail file, which come with
// the detailed world file.
let fineCountryLoaders: Readonly<Record<string, () => Promise<unknown>>> = {};

/**
 * Loads and decodes the detailed (Natural Earth 10m) country geometry. The
 * data is a separate file that bundlers emit as its own chunk, so it is only
 * downloaded the first time this runs. A failed load can be retried.
 */
export function loadDetailedCountryFeatures(): Promise<CountryFeature[]> {
  if (pending) return pending;
  pending = import("../map-assets/countries-detailed.cjs").then((module) => {
    // Native ESM and most bundlers expose module.exports as `default`; some
    // CommonJS interop returns module.exports itself.
    const topology =
      (module as { default?: typeof module.default }).default ??
      (module as unknown as typeof module.default);
    fineCountryLoaders = topology.fineLoaders;
    loaded = (
      topoFeature(
        topology,
        topology.objects.countries,
      ) as unknown as GeoJSON.FeatureCollection
    ).features as CountryFeature[];
    return loaded;
  });
  pending.catch(() => {
    pending = undefined;
  });
  return pending;
}

/**
 * Starts loading the detailed country borders that the map draws when
 * zoomed in, for example on hover over a map, so the first zoom past
 * `detailedGeometryMinScale` shows them straight away.
 */
export function preloadDetailedCountryGeometry(): Promise<void> {
  return loadDetailedCountryFeatures().then(() => undefined);
}

/**
 * The detailed country features while `active`, or `undefined` while they
 * are loading, not wanted, or failed to load (the map then keeps the default
 * borders).
 */
export function useDetailedCountryFeatures(
  active: boolean,
): CountryFeature[] | undefined {
  const [features, setFeatures] = useState(loaded);
  useEffect(() => {
    if (!active || features) return undefined;
    let cancelled = false;
    loadDetailedCountryFeatures().then(
      (result) => {
        if (!cancelled) setFeatures(result);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [active, features]);
  return active ? features : undefined;
}

// Projected detailed paths per projection, in the order of the default
// countries. A country missing from the detailed data keeps its default path.
const pathCache = new Map<string, Array<string | undefined>>();
export function getDetailedCountryPaths(
  projection: string,
  pathGenerator: GeoPath,
  countries: readonly CountryFeature[],
  detailed: readonly CountryFeature[],
): Array<string | undefined> {
  let paths = pathCache.get(projection);
  if (!paths) {
    const byCode = new Map(detailed.map((f) => [f.properties.I, f]));
    paths = countries.map((country) => {
      const match = byCode.get(country.properties.I);
      return (match && compactPath(pathGenerator(match))) ?? undefined;
    });
    pathCache.set(projection, paths);
  }
  return paths;
}

// Full-detail countries (zoom 16 and above, FINE_MIN_SCALE in index.tsx),
// one file per country.
const fineCountries = new Map<string, CountryFeature>();
const finePending = new Map<string, Promise<CountryFeature | undefined>>();

/**
 * Loads one country at full detail; each file loads once. Needs the detailed
 * world file loaded first (it lists the files).
 */
export function loadFineCountry(
  countryCode: string,
): Promise<CountryFeature | undefined> {
  const known = finePending.get(countryCode);
  if (known) return known;
  const loader = fineCountryLoaders[countryCode];
  if (!loader) return Promise.resolve(undefined);
  const pendingCountry = loader().then((module) => {
    const topology = ((module as { default?: unknown }).default ??
      module) as Parameters<typeof topoFeature>[0];
    const [country] = (
      topoFeature(
        topology,
        topology.objects.countries!,
      ) as unknown as GeoJSON.FeatureCollection
    ).features as CountryFeature[];
    if (country) fineCountries.set(countryCode, country);
    return country;
  });
  finePending.set(countryCode, pendingCountry);
  pendingCountry.catch(() => {
    finePending.delete(countryCode);
  });
  return pendingCountry;
}

/**
 * The full-detail countries loaded so far, while `active`, loading the ones
 * in `countryCodes` that are not loaded yet. Re-renders as each arrives.
 */
export function useFineCountries(
  active: boolean,
  countryCodes: readonly string[],
): ReadonlyMap<string, CountryFeature> {
  const [, setVersion] = useState(0);
  const key = active ? countryCodes.join(",") : "";
  useEffect(() => {
    if (!active) return undefined;
    const state = { cancelled: false };
    const onLoad = () => {
      if (!state.cancelled) setVersion((version) => version + 1);
    };
    for (const code of countryCodes) {
      if (!fineCountries.has(code))
        loadFineCountry(code).then(onLoad, () => undefined);
    }
    return () => {
      state.cancelled = true;
    };
    // Key stands for countryCodes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key]);
  return fineCountries;
}

/** The visible part of the map, in projected coordinates. */
export interface ViewRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface ProjectedPart {
  bounds: [[number, number], [number, number]];
  d: string | undefined;
  polygon: GeoJSON.Polygon;
}

// Each country's polygons with their projected bounds, per projection, so
// only the parts in view are drawn (Russia's Kaliningrad, France's overseas
// departments). Paths are projected the first time a part is in view.
const partCache = new WeakMap<CountryFeature, Map<string, ProjectedPart[]>>();
function partsOf(
  projection: string,
  pathGenerator: GeoPath,
  country: CountryFeature,
): ProjectedPart[] {
  let byProjection = partCache.get(country);
  if (!byProjection) {
    byProjection = new Map();
    partCache.set(country, byProjection);
  }
  let parts = byProjection.get(projection);
  if (!parts) {
    const geometry = country.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
    const polygons: GeoJSON.Position[][][] =
      geometry.type === "Polygon"
        ? [geometry.coordinates]
        : geometry.coordinates;
    parts = polygons.map((coordinates) => {
      const polygon: GeoJSON.Polygon = { type: "Polygon", coordinates };
      return { polygon, bounds: pathGenerator.bounds(polygon), d: undefined };
    });
    byProjection.set(projection, parts);
  }
  return parts;
}

/**
 * The path of the parts of a country that are in `view` (all of it without
 * a view), or undefined when no part is.
 */
export function getCountryPathInView(
  projection: string,
  pathGenerator: GeoPath,
  country: CountryFeature,
  view: ViewRect | undefined,
): string | undefined {
  const parts = partsOf(projection, pathGenerator, country).filter(
    ({ bounds: [[x0, y0], [x1, y1]] }) =>
      !view ||
      (x1 >= view.left &&
        x0 <= view.right &&
        y1 >= view.top &&
        y0 <= view.bottom),
  );
  if (parts.length === 0) return undefined;
  for (const part of parts)
    part.d ??= compactPath(pathGenerator(part.polygon)) ?? "";
  return parts.map((part) => part.d).join("");
}

// Projected full-detail paths, per projection and country.
const finePathCache = new Map<string, string | undefined>();
export function getFineCountryPath(
  projection: string,
  pathGenerator: GeoPath,
  country: CountryFeature,
): string | undefined {
  const key = `${projection}:${country.properties.I}`;
  if (!finePathCache.has(key))
    finePathCache.set(key, compactPath(pathGenerator(country)));
  return finePathCache.get(key);
}

/**
 * A path with its numbers rounded to hundredths of a map unit (the map is
 * 960 units wide, so a hundredth is a fraction of a pixel even at 64x).
 * Detailed geometry then makes paths about half as long, which the browser
 * parses and draws faster.
 */
export function compactPath(d: string): string;
export function compactPath(d: string | null | undefined): string | undefined;
export function compactPath(d: string | null | undefined): string | undefined {
  return d?.replace(/-?\d+\.\d{3,}/g, (n) =>
    String(Math.round(Number(n) * 100) / 100),
  );
}
