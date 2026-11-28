/**
 * Builds website/src/data/cloudRegionPins.ts: one pin per AWS, Azure and
 * Google Cloud region, placed in the middle of the state or province
 * (react-svg-worldmap-regions) that the region's city is in.
 *
 * Cities: AWS from src/data/awsRegionLocations.ts; Azure and Google Cloud
 * from their public region lists (sources below), with city coordinates
 * rounded to 0.01°. Regions in a country the map does not draw (Singapore,
 * Bahrain) keep the city's position.
 *
 * Run from website/: node scripts/build-cloud-region-pins.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { geoArea, geoCentroid, geoContains } from "d3-geo";
import { createRequire } from "node:module";
import { feature } from "topojson-client";
import {
  loadRegionCollection,
  regionCountryCodes,
} from "react-svg-worldmap-regions";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const outputPath = path.join(root, "src/data/cloudRegionPins.ts");

const colors = { aws: "#FF9900", azure: "#0078D4", gcp: "#EA4335" };

// cspell:disable
// Azure: https://learn.microsoft.com/azure/reliability/regions-list
// (public regions with a published geography; government and China
// regions are left out).
const azure = [
  ["East US", -78.39, 36.67],
  ["East US 2", -78.39, 36.67],
  ["Central US", -93.62, 41.59],
  ["North Central US", -87.63, 41.88],
  ["South Central US", -98.49, 29.42],
  ["West Central US", -104.82, 41.14],
  ["West US", -122.42, 37.78],
  ["West US 2", -119.85, 47.23],
  ["West US 3", -112.07, 33.45],
  ["Canada Central", -79.38, 43.65],
  ["Canada East", -71.3, 46.85],
  ["Brazil South", -46.63, -23.55],
  ["Mexico Central", -100.39, 20.59],
  ["Chile Central", -70.67, -33.45],
  ["North Europe", -6.26, 53.35],
  ["West Europe", 4.9, 52.37],
  ["UK South", -0.13, 51.51],
  ["UK West", -3.18, 51.48],
  ["France Central", 2.35, 48.86],
  ["Germany West Central", 8.68, 50.11],
  ["Norway East", 10.75, 59.91],
  ["Sweden Central", 17.14, 60.67],
  ["Switzerland North", 8.54, 47.38],
  ["Poland Central", 21.01, 52.23],
  ["Italy North", 9.19, 45.46],
  ["Spain Central", -3.7, 40.42],
  ["Belgium Central", 4.35, 50.85],
  ["UAE North", 55.27, 25.2],
  ["Qatar Central", 51.53, 25.29],
  ["Israel Central", 34.78, 32.09],
  ["South Africa North", 28.05, -26.2],
  ["Central India", 73.86, 18.52],
  ["South India", 80.27, 13.08],
  ["West India", 72.88, 19.08],
  ["East Asia", 114.17, 22.32],
  ["Southeast Asia", 103.82, 1.35],
  ["Japan East", 139.69, 35.68],
  ["Japan West", 135.5, 34.69],
  ["Korea Central", 126.98, 37.57],
  ["Korea South", 129.08, 35.18],
  ["Australia East", 151.21, -33.87],
  ["Australia Southeast", 144.96, -37.81],
  ["Australia Central", 149.13, -35.28],
  ["New Zealand North", 174.76, -36.85],
  ["Indonesia Central", 106.85, -6.21],
  ["Malaysia West", 101.69, 3.14],
];
// Google Cloud: https://cloud.google.com/about/locations
const gcp = [
  ["us-central1", -95.86, 41.26],
  ["us-east1", -80.01, 33.2],
  ["us-east4", -77.49, 39.04],
  ["us-east5", -83.0, 39.96],
  ["us-south1", -96.8, 32.78],
  ["us-west1", -121.18, 45.59],
  ["us-west2", -118.24, 34.05],
  ["us-west3", -111.89, 40.76],
  ["us-west4", -115.14, 36.17],
  ["northamerica-northeast1", -73.57, 45.5],
  ["northamerica-northeast2", -79.38, 43.65],
  ["northamerica-south1", -100.39, 20.59],
  ["southamerica-east1", -46.63, -23.55],
  ["southamerica-west1", -70.67, -33.45],
  ["europe-central2", 21.01, 52.23],
  ["europe-north1", 27.15, 60.62],
  ["europe-north2", 18.07, 59.33],
  ["europe-southwest1", -3.7, 40.42],
  ["europe-west1", 3.82, 50.45],
  ["europe-west2", -0.13, 51.51],
  ["europe-west3", 8.68, 50.11],
  ["europe-west4", 6.83, 53.44],
  ["europe-west6", 8.54, 47.38],
  ["europe-west8", 9.19, 45.46],
  ["europe-west9", 2.35, 48.86],
  ["europe-west10", 13.4, 52.52],
  ["europe-west12", 7.69, 45.07],
  ["me-central1", 51.53, 25.29],
  ["me-central2", 50.1, 26.43],
  ["me-west1", 34.78, 32.09],
  ["africa-south1", 28.05, -26.2],
  ["asia-east1", 120.52, 24.05],
  ["asia-east2", 114.17, 22.32],
  ["asia-northeast1", 139.69, 35.68],
  ["asia-northeast2", 135.5, 34.69],
  ["asia-northeast3", 126.98, 37.57],
  ["asia-south1", 72.88, 19.08],
  ["asia-south2", 77.21, 28.61],
  ["asia-southeast1", 103.71, 1.34],
  ["asia-southeast2", 106.85, -6.21],
  ["australia-southeast1", 151.21, -33.87],
  ["australia-southeast2", 144.96, -37.81],
];
// cspell:enable

// AWS: the region codes and city coordinates of awsRegionLocations.ts.
function awsRegions() {
  const text = readFileSync(
    path.join(root, "src/data/awsRegionLocations.ts"),
    "utf8",
  );
  return [
    ...text.matchAll(
      /regionCode: "([^"]+)",[\s\S]*?coordinates: \[(-?[\d.]+), (-?[\d.]+)\]/g,
    ),
  ].map(([, code, lon, lat]) => [code, Number(lon), Number(lat)]);
}

// The middle of a polygon: the middle of the widest inside stretch of the
// parallel through its centroid.
function middle(polygon) {
  const [, latitude] = geoCentroid(polygon);
  const crossings = [];
  for (const ring of polygon.coordinates)
    for (let i = 1; i < ring.length; i += 1) {
      const [x1, y1] = ring[i - 1];
      const [x2, y2] = ring[i];
      if (y1 > latitude !== y2 > latitude)
        crossings.push(x1 + ((latitude - y1) / (y2 - y1)) * (x2 - x1));
    }
  crossings.sort((a, b) => a - b);
  let best = null;
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const width = crossings[i + 1] - crossings[i];
    if (best == null || width > best.width)
      best = { width, x: (crossings[i] + crossings[i + 1]) / 2 };
  }
  return best == null ? geoCentroid(polygon) : [best.x, latitude];
}

const round = (value) => Math.round(value * 100) / 100;

// Countries, to find which country's regions to search.
const detailed = require(
  path.join(
    path.dirname(require.resolve("react-svg-worldmap")),
    "map-assets/countries-detailed.cjs",
  ),
);
const countries = feature(detailed, detailed.objects.countries).features;
const withRegions = new Set(regionCountryCodes);

async function place([name, lon, lat], provider) {
  const point = [lon, lat];
  const country = countries.find((c) => geoContains(c, point));
  const code = country?.properties.I;
  let region;
  if (code && withRegions.has(code)) {
    const collection = await loadRegionCollection(code, 1);
    region = collection.regions.find((r) => geoContains(r.geometry, point));
  }
  const center = region
    ? middle(
        (region.geometry.type === "Polygon"
          ? [region.geometry.coordinates]
          : region.geometry.coordinates
        )
          .map((coordinates) => ({ type: "Polygon", coordinates }))
          .sort((a, b) => geoArea(b) - geoArea(a))[0],
      )
    : point;
  return {
    provider,
    caption: name,
    regionId: region?.id ?? null,
    countryCode: code ?? null,
    coordinates: [round(center[0]), round(center[1])],
  };
}

const placed = [];
for (const entry of awsRegions()) placed.push(await place(entry, "aws"));
for (const entry of azure) placed.push(await place(entry, "azure"));
for (const entry of gcp) placed.push(await place(entry, "gcp"));

// Several clouds in one state share its middle; spread them out in a row.
const byRegion = new Map();
for (const pin of placed) {
  const key = pin.regionId ?? `${pin.coordinates}`;
  if (!byRegion.has(key)) byRegion.set(key, []);
  byRegion.get(key).push(pin);
}
for (const group of byRegion.values())
  group.forEach((pin, i) => {
    pin.coordinates[0] = round(
      pin.coordinates[0] + (i - (group.length - 1) / 2) * 0.4,
    );
  });

// Earlier pins win when pins overlap; interleave the clouds so each shows
// up at every zoom level.
const queues = ["aws", "azure", "gcp"].map((provider) =>
  placed.filter((pin) => pin.provider === provider),
);
const ordered = [];
while (queues.some((queue) => queue.length > 0))
  for (const queue of queues) if (queue.length > 0) ordered.push(queue.shift());

const lines = [
  "/* prettier-ignore */",
  "// AUTO-GENERATED by website/scripts/build-cloud-region-pins.mjs - do not edit.",
  "// cspell:disable",
  'import type { MapPin } from "react-svg-worldmap";',
  "",
  "/** Pin colours of the three clouds. */",
  `export const cloudColors = ${JSON.stringify(colors)} as const;`,
  "",
  "/**",
  " * One pin per AWS, Azure and Google Cloud region, in the middle of the",
  " * state or province its city is in.",
  " */",
  "export const cloudRegionPins: MapPin[] = [",
  ...ordered.map(
    ({ provider, caption, coordinates, countryCode }) =>
      `  { caption: ${JSON.stringify(caption)}, coordinates: [${coordinates.join(", ")}], kind: ${JSON.stringify(provider)}, color: cloudColors.${provider}${countryCode ? `, countryCode: ${JSON.stringify(countryCode)}` : ""} },`,
  ),
  "];",
  "",
];
writeFileSync(outputPath, lines.join("\n"), "utf8");
const unplaced = placed.filter((pin) => pin.regionId == null);
console.log(
  `Wrote ${placed.length} pins (${unplaced.length} at their city: ${unplaced.map((p) => p.caption).join(", ")})`,
);
