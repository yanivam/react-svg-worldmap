import type { CSSProperties } from "react";
import type {
  SizeOption,
  CountryContext,
  DisputedTerritoryContext,
  MapTheme,
} from "./types.js";

export const defaultSize = "xl";
export const defaultColor = "#dddddd";
export const defaultDisputedTerritoryColor = "#d32f2f";
export const heightRatio = 3 / 4;
export const defaultPinColor = "#b91c1c";
export const defaultPinTextColor = "#1f2937";
export const defaultPinOutlineColor = "#fff";
export const defaultLabelColor = "#222";

/** The values a theme supplies. Explicit props always take precedence. */
export interface ThemeValues {
  backgroundColor: string;
  borderColor: string;
  frameColor: string;
  labelColor: string;
  labelHaloColor?: string;
  pinColor: string;
  pinTextColor: string;
  pinOutlineColor: string;
  /**
   * Fill of countries without data, and of the land drawn beneath the
   * countries. Unset for the default theme: countries without data are
   * transparent there.
   */
  landColor?: string;
  /** Keep borders one pixel wide even without zoom. */
  nonScalingStroke: boolean;
  /**
   * Region borders (`detailLevel="regions"`). `color` unset means
   * `borderColor`, `opacity` unset means the map's `strokeOpacity`, and
   * `dasharray` unset means solid lines.
   */
  regionBorder: {
    width: number;
    color?: string;
    opacity?: number;
    dasharray?: string;
    /** `round` with a near-zero dash draws dots. */
    linecap?: "butt" | "round";
  };
  /**
   * Font of the country and region labels. Unset keeps the page's font, as
   * in 2.x.
   */
  labelFont?: { family: string; countryWeight: number; regionWeight: number };
  regionLabelColor: string;
  waterLabelColor: string;
  /**
   * Where the water is drawn: the whole map box, or only the globe (the
   * projection's outline; Mercator has no outline, so it fills the box).
   */
  oceanShape: "box" | "globe";
}

export const mapThemeOptions: readonly MapTheme[] = [
  "default",
  "atlas",
  "atlasLight",
];
export const defaultMapTheme: MapTheme = "default";

// Clean sans-serif map labels in the spirit of online maps: medium weight
// for countries, regular for regions. No web font is loaded; the first
// installed family wins.
const mapLabelFont = {
  family: 'Roboto, "Helvetica Neue", Arial, sans-serif',
  countryWeight: 500,
  regionWeight: 400,
};

export const mapThemes: Record<MapTheme, ThemeValues> = {
  default: {
    backgroundColor: "white",
    borderColor: "black",
    frameColor: "black",
    labelColor: defaultLabelColor,
    pinColor: defaultPinColor,
    pinTextColor: defaultPinTextColor,
    pinOutlineColor: defaultPinOutlineColor,
    nonScalingStroke: false,
    regionBorder: { width: 0.75, dasharray: "3 2" },
    regionLabelColor: "#555",
    waterLabelColor: "#4A7A9C",
    oceanShape: "box",
  },
  atlas: {
    backgroundColor: "#A0D7EB",
    borderColor: "#607d86",
    frameColor: "#607d86",
    labelColor: "#263238",
    labelHaloColor: "#F4F2F2",
    pinColor: defaultPinColor,
    pinTextColor: "#263238",
    pinOutlineColor: "#fff",
    landColor: "#F4F2F2",
    nonScalingStroke: true,
    // Fine solid lines, lighter than the country borders.
    // Dotted, so they never read as country borders.
    // At least 3:1 against the land (WCAG 1.4.11).
    regionBorder: {
      width: 1,
      opacity: 0.9,
      dasharray: "0.1 2.5",
      linecap: "round",
    },
    regionLabelColor: "#546e7a",
    // At least 4.5:1 on the water (WCAG 1.4.3).
    waterLabelColor: "#245170",
    labelFont: mapLabelFont,
    oceanShape: "box",
  },
  atlasLight: {
    backgroundColor: "#DCEFF9",
    // At least 3:1 against the land and the water (WCAG 1.4.11): the
    // coastline is this border, since land and water are both pale.
    borderColor: "#6F8691",
    frameColor: "#CFD8DC",
    labelColor: "#3C4043",
    labelHaloColor: "#FFFFFF",
    pinColor: defaultPinColor,
    pinTextColor: "#263238",
    pinOutlineColor: "#fff",
    landColor: "#FFFFFF",
    nonScalingStroke: true,
    // Dotted and darker than the country borders' grey, so they show on
    // filled countries too and never read as country borders.
    regionBorder: {
      width: 1,
      color: "#455A64",
      opacity: 0.75,
      dasharray: "0.1 2.5",
      linecap: "round",
    },
    regionLabelColor: "#5F6368",
    waterLabelColor: "#36648A",
    labelFont: mapLabelFont,
    oceanShape: "globe",
  },
};

