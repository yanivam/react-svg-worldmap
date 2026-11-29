import * as React from "react";
import { useState } from "react";
import WorldMap from "react-svg-worldmap";
import type { MapTheme, ProjectionOption } from "react-svg-worldmap";
import { gdpData } from "../data/CountryData";
import { useMapTheme } from "./mapTheme";

// Compare the projections and themes. Equal Earth is equal-area: Greenland
// shrinks and Africa shows its true size. atlasLight draws pale water inside
// the globe; atlas is the classic atlas look of 2.7, with blue water, slate
// borders and light land. Borders stay one pixel wide as you zoom, and any
// color prop you pass (backgroundColor, borderColor, styleFunction, ...)
// overrides the theme.
export default function ProjectionsAndThemes(): JSX.Element {
  const siteTheme = useMapTheme();
  const [theme, setTheme] = useState<MapTheme>("atlasLight");
  const [projection, setProjection] = useState<ProjectionOption>("equalEarth");

  // The atlas palettes are the same in light and dark mode; only the tooltip
  // follows the site. The default theme takes all the site's map colors.
  const colors =
    theme === "default"
      ? siteTheme
      : {
          tooltipBgColor: siteTheme.tooltipBgColor,
          tooltipTextColor: siteTheme.tooltipTextColor,
        };

  return (
    <>
      <select
        aria-label="Theme"
        value={theme}
        onChange={(e) => setTheme(e.target.value as MapTheme)}>
        <option value="atlasLight">Atlas light</option>
        <option value="atlas">Atlas</option>
        <option value="default">Default</option>
      </select>{" "}
      <select
        aria-label="Projection"
        value={projection}
        onChange={(e) => setProjection(e.target.value as ProjectionOption)}>
        <option value="equalEarth">Equal Earth</option>
        <option value="mercator">Mercator</option>
      </select>
      <WorldMap
        {...colors}
        theme={theme}
        title="GDP per capita"
        color="#e65100"
        valuePrefix="$"
        size="responsive"
        data={gdpData}
        projection={projection}
        zoom={{ maxScale: 8 }}
        frame
      />
    </>
  );
}
