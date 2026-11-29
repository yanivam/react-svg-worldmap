import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import type GeoJSON from "geojson";
import { geoContains } from "d3-geo";
import type { Topology } from "topojson-specification";
import { feature as topoFeature } from "topojson-client";
import { describe, expect, it } from "vitest";

/* Cspell:words uksouth */

// The website's cloud-region example: every pin must stand on land in the
// country it belongs to, as the map draws it at full detail.
const require = createRequire(import.meta.url);
const pinsFile = path.join(
  __dirname,
  "../../../website/src/data/cloudRegionPins.ts",
);
const pins = [
  ...readFileSync(pinsFile, "utf8").matchAll(
    /caption: "(?<caption>[^"]+)".*?coordinates: \[(?<lon>-?[\d.]+), (?<lat>-?[\d.]+)\](?:.*?countryCode: "(?<countryCode>[A-Z]{2})")?/gu,
  ),
].map(({ groups }) => ({
  caption: groups!.caption!,
  point: [Number(groups!.lon), Number(groups!.lat)] as [number, number],
  countryCode: groups!.countryCode,
}));

function country(code: string): GeoJSON.Feature {
  const topo = require(
    path.join(__dirname, "../map-assets/countries-fine", `${code}.cjs`),
  ) as Topology;
  const collection = topoFeature(
    topo,
    topo.objects.countries!,
  ) as GeoJSON.FeatureCollection;
  return collection.features[0]!;
}

// A variable name, so the test also runs where the package is missing.
const regionsPackageName = "react-svg-worldmap-regions";
const regionsPackage = (await import(
  /* @vite-ignore */ regionsPackageName
).catch(() => null)) as typeof import("react-svg-worldmap-regions") | null;
const requireRegions = process.env.REQUIRE_REGIONS === "1";

describe("cloud region pins", () => {
  it("lists all 126 pins", () => {
    expect(pins).toHaveLength(126);
  });

  it.each(pins.filter((pin) => pin.countryCode != null))(
    "$caption stands on land in $countryCode",
    ({ point, countryCode }) => {
      const file = path.join(
        __dirname,
        "../map-assets/countries-fine",
        `${countryCode!}.cjs`,
      );
      expect(existsSync(file)).toBe(true);
      expect(geoContains(country(countryCode!), point)).toBe(true);
    },
  );

  // With the optional regions package installed (the website's
  // dependency), each pin of a country with regions is inside one of them,
  // except where the country's regions leave land without one: England
  // has no regional government, so London's pins are in no region.
  // Skipped, visibly, without the package; CI sets REQUIRE_REGIONS=1.
  it.skipIf(regionsPackage == null && !requireRegions)(
    "stands inside a region where the country has regions",
    async () => {
      expect(regionsPackage).not.toBeNull();
      const outside: string[] = [];
      const inEngland = new Set(["eu-west-2", "uksouth", "europe-west2"]);
      for (const { caption, point, countryCode } of pins) {
        if (
          countryCode == null ||
          inEngland.has(caption) ||
          !regionsPackage!.hasRegions(countryCode)
        )
          continue;
        const collection = await regionsPackage!.loadRegionCollection(
          countryCode,
          { level: 1 },
        );
        if (
          !collection?.regions.some((region) =>
            geoContains(region.geometry, point),
          )
        )
          outside.push(caption);
      }
      expect(outside).toEqual([]);
    },
  );

  it("places only pins of countries the map does not draw without one", () => {
    expect(
      pins.filter((pin) => pin.countryCode == null).map((pin) => pin.caption),
    ).toEqual(expect.arrayContaining(["ap-southeast-1", "me-south-1"]));
    expect(pins.filter((pin) => pin.countryCode == null)).toHaveLength(4);
  });
});
