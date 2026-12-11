import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import WorldMap from "../index.js";
import type { DetailProvider, DetailView } from "../index.js";

// The 3.0 view-based path against the real, optional regions package (the
// website's dependency). Without it this file is skipped, visibly; CI sets
// REQUIRE_REGIONS=1 so a missing package fails instead. Behavior without the
// package is covered by the other tests, with mock providers.
vi.mock("react-path-tooltip", () => ({
  PathTooltip: () => null,
}));

// A variable name, so the test also runs where the package is missing.
const regionsPackageName = "react-svg-worldmap-regions";
const regionsPackage = (await import(
  /* @vite-ignore */ regionsPackageName
).catch(() => null)) as typeof import("react-svg-worldmap-regions") | null;
const required = process.env.REQUIRE_REGIONS === "1";

const regionIds = (container: HTMLElement) =>
  Array.from(container.querySelectorAll("path[data-region-id]"), (path) =>
    path.getAttribute("data-region-id")!,
  );

describe.skipIf(regionsPackage == null && !required)(
  "with react-svg-worldmap-regions",
  () => {
    it("is installed", () => {
      expect(regionsPackage).not.toBeNull();
    });

    it("loads level 0, then the level-1 chunks in view, as you zoom", async () => {
      const real = regionsPackage!.createRegionsDetailProvider({
        countries: ["CA"],
      });
      const keys: string[] = [];
      const views: DetailView[] = [];
      const provider: DetailProvider = {
        supports: (code) => real.supports(code),
        viewKey: (code, view) => {
          const key = real.viewKey(code, view);
          keys.push(key);
          return key;
        },
        loadRegions: (code, view) => {
          views.push(view!);
          return real.loadRegions(code, view);
        },
      };
      const { container } = render(
        <WorldMap
          data={[{ country: "ca", value: 1 }]}
          size={640}
          zoom={{ initialScale: 4 }}
          detailLevel="regions"
          detailProvider={provider}
        />,
      );
      // Zoom 4, the top-left corner: Canada's level-0 regions.
      await waitFor(() =>
        expect(regionIds(container).some((id) => id.startsWith("CA-"))).toBe(
          true,
        ),
      );
      expect(keys).toContain("0");
      expect(views[0]!.scale).toBe(4);

      // Zoom 8: level 1, only the chunks in view.
      fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
      await waitFor(() => expect(views.some((v) => v.scale === 8)).toBe(true));
      await waitFor(() =>
        expect(regionIds(container).length).toBeGreaterThan(0),
      );
      const level1 = keys.filter((key) => key.startsWith("1:"));
      expect(level1.length).toBeGreaterThan(0);
      const allRegions = (await regionsPackage!.loadRegionCollection("CA", {
        level: 1,
      }))!.regions.length;
      const inView = (await regionsPackage!.loadRegionCollection("CA", {
        level: 1,
        bounds: [
          views.at(-1)!.bounds[0][0],
          views.at(-1)!.bounds[0][1],
          views.at(-1)!.bounds[1][0],
          views.at(-1)!.bounds[1][1],
        ],
      }))!.regions.length;
      expect(inView).toBeGreaterThan(0);
      expect(inView).toBeLessThan(allRegions);
    });

    it("gives Israel no regions by default, and its districts with tier all", () => {
      const governing = regionsPackage!.createRegionsDetailProvider();
      const all = regionsPackage!.createRegionsDetailProvider({ tier: "all" });
      expect(governing.supports("IL")).toBe(false);
      expect(all.supports("IL")).toBe(true);
    });

    it('draws its regions without style attributes in styleMode="attributes"', async () => {
      const { container } = render(
        <WorldMap
          data={[{ country: "ca", value: 1 }]}
          size={640}
          zoom={{ initialScale: 4 }}
          detailLevel="regions"
          detailProvider={regionsPackage!.createRegionsDetailProvider({
            countries: ["CA"],
          })}
          styleMode="attributes"
        />,
      );
      await waitFor(() =>
        expect(regionIds(container).length).toBeGreaterThan(0),
      );
      expect(container.querySelectorAll("svg [style]")).toHaveLength(0);
    });
  },
);
