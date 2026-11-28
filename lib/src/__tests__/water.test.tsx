import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";

import WorldMap from "../index.js";
import { loadWater } from "../geometry/water.js";
import {
  createWaterLabelCandidate,
  placeWaterLabels,
  waterLabelLayouts,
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

  it(
    "shows smaller seas and lake names only when zoomed in",
    { timeout: 20000 },
    async () => {
      const { container } = render(
        <WorldMap data={DATA} size={640} zoom={{ showWater: true }} />,
      );
      // Double-click three times on the Great Lakes (zoom 2, 4, 8).
      const svg = container.querySelector("svg[aria-label]")!;
      for (let i = 0; i < 3; i += 1)
        fireEvent.doubleClick(svg, { clientX: 165, clientY: 230 });
      await waitFor(
        () =>
          expect(
            container.querySelectorAll(
              '.worldmap__water-labels [data-water-kind="lake"]',
            ).length,
          ).toBeGreaterThan(0),
        { timeout: 15000 },
      );
    },
  );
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

describe("water label layout", () => {
  it("splits only names of three or more words, into two balanced lines", () => {
    expect(waterLabelLayouts("Red Sea")).toEqual([["Red Sea"]]);
    expect(waterLabelLayouts("North Atlantic Ocean")).toEqual([
      ["North Atlantic Ocean"],
      ["North Atlantic", "Ocean"],
    ]);
    expect(waterLabelLayouts("Gulf of Saint Lawrence")).toEqual([
      ["Gulf of Saint Lawrence"],
      ["Gulf of Saint", "Lawrence"],
    ]);
  });

  it("uses two lines when one would reach land, and drops what fits neither", () => {
    const sea = {
      key: "s",
      kind: "sea" as const,
      name: "North Atlantic Ocean",
    };
    const twoLinesOnly = (_box: unknown, lines: number) => lines === 2;
    const label = createWaterLabelCandidate(
      sea,
      [0, 0],
      10,
      undefined,
      twoLinesOnly,
    );
    expect(label?.lines).toEqual(["North Atlantic", "Ocean"]);
    expect(label!.height).toBeCloseTo(24);
    expect(
      createWaterLabelCandidate(sea, [0, 0], 10, undefined, () => false),
    ).toBeUndefined();
    expect(
      createWaterLabelCandidate(
        { ...sea, name: "Red Sea" },
        [0, 0],
        10,
        undefined,
        twoLinesOnly,
      ),
    ).toBeUndefined();
  });
});

describe("ocean label size", () => {
  it("shrinks an ocean name, down to a third, to stay over water", () => {
    const ocean = { key: "o", kind: "ocean" as const, name: "Indian Ocean" };
    // Fits once the label is at most 40 wide.
    const narrow = (box: { width: number }) => box.width <= 40;
    const label = createWaterLabelCandidate(
      ocean,
      [0, 0],
      10,
      undefined,
      narrow,
    );
    expect(label!.fontSize).toBeLessThan(10);
    expect(label!.fontSize).toBeGreaterThanOrEqual(3.4);
    expect(
      createWaterLabelCandidate(ocean, [0, 0], 10, undefined, () => false),
    ).toBeUndefined();
    // Seas do not shrink.
    expect(
      createWaterLabelCandidate(
        { ...ocean, kind: "sea", name: "Red Sea Gulf" },
        [0, 0],
        10,
        undefined,
        (box) => box.width <= 10,
      ),
    ).toBeUndefined();
  });
});

describe("water labels on the map", () => {
  it("draws two-line labels as two text spans", async () => {
    const { container } = render(
      <WorldMap
        data={DATA}
        size={960}
        projection="equalEarth"
        zoom={{ showWater: true }}
      />,
    );
    await waitFor(() => expect(texts(container).length).toBeGreaterThan(5));
    // Two-line labels are drawn with text spans.
    const multi = container.querySelectorAll(".worldmap__water-labels tspan");
    expect(multi.length % 2).toBe(0);
  });
});
