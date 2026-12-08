import * as React from "react";
import { useState } from "react";
import type { CountryContext } from "react-svg-worldmap";
import WorldMap from "react-svg-worldmap";
import { gdpData } from "../data/CountryData";
import { useMapTheme } from "./mapTheme";

const money = new Intl.NumberFormat("en", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

// Hover (or Tab to) a country for a formatted tooltip; click it to select it.
// The selected country is outlined and named below the map.
export default function TooltipsAndClicks(): JSX.Element {
  const theme = useMapTheme();
  const [selected, setSelected] = useState<CountryContext>();

  return (
    <>
      <WorldMap
        {...theme}
        title="GDP per capita: hover for details, click to select"
        color="#22c55e"
        data={gdpData}
        tooltipTextFunction={({ countryName, countryValue = 0 }) =>
          `${countryName}: ${money.format(countryValue)} per person`
        }
        onClickFunction={setSelected}
        styleFunction={({ countryCode, countryValue, minValue, maxValue }) => ({
          fill: "#22c55e",
          fillOpacity:
            countryValue === undefined
              ? 0
              : 0.2 + (0.6 * (countryValue - minValue)) / (maxValue - minValue),
          stroke:
            countryCode === selected?.countryCode
              ? theme.borderColor
              : "#9ca3af",
          strokeWidth: countryCode === selected?.countryCode ? 2 : 0.5,
          cursor: "pointer",
        })}
      />
      <p aria-live="polite">
        {selected
          ? `${selected.countryName}: ${
              selected.countryValue === undefined
                ? "no data"
                : `${money.format(selected.countryValue)} per person`
            }`
          : "Click a country."}
      </p>
    </>
  );
}
