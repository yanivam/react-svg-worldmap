import type { GeoPath } from "d3-geo";
import { describe, expect, it } from "vitest";

import { regions } from "../index.js";
import { countryShortNames } from "../countryShortNames.js";
import {
  createCountryLabelCandidate,
  createCountryLabelCandidateFromAnchor,
  createRegionLabelCandidate,
  placeCountryLabels,
  placeRegionLabels,
  resolveCountryLabelMapFontSize,
  resolveCountryLabelScreenFontSize,
  resolveRegionLabelMapFontSize,
} from "../labels/placement.js";
import type { CountryLabelCandidate } from "../types.js";
import type { ResolvedZoomOptions } from "../zoom/state.js";

const candidate = (
  countryName: string,
  x: number,
  y: number,
  priority: number,
): CountryLabelCandidate => ({
  countryCode: "US",
  countryName,
  label: countryName,
  x,
  y,
  width: 20,
  height: 10,
  availableWidth: 100,
  availableHeight: 60,
  priority,
});

const zoomOptions: ResolvedZoomOptions = {
  enabled: true,
  initialScale: 1,
  minScale: 1,
  maxScale: 8,
  zoomFactor: 1.5,
  showControls: true,
  showCountryLabels: true,
  showRegionLabels: false,
  countryLabelMinFontSize: 12,
  countryLabelMaxFontSize: 20,
  countryLabelZoomGrowthRate: 0.35,
  showPins: true,
};

// Every feature measures 100 × 50 with its centroid in the middle.
const measuredPathGenerator = Object.assign(() => [50, 25], {
  bounds: () => [
    [0, 0],
    [100, 50],
  ],
  area: () => 5000,
  centroid: () => [50, 25],
}) as unknown as GeoPath;

describe("label placement", () => {
  it("keeps higher-priority labels when candidates overlap", () => {
    const labels = placeCountryLabels([
      candidate("Small", 0, 0, 1),
      candidate("Large", 0, 0, 10),
    ]);

    expect(labels).toHaveLength(1);
    expect(labels[0]!.countryName).toBe("Large");
  });

  it("keeps labels that do not overlap", () => {
    const labels = placeCountryLabels([
      candidate("Left", 0, 0, 1),
      candidate("Right", 100, 0, 1),
    ]);

    expect(labels.map((label) => label.countryName)).toEqual(["Left", "Right"]);
  });

  it("creates label candidates with text bounds based on computed font size", () => {
    const feature = {
      type: "Feature",
      properties: { N: "Test Land", I: "US" },
      geometry: { type: "Polygon", coordinates: [] },
    } as const;

    const small = createCountryLabelCandidate(
      measuredPathGenerator,
      feature,
      8,
    );
    const large = createCountryLabelCandidate(
      measuredPathGenerator,
      feature,
      16,
    );

    expect(small).toBeDefined();
    expect(large).toBeDefined();
    expect(large!.width).toBeGreaterThan(small!.width);
    expect(large!.height).toBeGreaterThan(small!.height);
  });

  it("rejects labels that do not fit their country geometry", () => {
    const feature = {
      type: "Feature",
      properties: { N: "Very Long Test Land", I: "US" },
      geometry: { type: "Polygon", coordinates: [] },
    } as const;

    const label = createCountryLabelCandidate(
      measuredPathGenerator,
      feature,
      40,
    );

    expect(label).toBeUndefined();
  });

  it("computes clamped zoom-aware label font sizes", () => {
    expect(resolveCountryLabelScreenFontSize(1, zoomOptions)).toBe(12);
    expect(resolveCountryLabelScreenFontSize(64, zoomOptions)).toBe(20);
    expect(resolveCountryLabelMapFontSize(4, 2, zoomOptions)).toBeCloseTo(
      resolveCountryLabelScreenFontSize(4, zoomOptions) / 2,
    );
  });
});

