import * as React from "react";
import WorldMap from "react-svg-worldmap";
import { createRegionsDetailProvider } from "react-svg-worldmap-regions";
import { cloudRegionPins } from "../data/cloudRegionPins";

// Create the provider once. Each country's states and provinces download
// the first time you zoom in on it, and never before.
const regions = createRegionsDetailProvider();

export default function Regions(): JSX.Element {
  return (
    <WorldMap
      title="Cloud regions"
      data={[]}
      size="responsive"
      // Pale blue water inside the globe, white land, soft grey borders.
      theme="atlasLight"
      projection="equalEarth"
      zoom={{
        // Drag, double-click or use the buttons to zoom, up to 64x.
        maxScale: 64,
        // Country, region, ocean, sea and lake names appear where they fit;
        // countries and regions too small for their name show a short one
        // (USA, MA).
        countryLabelFormat: "auto",
        showRegionLabels: true,
        showWater: true,
        // Pins start at 30% of their size, so every one fits the world
        // view, and grow as you zoom in; their names show from 8x.
        pinMinSize: 0.3,
        pinCaptionMinScale: 8,
        // Pins never hide each other; a name that would overlap is hidden.
        keepOverlappingPins: true,
      }}
      // Zoomed in far enough, the map draws the states and provinces of the
      // countries in view.
      detailLevel="regions"
      detailProvider={regions}
      // A pin per AWS (orange), Azure (blue) and Google Cloud (red)
      // region, in a row below the name of its state or province. Hover
      // one for its cloud, display name and programmatic name.
      pins={cloudRegionPins}
    />
  );
}
