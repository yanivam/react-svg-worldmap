import * as React from "react";
import WorldMap from "react-svg-worldmap";
import { createRegionsDetailProvider } from "react-svg-worldmap-regions";
import { gdpData } from "../data/CountryData";
import { cloudRegionPins } from "../data/cloudRegionPins";

// Create the provider once. Each country's states and provinces download
// the first time you zoom in on it, and never before.
const regions = createRegionsDetailProvider();

export default function Regions(): JSX.Element {
  return (
    <WorldMap
      title="GDP per capita"
      data={gdpData}
      valuePrefix="$"
      color="#00897b"
      size="responsive"
      // Pale blue water inside the globe, white land, soft grey borders.
      theme="atlasLight"
      projection="equalEarth"
      // Drag, double-click or use the buttons to zoom, up to 64x. Country,
      // region, ocean, sea and lake names appear where they fit.
      zoom={{ maxScale: 64, showRegionLabels: true, showWater: true }}
      // Zoomed in far enough, the map draws the states and provinces of the
      // countries in view.
      detailLevel="regions"
      detailProvider={regions}
      // A pin per AWS (orange), Azure (blue) and Google Cloud (red) region,
      // in the middle of its state or province. Zoom in to see them all.
      pins={cloudRegionPins}
    />
  );
}
