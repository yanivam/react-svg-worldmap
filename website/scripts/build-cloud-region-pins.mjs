/**
 * Builds website/src/data/cloudRegionPins.ts: one pin per AWS, Azure and
 * Google Cloud region, in the state or province (react-svg-worldmap-regions)
 * that the region's city is in, in a row below the state's label. Uses the
 * governing tier, the provider's default, as the example does. Every pin
 * stands on land, in its own country and region (the build fails if one
 * cannot); in a country without regions the row goes near the city, along
 * a parallel or, where the land is narrow (Israel), a meridian.
 *
 * Cities: AWS from src/data/awsRegionLocations.ts; Azure and Google Cloud
 * from their public region lists (sources below), with city coordinates
 * rounded to 0.01°. Regions in a country the map does not draw (Singapore,
 * Bahrain) keep the city's position.
 *
 * Run from website/: node scripts/build-cloud-region-pins.mjs
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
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

// Each at least 3:1 against the land and the water (WCAG 1.4.11): a darker
// orange than AWS's own. The shapes tell the clouds apart without colour
// (WCAG 1.4.1).
const colors = { aws: "#C46A00", azure: "#0078D4", gcp: "#EA4335" };
const shapes = { aws: "square", azure: "diamond", gcp: "pin" };

// cspell:disable
// Each entry: programmatic name, display name, longitude, latitude.
// Azure: https://learn.microsoft.com/azure/reliability/regions-list
// (public regions with a published geography; government and China
// regions are left out).
const azure = [
  ["eastus", "East US", -78.39, 36.67],
  ["eastus2", "East US 2", -78.39, 36.67],
  ["centralus", "Central US", -93.62, 41.59],
  ["northcentralus", "North Central US", -87.63, 41.88],
  ["southcentralus", "South Central US", -98.49, 29.42],
  ["westcentralus", "West Central US", -104.82, 41.14],
  ["westus", "West US", -122.42, 37.78],
  ["westus2", "West US 2", -119.85, 47.23],
  ["westus3", "West US 3", -112.07, 33.45],
  ["canadacentral", "Canada Central", -79.38, 43.65],
  ["canadaeast", "Canada East", -71.3, 46.85],
  ["brazilsouth", "Brazil South", -46.63, -23.55],
  ["mexicocentral", "Mexico Central", -100.39, 20.59],
  ["chilecentral", "Chile Central", -70.67, -33.45],
  ["northeurope", "North Europe", -6.26, 53.35],
  ["westeurope", "West Europe", 4.9, 52.37],
  ["uksouth", "UK South", -0.13, 51.51],
  ["ukwest", "UK West", -3.18, 51.48],
  ["francecentral", "France Central", 2.35, 48.86],
  ["germanywestcentral", "Germany West Central", 8.68, 50.11],
  ["norwayeast", "Norway East", 10.75, 59.91],
  ["swedencentral", "Sweden Central", 17.14, 60.67],
  ["switzerlandnorth", "Switzerland North", 8.54, 47.38],
  ["polandcentral", "Poland Central", 21.01, 52.23],
  ["italynorth", "Italy North", 9.19, 45.46],
  ["spaincentral", "Spain Central", -3.7, 40.42],
  ["belgiumcentral", "Belgium Central", 4.35, 50.85],
  ["uaenorth", "UAE North", 55.27, 25.2],
  ["qatarcentral", "Qatar Central", 51.53, 25.29],
  ["israelcentral", "Israel Central", 34.78, 32.09],
  ["southafricanorth", "South Africa North", 28.05, -26.2],
  ["centralindia", "Central India", 73.86, 18.52],
  ["southindia", "South India", 80.27, 13.08],
  ["westindia", "West India", 72.88, 19.08],
  ["eastasia", "East Asia", 114.17, 22.32],
  ["southeastasia", "Southeast Asia", 103.82, 1.35],
  ["japaneast", "Japan East", 139.69, 35.68],
  ["japanwest", "Japan West", 135.5, 34.69],
  ["koreacentral", "Korea Central", 126.98, 37.57],
  ["koreasouth", "Korea South", 129.08, 35.18],
  ["australiaeast", "Australia East", 151.21, -33.87],
  ["australiasoutheast", "Australia Southeast", 144.96, -37.81],
  ["australiacentral", "Australia Central", 149.13, -35.28],
  ["newzealandnorth", "New Zealand North", 174.76, -36.85],
  ["indonesiacentral", "Indonesia Central", 106.85, -6.21],
  ["malaysiawest", "Malaysia West", 101.69, 3.14],
];
// Google Cloud: https://cloud.google.com/about/locations (display name: the
// region's location).
const gcp = [
  ["us-central1", "Iowa", -95.86, 41.26],
  ["us-east1", "South Carolina", -80.01, 33.2],
  ["us-east4", "Northern Virginia", -77.49, 39.04],
  ["us-east5", "Columbus", -83.0, 39.96],
  ["us-south1", "Dallas", -96.8, 32.78],
  ["us-west1", "Oregon", -121.18, 45.59],
  ["us-west2", "Los Angeles", -118.24, 34.05],
  ["us-west3", "Salt Lake City", -111.89, 40.76],
  ["us-west4", "Las Vegas", -115.14, 36.17],
  ["northamerica-northeast1", "Montréal", -73.57, 45.5],
  ["northamerica-northeast2", "Toronto", -79.38, 43.65],
  ["northamerica-south1", "Querétaro", -100.39, 20.59],
  ["southamerica-east1", "São Paulo", -46.63, -23.55],
  ["southamerica-west1", "Santiago", -70.67, -33.45],
  ["europe-central2", "Warsaw", 21.01, 52.23],
  ["europe-north1", "Finland", 27.15, 60.62],
  ["europe-north2", "Stockholm", 18.07, 59.33],
  ["europe-southwest1", "Madrid", -3.7, 40.42],
  ["europe-west1", "Belgium", 3.82, 50.45],
  ["europe-west2", "London", -0.13, 51.51],
  ["europe-west3", "Frankfurt", 8.68, 50.11],
  ["europe-west4", "Netherlands", 6.83, 53.44],
  ["europe-west6", "Zurich", 8.54, 47.38],
  ["europe-west8", "Milan", 9.19, 45.46],
  ["europe-west9", "Paris", 2.35, 48.86],
  ["europe-west10", "Berlin", 13.4, 52.52],
  ["europe-west12", "Turin", 7.69, 45.07],
  ["me-central1", "Doha", 51.53, 25.29],
  ["me-central2", "Dammam", 50.1, 26.43],
  ["me-west1", "Tel Aviv", 34.78, 32.09],
  ["africa-south1", "Johannesburg", 28.05, -26.2],
  ["asia-east1", "Taiwan", 120.52, 24.05],
  ["asia-east2", "Hong Kong", 114.17, 22.32],
  ["asia-northeast1", "Tokyo", 139.69, 35.68],
  ["asia-northeast2", "Osaka", 135.5, 34.69],
  ["asia-northeast3", "Seoul", 126.98, 37.57],
  ["asia-south1", "Mumbai", 72.88, 19.08],
  ["asia-south2", "Delhi", 77.21, 28.61],
  ["asia-southeast1", "Singapore", 103.71, 1.34],
  ["asia-southeast2", "Jakarta", 106.85, -6.21],
  ["australia-southeast1", "Sydney", 151.21, -33.87],
  ["australia-southeast2", "Melbourne", 144.96, -37.81],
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
      /regionCode: "([^"]+)",\s*awsName: "([^"]+)",[\s\S]*?coordinates: \[(-?[\d.]+), (-?[\d.]+)\]/g,
    ),
  ].map(([, code, name, lon, lat]) => [code, name, Number(lon), Number(lat)]);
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

const providerNames = { aws: "AWS", azure: "Azure", gcp: "Google Cloud" };

async function place([name, displayName, lon, lat], provider) {
  const point = [lon, lat];
  const country = countries.find((c) => geoContains(c, point));
  const code = country?.properties.I;
  let region;
  if (code && withRegions.has(code)) {
    const collection = await loadRegionCollection(code, { level: 1 });
    region = collection.regions.find((r) => geoContains(r.geometry, point));
  }
  // The region's largest polygon: where the map puts its label.
  const polygon = region
    ? (region.geometry.type === "Polygon"
        ? [region.geometry.coordinates]
        : region.geometry.coordinates
      )
        .map((coordinates) => ({ type: "Polygon", coordinates }))
        .sort((a, b) => geoArea(b) - geoArea(a))[0]
    : null;
  return {
    provider,
    caption: name,
    tooltip: `${providerNames[provider]} · ${displayName} · ${name}`,
    region: region ?? null,
    regionId: region?.id ?? null,
    countryCode: code ?? null,
    polygon,
    coordinates: [lon, lat],
  };
}

const placed = [];
for (const entry of awsRegions()) placed.push(await place(entry, "aws"));
for (const entry of azure) placed.push(await place(entry, "azure"));
for (const entry of gcp) placed.push(await place(entry, "gcp"));

// The inside stretches of a polygon along a parallel, west to east.
function stretches(polygon, latitude) {
  const crossings = [];
  for (const ring of polygon.coordinates)
    for (let i = 1; i < ring.length; i += 1) {
      const [x1, y1] = ring[i - 1];
      const [x2, y2] = ring[i];
      if (y1 > latitude !== y2 > latitude)
        crossings.push(x1 + ((latitude - y1) / (y2 - y1)) * (x2 - x1));
    }
  crossings.sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i + 1 < crossings.length; i += 2)
    result.push([crossings[i], crossings[i + 1]]);
  return result;
}

// The map's own border of a country, at full detail where it has one.
const assets = path.join(
  path.dirname(require.resolve("react-svg-worldmap")),
  "map-assets",
);
function countryShape(code) {
  const file = path.join(assets, "countries-fine", `${code}.cjs`);
  if (!existsSync(file))
    return countries.find((c) => c.properties.I === code) ?? null;
  const topo = require(file);
  return feature(topo, topo.objects.countries).features[0];
}

// The polygon of a (multi)polygon that contains a point, else the largest.
function polygonAt(geometry, point) {
  const polygons = (
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates
  ).map((coordinates) => ({ type: "Polygon", coordinates }));
  return (
    polygons.find((polygon) => geoContains(polygon, point)) ??
    polygons.sort((a, b) => geoArea(b) - geoArea(a))[0]
  );
}

// The inside stretch of a polygon along a meridian (swap the axes).
function verticalStretches(polygon, longitude) {
  return stretches(
    {
      coordinates: polygon.coordinates.map((ring) =>
        ring.map(([x, y]) => [y, x]),
      ),
    },
    longitude,
  );
}

// Pins go in a row: AWS, then Azure, then Google Cloud, west to east.
// Every pin must stand on land, in its own country and in its own region
// where it has one (`fits`). With a region, the row sits below the region's
// label (at the centroid of its largest polygon), spread evenly over the
// widest inside stretch of a parallel. Without one, or when that row does
// not fit, the row goes near the anchor point: along a nearby parallel
// where the land is wide enough, else along a meridian (top to bottom).
const order = { aws: 0, azure: 1, gcp: 2 };
const maxSpacing = 0.4; // degrees between pins
const goodSpacing = 0.25;

function evenRow(stretch, latitude, count) {
  const [west, east] = stretch;
  return Array.from({ length: count }, (_, i) => [
    round(west + ((east - west) * (i + 1)) / (count + 1)),
    round(latitude),
  ]);
}

// `count` points spaced along a stretch, centred as near `center` as fits.
function spaced(stretch, center, count, most = maxSpacing) {
  const [low, high] = stretch;
  const spacing = Math.min(most, (high - low) / (count + 1));
  const half = (spacing * (count - 1)) / 2;
  const middle = Math.min(
    Math.max(center, low + spacing + half),
    high - spacing - half,
  );
  return {
    spacing,
    values: Array.from(
      { length: count },
      (_, i) => middle - half + i * spacing,
    ),
  };
}

function nearest(list, value) {
  return (
    list.find(([low, high]) => low <= value && value <= high) ??
    list.sort(
      (a, b) =>
        Math.min(Math.abs(a[0] - value), Math.abs(a[1] - value)) -
        Math.min(Math.abs(b[0] - value), Math.abs(b[1] - value)),
    )[0]
  );
}

// The best row near the anchor: along a nearby parallel, or along a
// meridian (top to bottom) where the land is narrow, scored by the room
// between pins and the distance from the anchor.
function layoutNear(polygon, anchor, count, fits) {
  const [lon, lat] = anchor;
  const offsets = [0];
  for (let step = 1; step <= 12; step += 1)
    offsets.push(-0.05 * step, 0.05 * step);
  let best = null;
  for (const vertical of [false, true])
    for (const offset of offsets) {
      const line = vertical ? lon + offset : lat + offset;
      const stretch = nearest(
        vertical ? verticalStretches(polygon, line) : stretches(polygon, line),
        vertical ? lat : lon,
      );
      if (!stretch) continue;
      // A column is kept short: just enough room for the markers.
      const { spacing, values } = spaced(
        stretch,
        vertical ? lat : lon,
        count,
        vertical ? 0.2 : maxSpacing,
      );
      const points = values.map((value) =>
        vertical ? [round(line), round(value)] : [round(value), round(line)],
      );
      if (vertical) points.reverse();
      if (!points.every(fits)) continue;
      const [x, y] = points[Math.floor(count / 2)];
      const distance = Math.hypot(x - lon, y - lat);
      // Rows read better than columns.
      const score =
        Math.min(spacing, goodSpacing) - distance - (vertical ? 0.02 : 0);
      if (best == null || score > best.score) best = { points, score };
    }
  return best?.points ?? null;
}

const byRegion = new Map();
for (const pin of placed) {
  const key = pin.regionId ?? pin.countryCode ?? `${pin.coordinates}`;
  if (!byRegion.has(key)) byRegion.set(key, []);
  byRegion.get(key).push(pin);
}
const misplaced = [];
for (const group of byRegion.values()) {
  group.sort((a, b) => order[a.provider] - order[b.provider]);
  const { polygon, region, countryCode, coordinates } = group[0];
  const country = countryCode ? countryShape(countryCode) : null;
  const fits = (point) =>
    (country == null || geoContains(country, point)) &&
    (region == null || geoContains(region.geometry, point));
  let points = null;
  if (polygon) {
    const [centroidLon, centroidLat] = geoCentroid(polygon);
    const south = Math.min(...polygon.coordinates[0].map(([, y]) => y));
    // A pin's marker stands above its point, so the row sits well below
    // the label: two thirds of the way to the southern edge, or nearby.
    for (const share of [0.65, 0.55, 0.75, 0.45, 0.35]) {
      const latitude = centroidLat - (centroidLat - south) * share;
      const widest = stretches(polygon, latitude).sort(
        (a, b) => b[1] - b[0] - (a[1] - a[0]),
      )[0];
      if (!widest) continue;
      const row = evenRow(widest, latitude, group.length);
      const spacing = (widest[1] - widest[0]) / (group.length + 1);
      if (row.every(fits) && (spacing >= goodSpacing || group.length === 1)) {
        points = row;
        break;
      }
    }
    points ??= layoutNear(
      polygon,
      [centroidLon, centroidLat - (centroidLat - south) * 0.5],
      group.length,
      fits,
    );
  } else if (country) {
    points = layoutNear(
      polygonAt(country.geometry, coordinates),
      coordinates,
      group.length,
      fits,
    );
  } else {
    // A country the map does not draw (Singapore, Bahrain): a short row
    // at the city.
    points = group.map((_, i) => [
      round(coordinates[0] + (i - (group.length - 1) / 2) * 0.4),
      round(coordinates[1]),
    ]);
  }
  if (points == null) {
    misplaced.push(...group.map((pin) => pin.caption));
    continue;
  }
  group.forEach((pin, i) => {
    pin.coordinates = points[i];
  });
}
if (misplaced.length > 0)
  throw new Error(`No room on land for: ${misplaced.join(", ")}`);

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
  "/** Pin colours and shapes of the three clouds. */",
  `export const cloudColors = ${JSON.stringify(colors)} as const;`,
  `export const cloudShapes = ${JSON.stringify(shapes)} as const;`,
  "",
  "/**",
  " * One pin per AWS, Azure and Google Cloud region, on land in the state or",
  " * province its city is in, or near the city where there is none.",
  " */",
  "export const cloudRegionPins: MapPin[] = [",
  ...ordered.map(
    ({ provider, caption, tooltip, coordinates, countryCode }) =>
      `  { caption: ${JSON.stringify(caption)}, tooltip: ${JSON.stringify(tooltip)}, coordinates: [${coordinates.join(", ")}], kind: ${JSON.stringify(provider)}, color: cloudColors.${provider}, shape: cloudShapes.${provider}${countryCode ? `, countryCode: ${JSON.stringify(countryCode)}` : ""} },`,
  ),
  "];",
  "",
];
writeFileSync(outputPath, lines.join("\n"), "utf8");
const unplaced = placed.filter((pin) => pin.regionId == null);
console.log(
  `Wrote ${placed.length} pins (${unplaced.length} in no region, placed near their city: ${unplaced.map((p) => p.caption).join(", ")})`,
);
