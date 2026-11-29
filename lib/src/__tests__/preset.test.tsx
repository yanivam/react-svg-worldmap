import * as React from "react";
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";

import WorldMap from "../index.js";
import type { MapPreset } from "../index.js";
import { applyPreset, mapPresets } from "../preset.js";

// The tooltip needs browser layout APIs.
vi.mock("react-path-tooltip", () => ({
  PathTooltip: () => null,
}));

const DATA = [
  { country: "us", value: 100 },
  { country: "ua", value: 50 },
] as const;

const v3Zoom = mapPresets.v3.zoom;

describe("preset", () => {
  it('renders preset="v3" like the props it sets', () => {
    const { container: preset } = render(<WorldMap data={DATA} preset="v3" />);
    const { container: explicit } = render(
      <WorldMap
        data={DATA}
        theme="atlasLight"
        projection="equalEarth"
        size="responsive"
        detailLevel="regions"
        zoom={v3Zoom}
      />,
    );
    expect(preset.innerHTML).toBe(explicit.innerHTML);
  });

  it("lets passed props override the preset", () => {
    expect(
      applyPreset({
        data: [],
        preset: "v3",
        theme: "atlas",
        projection: "mercator",
        size: 480,
        detailLevel: "countries",
      }),
    ).toMatchObject({
      theme: "atlas",
      projection: "mercator",
      size: 480,
      detailLevel: "countries",
    });
  });

  it("merges a zoom object over the preset's zoom options", () => {
    expect(
      applyPreset({ data: [], preset: "v3", zoom: { maxScale: 8 } }).zoom,
    ).toEqual({ ...v3Zoom, maxScale: 8 });
    expect(applyPreset({ data: [], preset: "v3", zoom: true }).zoom).toEqual(
      v3Zoom,
    );
  });

  it("turns zoom off with zoom={false}", () => {
    expect(applyPreset({ data: [], preset: "v3", zoom: false }).zoom).toBe(
      false,
    );
  });

  it("renders the same without a preset or with an unknown one", () => {
    const { container: plain } = render(<WorldMap data={DATA} />);
    const { container: unknown } = render(
      <WorldMap data={DATA} preset={"v9" as MapPreset} />,
    );
    const { container: proto } = render(
      <WorldMap data={DATA} preset={"toString" as MapPreset} />,
    );
    expect(unknown.innerHTML).toBe(plain.innerHTML);
    expect(proto.innerHTML).toBe(plain.innerHTML);
  });
});
