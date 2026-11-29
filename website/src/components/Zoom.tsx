import * as React from "react";
import WorldMap from "react-svg-worldmap";
import type { ZoomState } from "react-svg-worldmap";
import { populationData } from "../data/CountryData";
import { capitalCityPins } from "../data/countryCapitalPins";
import { useMapTheme } from "./mapTheme";

// Drag to pan; double-click, use the buttons, or hold ctrl (⌘) and scroll to
// zoom. Country names appear where they fit. Pins are [longitude, latitude];
// when they overlap, the earlier one in the array is kept, so zooming in
// shows more of them. (The 2.x `richInteraction` prop, a double-click zoom
// without pan, still works; `zoom` replaces it.)
export default function App(): JSX.Element {
  const theme = useMapTheme();
  const [zoom, setZoom] = React.useState<ZoomState>({
    scale: 1,
    translate: [0, 0],
  });
  return (
    <>
      <WorldMap
        {...theme}
        title="Population"
        color="#3b82f6"
        valueSuffix="million people"
        size="responsive"
        data={populationData}
        zoom={{ maxScale: 8 }}
        onZoomChange={setZoom}
        pins={capitalCityPins}
      />
      <p>Zoom: {zoom.scale.toFixed(1)}x</p>
    </>
  );
}
