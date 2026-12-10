import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";

import WorldMap, {
  createReadyDetailResult,
  styleModeOptions,
} from "../index.js";
import type { DetailProvider, RegionCollection } from "../index.js";
import { toPresentationAttributes } from "../styleMode.js";

vi.mock("react-path-tooltip", () => ({
  PathTooltip: () => null,
}));

const DATA = [
  { country: "us", value: 100 },
  { country: "ca", value: 50 },
] as const;

// Every element that a server render could give a style attribute.
const everything = {
  data: DATA,
  title: "Test map",
  frame: true,
  dataList: true,
  showDisputedTerritories: true,
  zoom: true,
  onClickFunction: () => undefined,
} as const;

const styleAttributes = (html: string) => html.match(/ style="/g) ?? [];

const blueStyle = () => ({
  fill: "blue",
  opacity: 0.5,
  strokeDasharray: "2 1",
  transition: "fill 1s",
});

const usPath = (container: HTMLElement) =>
  container.querySelector('path[data-country-code="US"]')!;

describe('styleMode="attributes" (#155: strict CSP)', () => {
  it("lists the modes", () => {
    expect(styleModeOptions).toEqual(["inline", "attributes"]);
  });

  it("server-renders no style attribute", () => {
    const html = renderToString(
      <WorldMap {...everything} styleMode="attributes" />,
    );
    expect(styleAttributes(html)).toEqual([]);
    expect(html).toContain('data-worldmap-style="attributes"');
    expect(html).toContain('data-map-transition="on"');
    expect(html).toContain("worldmap__zoom-controls");
  });

  it("leaves the default render on style attributes", () => {
    const html = renderToString(<WorldMap {...everything} />);
    expect(styleAttributes(html).length).toBeGreaterThan(100);
    expect(html).not.toContain("data-worldmap-style");
    expect(html).not.toContain("data-map-transition");
    expect(
      renderToString(<WorldMap {...everything} styleMode="inline" />),
    ).toBe(html);
  });

  it("paints countries with presentation attributes", () => {
    const { container } = render(
      <WorldMap data={DATA} color="red" styleMode="attributes" />,
    );
    const us = usPath(container);
    expect(us).not.toHaveAttribute("style");
    expect(us).toHaveAttribute("fill", "red");
    expect(us).toHaveAttribute("fill-opacity", "0.8");
    expect(us).toHaveAttribute("stroke-width", "1");
    expect(us).toHaveAttribute("cursor", "pointer");
  });

  it("matches the inline colors", () => {
    const inline = render(<WorldMap data={DATA} />).container;
    const attributes = render(
      <WorldMap data={DATA} styleMode="attributes" />,
    ).container;
    const style = (usPath(inline) as SVGPathElement).style;
    const us = usPath(attributes);
    expect(us.getAttribute("fill")).toBe(style.fill);
    expect(us.getAttribute("fill-opacity")).toBe(style.fillOpacity);
    expect(us.getAttribute("stroke")).toBe(style.stroke);
    expect(us.getAttribute("stroke-opacity")).toBe(style.strokeOpacity);
  });

  it("keeps the hover border as attributes", () => {
    const { container } = render(
      <WorldMap data={DATA} styleMode="attributes" />,
    );
    const us = usPath(container);
    fireEvent.mouseOver(us);
    expect(us).toHaveAttribute("stroke-width", "2");
    expect(us).toHaveAttribute("stroke-opacity", "0.5");
    expect(us).not.toHaveAttribute("style");
    fireEvent.mouseOut(us);
    expect(us).toHaveAttribute("stroke-width", "1");
  });

  it("takes only the presentation properties of styleFunction", () => {
    const { container } = render(
      <WorldMap data={DATA} styleMode="attributes" styleFunction={blueStyle} />,
    );
    const us = usPath(container);
    expect(us).toHaveAttribute("fill", "blue");
    expect(us).toHaveAttribute("opacity", "0.5");
    expect(us).toHaveAttribute("stroke-dasharray", "2 1");
    expect(us).not.toHaveAttribute("transition");
    expect(us).not.toHaveAttribute("style");
  });

  it("paints disputed territories with attributes", () => {
    const { container } = render(
      <WorldMap
        data={DATA}
        showDisputedTerritories
        disputedTerritoryColor="#123456"
        styleMode="attributes"
      />,
    );
    const territories = container.querySelectorAll(
      "path[data-disputed-territory]",
    );
    expect(territories.length).toBeGreaterThan(0);
    for (const territory of territories) {
      expect(territory).not.toHaveAttribute("style");
      expect(territory).toHaveAttribute("fill", "#123456");
      expect(territory).toHaveAttribute("fill-opacity", "0.5");
    }
  });

  it("sets the figure background through the DOM, not markup", () => {
    const { container, rerender } = render(
      <WorldMap data={DATA} backgroundColor="#abcdef" styleMode="attributes" />,
    );
    const figure = container.querySelector("figure")!;
    expect(figure.style.backgroundColor).toBe("rgb(171, 205, 239)");
    rerender(
      <WorldMap
        data={DATA}
        theme="atlasLight"
        projection="equalEarth"
        styleMode="attributes"
      />,
    );
    // Water only inside the globe: no figure background, as inline.
    expect(figure.style.backgroundColor).toBe("");
  });

  it("hides the data list with a class", () => {
    const hidden = render(
      <WorldMap data={DATA} dataList styleMode="attributes" />,
    ).container.querySelector("ul")!;
    expect(hidden).toHaveClass(
      "worldmap__data-list",
      "worldmap__visually-hidden",
    );
    expect(hidden).not.toHaveAttribute("style");
    const visible = render(
      <WorldMap data={DATA} dataList="visible" styleMode="attributes" />,
    ).container.querySelector("ul")!;
    expect(visible).toHaveClass("worldmap__data-list");
    expect(visible).not.toHaveClass("worldmap__visually-hidden");
  });

  it("styles the zoom controls and status with classes", () => {
    const { container } = render(
      <WorldMap data={DATA} zoom styleMode="attributes" />,
    );
    expect(container.querySelector(".worldmap__zoom-controls")).not.toBeNull();
    expect(container.querySelectorAll(".worldmap__zoom-button")).toHaveLength(
      3,
    );
    expect(container.querySelector('[aria-live="polite"]')).toHaveClass(
      "worldmap__visually-hidden",
    );
    expect(container.querySelectorAll("[style]")).toHaveLength(1);
    // The one style: the figure background, set through the DOM.
    expect(container.querySelector("[style]")!.tagName).toBe("FIGURE");
  });

  it("turns the layer transition off while dragging", () => {
    const { container } = render(
      <WorldMap
        data={DATA}
        size={400}
        zoom={{ initialScale: 2 }}
        styleMode="attributes"
      />,
    );
    // The map (the zoom buttons' icon is an svg too).
    const svg = container.querySelector("svg[aria-label]")!;
    const layer = container.querySelector('[data-map-layer="countries"]')!;
    expect(layer).toHaveAttribute("data-map-transition", "on");
    fireEvent.mouseDown(svg, { clientX: 50, clientY: 50 });
    fireEvent.mouseMove(svg, { clientX: 70, clientY: 60 });
    expect(layer).toHaveAttribute("data-map-transition", "off");
    expect(layer).not.toHaveAttribute("style");
    fireEvent.mouseUp(svg);
    expect(layer).toHaveAttribute("data-map-transition", "on");
  });

  it("falls back to inline styles for an unknown mode", () => {
    const { container } = render(
      <WorldMap data={DATA} styleMode={"other" as unknown as "inline"} />,
    );
    expect(usPath(container)).toHaveAttribute("style");
  });

  it("draws region borders without styles (detail provider)", async () => {
    const box = (w: number, s: number, e: number, n: number) => ({
      type: "Polygon" as const,
      coordinates: [
        [
          [w, s],
          [w, n],
          [e, n],
          [e, s],
          [w, s],
        ],
      ],
    });
    const canada: RegionCollection = {
      countryCode: "CA",
      countryName: "Canada",
      coverageStatus: "experimental",
      regions: [
        {
          id: "ca-a",
          countryCode: "CA",
          name: "Region A",
          geometry: box(-125, 70, -115, 80),
        },
      ],
    };
    const provider: DetailProvider = {
      supports: (code) => code.toUpperCase() === "CA",
      loadRegions: () => Promise.resolve(createReadyDetailResult(canada)),
    };
    const { container } = render(
      <WorldMap
        data={DATA}
        size={640}
        zoom={{ initialScale: 4 }}
        detailLevel="regions"
        detailProvider={provider}
        styleMode="attributes"
      />,
    );
    await waitFor(() =>
      expect(
        container.querySelectorAll('[data-map-sublayer="regions"] path'),
      ).toHaveLength(1),
    );
    expect(
      container.querySelectorAll(
        "svg [style], .worldmap__wrapper [style]:not(figure)",
      ),
    ).toHaveLength(0);
  });
});

describe("toPresentationAttributes", () => {
  it("keeps presentation properties and drops the rest", () => {
    expect(
      toPresentationAttributes({
        fill: "red",
        fillOpacity: 0,
        strokeWidth: "2px",
        cursor: "pointer",
        transition: "all 1s",
        transform: "scale(2)",
        stroke: undefined,
      }),
    ).toEqual({
      fill: "red",
      fillOpacity: 0,
      strokeWidth: "2px",
      cursor: "pointer",
    });
  });

  it("returns no attributes without a style", () => {
    expect(toPresentationAttributes(undefined)).toEqual({});
  });
});