export const sizeMap: Record<SizeOption, number> = {
  sm: 240,
  md: 336,
  lg: 480,
  xl: 640,
  xxl: 1200,
};

/** Defaults for the `zoom` prop's options. */
export const defaultZoomOptions = {
  initialScale: 1,
  minScale: 1,
  maxScale: 8,
  zoomFactor: 2,
  showControls: true,
  showCountryLabels: true,
  showRegionLabels: false,
  countryLabelFormat: "long" as "auto" | "long" | "short",
  regionLabelFormat: "auto" as "auto" | "long" | "short",
  countryLabelMinFontSize: 12,
  countryLabelMaxFontSize: 20,
  countryLabelZoomGrowthRate: 0.35,
  showPins: true,
  detailedGeometry: true,
  detailedGeometryMinScale: 2,
  regionDetailMinScale: 4,
  showWater: false,
  pinMinSize: 1,
  pinCaptionMinScale: 1,
  keepOverlappingPins: false,
};

export const defaultCountryStyle =
  (stroke: string, strokeOpacity: number, noDataColor?: string) =>
  <T extends string | number>(context: CountryContext<T>): CSSProperties => {
    const { countryValue, minValue, maxValue, color } = context;

    const calculatedValue =
      typeof countryValue === "string"
        ? minValue
        : // TODO bug in TS-ESLint; report this
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
          (countryValue as number | undefined);
    let opacityLevel =
      calculatedValue !== undefined
        ? 0.2 + 0.6 * ((calculatedValue - minValue) / (maxValue - minValue))
        : 0;

    // If there's only one value, the calculation would be dividing by zero.
    // We adjust it to the maximum value.
    if (Number.isNaN(opacityLevel)) opacityLevel = 0.8;

    // Themes with a land colour paint countries without data with it.
    const noData = calculatedValue === undefined && noDataColor != null;
    const style = {
      fill: noData ? noDataColor : color,
      fillOpacity: noData ? 1 : opacityLevel,
      stroke,
      strokeWidth: 1,
      strokeOpacity,
      cursor: "pointer",
    };
    return style;
  };

export const defaultTooltip = <T extends string | number>(
  context: CountryContext<T>,
): string => {
  const { countryName, countryValue, prefix, suffix } = context;
  return [countryName, prefix, countryValue!.toLocaleString(), suffix]
    .filter((part) => part !== "")
    .join(" ");
};

export const defaultDisputedTerritoryTooltip = ({
  territoryName,
  dispute,
}: DisputedTerritoryContext): string =>
  [
    `${territoryName}: ${dispute.status.replace(/-/g, " ")}`,
    dispute.recognizedSovereign &&
      `Recognized sovereign: ${dispute.recognizedSovereign}`,
    dispute.controllingPower && `Controlled by: ${dispute.controllingPower}`,
    `Parties: ${dispute.disputeParties.join(", ")}`,
  ]
    .filter(Boolean)
    .join(". ");
