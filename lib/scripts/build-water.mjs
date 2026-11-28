/**
 * Builds the water data that the map loads lazily with
 * `zoom={{ showWater: true }}` (lib/src/map-assets/water.cjs):
 * - labels for the oceans and seas (with gulfs, bays, straits and other
 *   named marine areas), each with the zoom level it appears at;
 * - the 100 largest lakes, drawn as water (the country borders include
 *   lakes as land), with their names.
 *
 * Input: Natural Earth 10m "Geography marine polys" and "Lakes", v5.1.2
 * (public domain), downloaded once into ../.cache/ and checked against a
 * pinned SHA-256. Names follow docs/map-data-policy.md (UN usage).
 *
 * Run from lib/:
 *   node scripts/build-water.mjs          # write the asset
 *   node scripts/build-water.mjs --check  # fail if out of date
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { geoArea, geoCentroid, geoContains } from "d3-geo";
import { feature } from "topojson-client";
import { quantize } from "topojson-client";
import { topology } from "topojson-server";
import {
  presimplify,
  simplify,
  sphericalTriangleArea,
} from "topojson-simplify";

const libRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const outputPath = path.join(libRoot, "src/map-assets/water.cjs");
const cacheDir = path.join(libRoot, "../.cache");
const version = "v5.1.2";
const sources = {
  marine: {
    file: "ne_10m_geography_marine_polys.geojson",
    sha256: "53f865e8ffa966cdd402145c82c5cd14ee7ce974cd0eb9a3f59f03a4cfd2d66c",
  },
  lakes: {
    file: "ne_10m_lakes.geojson",
    sha256: "2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9",
  },
};
const lakeCount = 100;
// Same detail as the detailed country borders (zoom up to 64x).
const quantization = 1e5;
const minWeight = 2.5e-9;
// Marine feature classes that are not open water to label.
const skippedClasses = new Set(["river", "reef"]);

async function readSource({ file, sha256 }) {
  const target = path.join(cacheDir, `${version}-${file}`);
  if (!existsSync(target)) {
    const url = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${version}/geojson/${file}`;
    console.log(`Downloading ${url}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Download failed: ${response.status}`);
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  }
  const bytes = readFileSync(target);
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (sha !== sha256)
    throw new Error(`${target} has SHA-256 ${sha}, expected ${sha256}.`);
  return JSON.parse(bytes.toString("utf8"));
}

function polygonsOf(geometry) {
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

// d3's winding: each polygon covers less than a hemisphere.
function rewind(geometry) {
  return {
    type: "MultiPolygon",
    coordinates: polygonsOf(geometry).map((rings) =>
      geoArea({ type: "Polygon", coordinates: rings }) > 2 * Math.PI
        ? rings.map((ring) => ring.slice().reverse())
        : rings,
    ),
  };
}

// A point well inside a polygon: the middle of the widest inside stretch
// along a few parallels.
function labelPoint(polygon) {
  const [, centroidLat] = geoCentroid(polygon);
  const lats = polygon.coordinates[0].map(([, lat]) => lat);
  const south = Math.min(...lats);
  const north = Math.max(...lats);
  let best = null;
  for (const latitude of [
    centroidLat,
    south + (north - south) * 0.35,
    south + (north - south) * 0.5,
    south + (north - south) * 0.65,
  ]) {
    const crossings = [];
    for (const ring of polygon.coordinates)
      for (let i = 1; i < ring.length; i += 1) {
        const [x1, y1] = ring[i - 1];
        const [x2, y2] = ring[i];
        if (y1 > latitude !== y2 > latitude)
          crossings.push(x1 + ((latitude - y1) / (y2 - y1)) * (x2 - x1));
      }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const width = crossings[i + 1] - crossings[i];
      if (best == null || width > best.width)
        best = {
          width,
          point: [(crossings[i] + crossings[i + 1]) / 2, latitude],
        };
    }
  }
  return best?.point ?? geoCentroid(polygon);
}

function largestPolygon(geometry) {
  return rewind(geometry)
    .coordinates.map((coordinates) => ({ type: "Polygon", coordinates }))
    .sort((a, b) => geoArea(b) - geoArea(a))[0];
}

const round = (value) => Math.round(value * 100) / 100;
const titleCase = (name) =>
  name === name.toUpperCase()
    ? name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : name;

function buildMarineLabels(marine) {
  const labels = [];
  for (const { properties, geometry } of marine.features) {
    const name = properties.name ?? properties.label;
    if (!name || geometry == null) continue;
    if (skippedClasses.has(properties.featurecla)) continue;
    const [lon, lat] = labelPoint(largestPolygon(geometry));
    labels.push({
      n: titleCase(name.trim()),
      k: properties.featurecla === "ocean" ? "ocean" : "sea",
      p: [round(lon), round(lat)],
      // Natural Earth's web zoom for the label, as a map zoom level.
      z: Math.max(1, 2 ** (Math.max(1, properties.min_label ?? 4) - 2)),
    });
  }
  return labels.sort(
    (a, b) => a.z - b.z || a.n.localeCompare(b.n) || a.p[0] - b.p[0],
  );
}

function readCountries() {
  const asset = path.join(libRoot, "src/map-assets/countries-detailed.cjs");
  const text = readFileSync(asset, "utf8");
  const topo = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf(";")));
  return feature(topo, topo.objects.countries).features;
}

function buildLakes(lakes, countries) {
  // Lakes split into several features are joined by name.
  const byName = new Map();
  for (const { properties, geometry } of lakes.features) {
    const name = properties.name?.trim();
    if (!name || geometry == null) continue;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(...rewind(geometry).coordinates);
  }
  const largest = [...byName]
    .map(([name, coordinates]) => {
      const geometry = { type: "MultiPolygon", coordinates };
      return { name, geometry, area: geoArea(geometry) };
    })
    .sort((a, b) => b.area - a.area || a.name.localeCompare(b.name))
    .slice(0, lakeCount);
  // A lake the country borders already leave as water (the Caspian Sea)
  // only needs a label.
  const drawn = [];
  const labelOnly = [];
  for (const lake of largest) {
    const point = labelPoint(largestPolygon(lake.geometry));
    if (countries.some((country) => geoContains(country, point)))
      drawn.push(lake);
    else
      labelOnly.push({
        n: lake.name,
        k: "lake",
        p: [round(point[0]), round(point[1])],
        z: 1,
      });
  }
  const weighted = presimplify(
    topology({
      lakes: {
        type: "FeatureCollection",
        features: drawn.map(({ name, geometry }) => ({
          type: "Feature",
          properties: { n: name },
          geometry,
        })),
      },
    }),
    sphericalTriangleArea,
  );
  const topo = quantize(simplify(weighted, minWeight), quantization);
  for (const geometry of topo.objects.lakes.geometries) delete geometry.id;
  return { topo, labelOnly, names: largest.map(({ name }) => name) };
}

const [marine, lakes] = await Promise.all([
  readSource(sources.marine),
  readSource(sources.lakes),
]);
const { topo, labelOnly, names } = buildLakes(lakes, readCountries());
const labels = [...buildMarineLabels(marine), ...labelOnly];
const output = [
  "/* prettier-ignore */",
  "// AUTO-GENERATED by lib/scripts/build-water.mjs - do not edit.",
  `// Source: Natural Earth 10m marine polys and lakes ${version} (public domain).`,
  `module.exports = ${JSON.stringify({ labels, lakes: topo })};`,
  "",
].join("\n");

if (process.argv.includes("--check")) {
  if (!existsSync(outputPath) || readFileSync(outputPath, "utf8") !== output) {
    console.error(
      "src/map-assets/water.cjs is out of date. Run: node scripts/build-water.mjs",
    );
    process.exit(1);
  }
  console.log("src/map-assets/water.cjs is up to date.");
} else {
  writeFileSync(outputPath, output, "utf8");
  console.log(
    `Wrote src/map-assets/water.cjs (${(Buffer.byteLength(output) / 1024).toFixed(1)} KB): ${labels.length} labels, ${names.length} lakes (${topo.objects.lakes.geometries.length} drawn)`,
  );
}
