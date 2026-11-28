import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";

import WorldMap from "../index.js";
import { loadWater } from "../geometry/water.js";
import {
  createWaterLabelCandidate,
  placeWaterLabels,
} from "../labels/placement.js";

vi.mock("react-path-tooltip", () => ({ PathTooltip: () => null }));

const DATA = [{ country: "us" as const, value: 1 }];
const texts = (container: HTMLElement) =>
  [...container.querySelectorAll(".worldmap__water-labels text")].map(
    (text) => text.textContent,
  );

describe("water data", () => {
  it("has the oceans, seas and 100 lakes, with UN-usage names", async () => {
    const water = await loadWater();
    const names = water.labels.map((label) => label.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "North Atlantic Ocean",
        "Indian Ocean",
        "Mediterranean Sea",
        "Sea of Japan",
        "Persian Gulf",
      ]),
    );
    expect(water.lakes).toHaveLength(100);
    expect(water.lakes.map((lake) => lake.properties.n)).toEqual(
      expect.arrayContaining(["Lake Superior", "Lake Victoria", "Lake Baikal"]),
    );
  });
});

describe("zoom.showWater", () => {
  it("draws nothing without it", async () => {
    const { container } = render(
      <WorldMap data={DATA} size={640} zoom theme="atlasLight" />,
    );
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(container.querySelector(".worldmap__lakes")).toBeNull();
    expect(container.querySelector(".worldmap__water-labels")).toBeNull();
  });

  it("labels the oceans and draws the lakes as water", async () => {
    const { container } = render(
      <WorldMap
        data={DATA}
        size={640}
        theme="atlasLight"
        projection="equalEarth"
        zoom={{ showWater: true }}
        waterLabelColor="#123456"
      />,
    );
    await waitFor(() =>
      expect(texts(container)).toEqual(
        expect.arrayContaining(["Indian Ocean"]),
      ),
    );
    const label = container.querySelector(".worldmap__water-labels text")!;
    expect(label.getAttribute("font-style")).toBe("italic");
    expect(label.getAttribute("fill")).toBe("#123456");
    const lakes = container.querySelector(".worldmap__lakes")!;
    expect(lakes.getAttribute("fill")).toBe("#DCEFF9");
    expect(lakes.getAttribute("d")).toMatch(/^M/);
  });

  it("shows smaller seas and lake names only when zoomed in", async () => {
    const { container } = render(
      <WorldMap
        data={DATA}
        size={640}
        zoom={{ showWater: true, initialScale: 8 }}
      />,
    );
    await waitFor(() =>
      expect(
        container.querySelectorAll(
          '.worldmap__water-labels [data-water-kind="lake"]',
        ).length,
      ).toBeGreaterThan(0),
    );
  });
});

describe("water label placement", () => {
  it("keeps oceans over seas and drops lake names that don't fit", () => {
    const ocean = createWaterLabelCandidate(
      { key: "o", kind: "ocean", name: "Ocean" },
      [0, 0],
      10,
    );
    const sea = createWaterLabelCandidate(
      { key: "s", kind: "sea", name: "Sea" },
      [0, 0],
      10,
    );
    expect(placeWaterLabels([sea, ocean]).map((l) => l.key)).toEqual(["o"]);
    const tiny = {
      bounds: [
        [0, 0],
        [5, 5],
      ] as [[number, number], [number, number]],
      centroid: [2, 2] as [number, number],
      width: 5,
      height: 5,
      area: 25,
    };
    expect(
      createWaterLabelCandidate(
        { key: "l", kind: "lake", name: "Lake Long Name" },
        [2, 2],
        10,
        tiny,
      ),
    ).toBeUndefined();
    expect(
      placeWaterLabels([ocean], [{ x: 0, y: 0, width: 10, height: 10 }]),
    ).toEqual([]);
  });
});
