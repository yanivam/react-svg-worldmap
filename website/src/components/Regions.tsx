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
      // The 3.x look: Equal Earth, the atlasLight theme, and zoom up to 64x
      // with the names of countries, states, oceans, seas and lakes.
      preset="v3"
      // States and provinces, drawn once zoomed in.
      detailProvider={regions}
      // A pin per AWS, Azure and Google Cloud region. Hover or Tab to one
      // for its name.
      pins={cloudRegionPins}
    />
  );
}
