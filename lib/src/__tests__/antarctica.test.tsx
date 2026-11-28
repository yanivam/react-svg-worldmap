import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import WorldMap, { preloadDetailedCountryGeometry } from "../index.js";
import { mapThemes } from "../constants.js";

vi.mock("react-path-tooltip", () => ({ PathTooltip: () => null }));

const DATA = [{ country: "us" as const, value: 1 }];
const antarctica = (container: HTMLElement) =>
  container.querySelector(".worldmap__antarctica");

describe("showAntarctica", () => {
  it("draws nothing by default, so the 2.x map is unchanged", () => {
    const { container } = render(<WorldMap data={DATA} />);
    expect(antarctica(container)).toBeNull();
    expect(container.querySelector('[data-country-code="AQ"]')).toBeNull();
  });

  it("draws Antarctica as land without data", () => {
    const { container } = render(
      <WorldMap
        data={DATA}
        projection="equalEarth"
        theme="atlasLight"
        showAntarctica
      />,
    );
    const path = antarctica(container)!;
    expect(path.getAttribute("d")).toMatch(/^M/);
    expect(path.getAttribute("fill")).toBe(mapThemes.atlasLight.landColor);
    expect(path.getAttribute("pointer-events")).toBe("none");
    // The land beneath the countries includes it.
    expect(
      container.querySelector(".worldmap__land")!.getAttribute("d"),
    ).toContain(path.getAttribute("d"));
  });

  it("is an outline in the default theme", () => {
    const { container } = render(<WorldMap data={DATA} showAntarctica />);
    expect(antarctica(container)!.getAttribute("fill")).toBe("none");
  });

  it("uses the detailed outline when zoomed in", async () => {
    await preloadDetailedCountryGeometry();
    const plain = render(
      <WorldMap data={DATA} projection="equalEarth" showAntarctica />,
    );
    const zoomed = render(
      <WorldMap
        data={DATA}
        projection="equalEarth"
        showAntarctica
        zoom={{ initialScale: 4 }}
      />,
    );
    await waitFor(() =>
      expect(
        antarctica(zoomed.container)!.getAttribute("d")!.length,
      ).toBeGreaterThan(
        antarctica(plain.container)!.getAttribute("d")!.length * 2,
      ),
    );
  });
});
