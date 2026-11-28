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
  it("is drawn by default, and not as a country", () => {
    const { container } = render(<WorldMap data={DATA} />);
    expect(antarctica(container)).not.toBeNull();
    expect(container.querySelector('[data-country-code="AQ"]')).toBeNull();
  });

  it("can be turned off, for the 2.x map", () => {
    const { container } = render(
      <WorldMap data={DATA} showAntarctica={false} />,
    );
    expect(antarctica(container)).toBeNull();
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
    // It paints itself; the land beneath the countries leaves it out.
    expect(
      container.querySelector(".worldmap__land")!.getAttribute("d"),
    ).not.toContain(path.getAttribute("d"));
  });

  it("is an outline in the default theme", () => {
    const { container } = render(<WorldMap data={DATA} />);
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