describe("region label placement", () => {
  const measurement = (
    width: number,
    height: number,
    area = width * height,
  ) => ({
    bounds: [
      [0, 0],
      [width, height],
    ] as [[number, number], [number, number]],
    centroid: [width / 2, height / 2] as [number, number],
    width,
    height,
    area,
  });
  const region = { id: "US-TX", countryCode: "US", name: "Texas" };

  it("labels a region with its name when it fits", () => {
    const label = createRegionLabelCandidate(region, measurement(100, 40), 8);
    expect(label).toMatchObject({
      regionId: "US-TX",
      countryCode: "US",
      label: "Texas",
      x: 50,
      y: 20,
    });
    expect(createRegionLabelCandidate(region, measurement(20, 40), 8)).toBe(
      undefined,
    );
    expect(createRegionLabelCandidate(region, measurement(100, 5), 8)).toBe(
      undefined,
    );
  });

  it("falls back to the short name, or uses the format asked for", () => {
    const massachusetts = {
      id: "US-MA",
      countryCode: "US",
      name: "Massachusetts",
      shortName: "MA",
    };
    const small = measurement(30, 40);
    expect(createRegionLabelCandidate(massachusetts, small, 8)?.label).toBe(
      "MA",
    );
    const wide = measurement(200, 40);
    expect(createRegionLabelCandidate(massachusetts, wide, 8)?.label).toBe(
      "Massachusetts",
    );
    expect(
      createRegionLabelCandidate(massachusetts, wide, 8, "short")?.label,
    ).toBe("MA");
    expect(
      createRegionLabelCandidate(massachusetts, small, 8, "long"),
    ).toBeUndefined();
    expect(createRegionLabelCandidate(region, wide, 8, "short")?.label).toBe(
      "Texas",
    );
    expect(
      createRegionLabelCandidate(region, measurement(20, 40), 8),
    ).toBeUndefined();
  });

  it("drops labels that overlap a country label or a larger region", () => {
    const big = createRegionLabelCandidate(
      { ...region, id: "A" },
      measurement(100, 40, 9000),
      8,
    );
    const small = createRegionLabelCandidate(
      { ...region, id: "B" },
      measurement(100, 40, 10),
      8,
    );
    expect(placeRegionLabels([small, big]).map((l) => l.regionId)).toEqual([
      "A",
    ]);
    expect(placeRegionLabels([big], [candidate("Country", 50, 20, 1)])).toEqual(
      [],
    );
    expect(placeRegionLabels([undefined])).toEqual([]);
  });

  it("sizes region labels smaller than country labels, 9 to 12px", () => {
    const country = resolveCountryLabelScreenFontSize(3, zoomOptions);
    expect(resolveRegionLabelMapFontSize(3, 2, zoomOptions) * 2).toBeCloseTo(
      country * 0.6,
    );
    expect(resolveRegionLabelMapFontSize(1, 1, zoomOptions)).toBe(9);
    expect(resolveRegionLabelMapFontSize(64, 1, zoomOptions)).toBe(12);
  });
});

describe("country label format", () => {
  const anchor = (width: number) => ({
    countryCode: "US",
    countryName: "United States",
    measurement: {
      bounds: [
        [0, 0],
        [width, 40],
      ] as [[number, number], [number, number]],
      centroid: [width / 2, 20] as [number, number],
      width,
      height: 40,
      area: width * 40,
    },
  });

  it("keeps the name by default, as in 2.x", () => {
    expect(createCountryLabelCandidateFromAnchor(anchor(200), 10)?.label).toBe(
      "United States",
    );
    expect(createCountryLabelCandidateFromAnchor(anchor(40), 10)).toBe(
      undefined,
    );
  });

  it("falls back to the UN code with auto, or always uses it with short", () => {
    expect(
      createCountryLabelCandidateFromAnchor(anchor(40), 10, "auto")?.label,
    ).toBe("USA");
    expect(
      createCountryLabelCandidateFromAnchor(anchor(200), 10, "auto")?.label,
    ).toBe("United States");
    expect(
      createCountryLabelCandidateFromAnchor(anchor(200), 10, "short")?.label,
    ).toBe("USA");
    expect(
      createCountryLabelCandidateFromAnchor(anchor(10), 10, "auto"),
    ).toBeUndefined();
  });
});

describe("countryShortNames", () => {
  it("has a letters-only three-letter code for every country, all different", () => {
    const codes = regions.map(({ code }) => countryShortNames[code]);
    for (const code of codes) expect(code).toMatch(/^[A-Z]{3}$/);
    expect(new Set(codes).size).toBe(codes.length);
    expect(countryShortNames.US).toBe("USA");
    expect(countryShortNames.IL).toBe("ISR");
  });
});
