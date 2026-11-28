import type GeoJSON from "geojson";
import { useEffect, useState } from "react";
import { feature as topoFeature } from "topojson-client";

/** A named ocean, sea or lake label, at `[longitude, latitude]`. */
export interface WaterLabel {
  name: string;
  kind: "ocean" | "sea" | "lake";
  coordinates: [number, number];
  /** Zoom level from which the label is shown. */
  minScale: number;
}

export interface WaterData {
  labels: WaterLabel[];
  /** The largest lakes, drawn as water. */
  lakes: Array<GeoJSON.Feature & { properties: { n: string } }>;
}

let pending: Promise<WaterData> | undefined = undefined;
let loaded: WaterData | undefined = undefined;

/**
 * Loads the water labels and lakes. The data is a separate file that
 * bundlers emit as its own chunk, so it downloads only the first time it is
 * needed. A failed load can be retried.
 */
export function loadWater(): Promise<WaterData> {
  if (pending) return pending;
  pending = import("../map-assets/water.cjs").then((module) => {
    // Native ESM and most bundlers expose module.exports as `default`.
    const data =
      (module as { default?: typeof module.default }).default ??
      (module as unknown as typeof module.default);
    loaded = {
      labels: data.labels.map(({ n, k, p, z }) => ({
        name: n,
        kind: k,
        coordinates: p,
        minScale: z,
      })),
      lakes: (
        topoFeature(
          data.lakes,
          data.lakes.objects.lakes,
        ) as unknown as GeoJSON.FeatureCollection
      ).features as WaterData["lakes"],
    };
    return loaded;
  });
  pending.catch(() => {
    pending = undefined;
  });
  return pending;
}

/** The water data while `active`, or `undefined` until it has loaded. */
export function useWater(active: boolean): WaterData | undefined {
  const [data, setData] = useState(loaded);
  useEffect(() => {
    if (!active || data) return undefined;
    let cancelled = false;
    loadWater().then(
      (result) => {
        if (!cancelled) setData(result);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [active, data]);
  return active ? data : undefined;
}
