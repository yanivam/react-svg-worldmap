import { geoMercator } from "d3-geo";
import { describe, expect, it } from "vitest";

import { projectMapPins, resolvePinSize } from "../pins/mapPins.js";

describe("map pins", () => {
  it("projects valid longitude and latitude coordinates", () => {
    const pins = projectMapPins(
      [{ caption: "Washington, DC", coordinates: [-77.0163, 38.9047] }],
      geoMercator(),
      1,
    );

    expect(pins).toHaveLength(1);
    expect(typeof pins[0]!.x).toBe("number");
    expect(typeof pins[0]!.y).toBe("number");
  });

  it("ignores invalid coordinates", () => {
    const pins = projectMapPins(
      [
        { caption: "Invalid longitude", coordinates: [200, 0] },
        { caption: "Invalid latitude", coordinates: [0, -120] },
      ],
      geoMercator(),
      1,
    );

    expect(pins).toEqual([]);
  });

  it("keeps higher-priority pins when captions collide", () => {
    const pins = projectMapPins(
      [
        {
          caption: "Low priority",
          coordinates: [0, 0],
          priority: 1,
        },
        {
          caption: "High priority",
          coordinates: [0.1, 0.1],
          priority: 10,
        },
      ],
      geoMercator(),
      1,
    );

    expect(pins).toHaveLength(1);
    expect(pins[0]!.pin.caption).toBe("High priority");
  });

  const stacked = [
    { caption: "Low", coordinates: [0, 0] as [number, number], priority: 1 },
    {
      caption: "High",
      coordinates: [0.01, 0.01] as [number, number],
      priority: 10,
    },
  ];

  it("drops overlapping markers without captions", () => {
    const pins = projectMapPins(stacked, geoMercator(), 1, {
      captions: false,
    });
    expect(pins.map((pin) => pin.pin.caption)).toEqual(["High"]);
  });

  it("keeps overlapping markers with keepOverlapping", () => {
    const withoutCaptions = projectMapPins(stacked, geoMercator(), 1, {
      captions: false,
      keepOverlapping: true,
    });
    expect(withoutCaptions).toHaveLength(2);
    const withCaptions = projectMapPins(stacked, geoMercator(), 1, {
      keepOverlapping: true,
    });
    expect(withCaptions.map((pin) => pin.showCaption)).toEqual([true, false]);
  });
});

describe("resolvePinSize", () => {
  it("grows from the minimum at zoom 1 to full size at maxScale", () => {
    expect(resolvePinSize(1, 64, 0.5)).toBe(0.5);
    expect(resolvePinSize(8, 64, 0.5)).toBeCloseTo(0.75);
    expect(resolvePinSize(64, 64, 0.5)).toBe(1);
    expect(resolvePinSize(128, 64, 0.5)).toBe(1);
    expect(resolvePinSize(4, 64, 1)).toBe(1);
    expect(resolvePinSize(4, 1, 0.5)).toBe(1);
  });
});
