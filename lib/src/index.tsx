import * as React from "react";
import { useState, useRef } from "react";
import type GeoJSON from "geojson";
import { geoContains, geoPath } from "d3-geo";
import { feature as topoFeature } from "topojson-client";
import topoData from "./countries.topo.js";
import type {
  Props,
  CountryContext,
  DataItem,
  DisputedTerritoryContext,
  ISOCode,
  ProjectionOption,
  DetailProviderResult,
  DetailView,
  MapPin,
  RegionCollection,
} from "./types.js";
import { mapRenderingLayerOrder } from "./types.js";
import {
  defaultColor,
  defaultSize,
  defaultCountryStyle,
  defaultTooltip,
  defaultDisputedTerritoryColor,
  defaultDisputedTerritoryTooltip,
  defaultMapTheme,
  mapThemeOptions,
  mapThemes,
} from "./constants.js";
import {
  useWindowWidth,
  useContainerWidth,
  responsify,
  useIsomorphicLayoutEffect,
} from "./utils.js";
import { drawTooltip } from "./draw.js";
import Frame from "./components/Frame.js";
import Region from "./components/Region.js";
import TextLabel from "./components/TextLabel.js";
import PinMarker from "./components/PinMarker.js";
import { setTooltipShown } from "./components/tooltipTrigger.js";
import ZoomControls from "./components/ZoomControls.js";
import ZoomStatus from "./components/ZoomStatus.js";
import { useZoom } from "./zoom/useZoom.js";
import { applyPreset } from "./preset.js";
import { projectMapPins, resolvePinSize } from "./pins/mapPins.js";
import {
  createCountryLabelCandidateFromAnchor,
  createRegionLabelCandidate,
  createWaterLabelCandidate,
  measureCountryLabelAnchor,
  placeCountryLabels,
  placeRegionLabels,
  placeWaterLabels,
  WATER_LABEL_LETTER_SPACING,
  REGION_LABEL_LETTER_SPACING,
  resolveCountryLabelMapFontSize,
  resolveRegionLabelMapFontSize,
  resolveWaterLabelMapFontSize,
} from "./labels/placement.js";
import type { CountryLabelAnchor } from "./labels/placement.js";
import { getLargestGeometryPart, measureFeature } from "./zoom/geometry.js";
import type { GeometryMeasurement } from "./zoom/geometry.js";
import { disputedTerritories, getDisputeByCountryCode } from "./disputes.js";
import { disputedTerritoryFeatures } from "./disputedTerritoryAreas.js";
import {
  getDetailedCountryPaths,
  compactPath,
  getCountryPathInView,
  getFineCountryPath,
  loadFineCountry,
  useDetailedCountryFeatures,
  useFineCountries,
} from "./geometry/detailedCountries.js";
import { useRegionDetail } from "./detail/useRegionDetail.js";
import { useWater } from "./geometry/water.js";
import { boundsOfPoints } from "./geometry/viewBounds.js";
import { antarcticaGeometry } from "./antarctica.js";
import { createLandMask, landAt } from "./geometry/landMask.js";
import type { LandMask } from "./geometry/landMask.js";
import type { WaterData } from "./geometry/water.js";
import { isReadyDetailResult } from "./detail/providerState.js";
import {
  createProjection,
  defaultProjection,
  projectionLayouts,
  projectionOptions,
} from "./projections.js";

export type {
  ISOCode,
  SizeOption,
  ProjectionOption,
  MapTheme,
  MapPreset,
  StyleMode,
  DataItem,
  Data,
  CountryContext,
  Props,
  DisputeTier,
  DisputeStatus,
  DisputeReviewStatus,
  DisputeBorderStyle,
  DisputeLabelStrategy,
  DisputeDisplayGuidance,
  DisputeClassification,
  DisputedTerritoryContext,
  MapRenderingLayerId,
  ZoomOptions,
  ZoomState,
  MapPin,
  MapPinShape,
  CountryLabelCandidate,
  DetailLevel,
  DetailStatus,
  DetailProvider,
  DetailProviderResult,
  DetailView,
  RegionCoverageStatus,
  RegionFeature,
  RegionCollection,
} from "./types.js";
export { mapRenderingLayers, mapRenderingLayerOrder } from "./types.js";
export {
  disputedTerritories,
  disputeIds,
  disputesByCountryCode,
  getDisputeByCountryCode,
  getDisputeById,
} from "./disputes.js";
export type { DisputeId } from "./disputes.js";
export { disputedTerritoryAreas } from "./disputedTerritoryAreas.js";
export type { DisputedTerritoryArea } from "./disputedTerritoryAreas.js";
export { projectionOptions } from "./projections.js";
export { styleModeOptions } from "./styleMode.js";
export { mapThemeOptions } from "./constants.js";
export { countryShortNames } from "./countryShortNames.js";
export {
  createIdleDetailResult,
  createUnavailableDetailResult,
  createFailedDetailResult,
  createReadyDetailResult,
  isReadyDetailResult,
} from "./detail/providerState.js";
export { preloadDetailedCountryGeometry } from "./geometry/detailedCountries.js";

// Decode the TopoJSON topology once at module load time.
// `feature()` returns a GeoJSON FeatureCollection; each feature's
// properties carries { N: countryName, I: isoCode } as set during encoding.
/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
const geoCollection = topoFeature(
  topoData,
  topoData.objects.countries,
) as unknown as GeoJSON.FeatureCollection;
/* eslint-enable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
type CountryGeoFeature = GeoJSON.Feature & {
  properties: { N: string; I: string };
};
const geoFeatures = geoCollection.features as CountryGeoFeature[];

/** Runs `task` when the browser is idle; returns a cancel function. */
function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(task, { timeout: 2000 });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, 200);
  return () => window.clearTimeout(handle);
}

// Zoom level from which countries in view load at full detail.
const FINE_MIN_SCALE = 16;

// One projection and path generator per projection option, built on first
// use. The projections never change between renders.
const projections = new Map<
  ProjectionOption,
  {
    projection: ReturnType<typeof createProjection>;
    pathGenerator: ReturnType<typeof geoPath>;
  }
>();
function getProjection(option: ProjectionOption) {
  let entry = projections.get(option);
  if (!entry) {
    const projection = createProjection(option);
    entry = { projection, pathGenerator: geoPath().projection(projection) };
    projections.set(option, entry);
  }
  return entry;
}

// Where each country's label would go, measured once per projection and only
// when labels are first shown.
const labelAnchors = new Map<ProjectionOption, CountryLabelAnchor[]>();
function getLabelAnchors(option: ProjectionOption) {
  let anchors = labelAnchors.get(option);
  if (!anchors) {
    const { pathGenerator } = getProjection(option);
    anchors = geoFeatures.map((geoFeature) =>
      measureCountryLabelAnchor(pathGenerator, geoFeature),
    );
    labelAnchors.set(option, anchors);
  }
  return anchors;
}

// Projected bounds of each country, per projection, to find the countries in
// view for region detail.
const countryBounds = new Map<
  ProjectionOption,
  Array<[[number, number], [number, number]]>
>();
function getCountryBounds(option: ProjectionOption) {
  let bounds = countryBounds.get(option);
  if (!bounds) {
    const { pathGenerator } = getProjection(option);
    bounds = geoFeatures.map((geoFeature) => pathGenerator.bounds(geoFeature));
    countryBounds.set(option, bounds);
  }
  return bounds;
}

interface ProjectedRegion {
  id: string;
  countryCode: string;
  name: string;
  d: string;
  bounds: [[number, number], [number, number]];
}

// Projected region paths, per collection and projection.
const regionPathCache = new WeakMap<
  RegionCollection,
  Map<ProjectionOption, ProjectedRegion[]>
>();
function getRegionPaths(
  collection: RegionCollection,
  option: ProjectionOption,
): ProjectedRegion[] {
  let byProjection = regionPathCache.get(collection);
  if (!byProjection) {
    byProjection = new Map();
    regionPathCache.set(collection, byProjection);
  }
  let paths = byProjection.get(option);
  if (!paths) {
    const { pathGenerator } = getProjection(option);
    paths = collection.regions.flatMap((region) => {
      const d = compactPath(pathGenerator(region.geometry));
      return d
        ? [
            {
              id: region.id,
              countryCode: region.countryCode.toUpperCase(),
              name: region.name,
              d,
              bounds: pathGenerator.bounds(region.geometry),
            },
          ]
        : [];
    });
    byProjection.set(option, paths);
  }
  return paths;
}

// Where each region's label would go (its largest part), per collection and
// projection, measured only when region labels are shown.
const regionAnchorCache = new WeakMap<
  RegionCollection,
  Map<ProjectionOption, GeometryMeasurement[]>
>();
function getRegionAnchors(
  collection: RegionCollection,
  option: ProjectionOption,
): GeometryMeasurement[] {
  let byProjection = regionAnchorCache.get(collection);
  if (!byProjection) {
    byProjection = new Map();
    regionAnchorCache.set(collection, byProjection);
  }
  let anchors = byProjection.get(option);
  if (!anchors) {
    const { pathGenerator } = getProjection(option);
    anchors = collection.regions.map((region) =>
      measureFeature(
        pathGenerator,
        getLargestGeometryPart(pathGenerator, {
          type: "Feature",
          properties: {},
          geometry: region.geometry,
        }),
      ),
    );
    byProjection.set(option, anchors);
  }
  return anchors;
}

interface ViewRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function isInRect([x, y]: readonly [number, number], rect: ViewRect): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

// The previous label area while it still holds the view (the rect without
// its 15% margin on each side) at the same zoom; else the new one.
function stickyRect(
  previous: ViewRect | undefined,
  next: ViewRect | undefined,
): ViewRect | undefined {
  if (!previous || !next) return next;
  const width = next.right - next.left;
  const height = next.bottom - next.top;
  if (
    Math.abs(width - (previous.right - previous.left)) > width * 1e-6 ||
    Math.abs(height - (previous.bottom - previous.top)) > height * 1e-6
  )
    return next;
  const marginX = (width / 1.3) * 0.15;
  const marginY = (height / 1.3) * 0.15;
  const inside =
    next.left + marginX >= previous.left &&
    next.right - marginX <= previous.right &&
    next.top + marginY >= previous.top &&
    next.bottom - marginY <= previous.bottom;
  return inside ? previous : next;
}

// Hidden from view, not from assistive technology.
const visuallyHidden: React.CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
};

// Antarctica's path per projection and tier (the detailed one, when loaded,
// is the last detailed feature).
const antarcticaPaths = new Map<string, string>();
function getAntarcticaPath(
  option: ProjectionOption,
  detailed: readonly GeoJSON.Feature[] | undefined,
): string {
  const detailedAntarctica = detailed?.find(
    (feature) => (feature.properties as { I?: string } | null)?.I === "AQ",
  );
  const key = `${option}:${detailedAntarctica ? "detailed" : "default"}`;
  let path = antarcticaPaths.get(key);
  if (path == null) {
    const { pathGenerator } = getProjection(option);
    path = pathGenerator(detailedAntarctica ?? antarcticaGeometry) ?? "";
    antarcticaPaths.set(key, path);
  }
  return path;
}

// The land mask for placing water labels, per projection and with or
// without Antarctica; built once, on first use.
const landMasks = new Map<string, LandMask | undefined>();
function getLandMask(option: ProjectionOption, antarctica: boolean) {
  const key = `${option}:${String(antarctica)}`;
  if (!landMasks.has(key)) {
    const { pathGenerator } = getProjection(option);
    const paths = geoFeatures.map((feature) => pathGenerator(feature) ?? "");
    if (antarctica) paths.push(pathGenerator(antarcticaGeometry) ?? "");
    const bounds = pathGenerator.bounds({ type: "Sphere" });
    landMasks.set(key, createLandMask(paths, bounds));
  }
  return landMasks.get(key);
}

// Antarctica's projected bounds, per projection, to tell when it is in view.
const antarcticaBounds = new Map<
  ProjectionOption,
  [[number, number], [number, number]]
>();
function getAntarcticaBounds(option: ProjectionOption) {
  let bounds = antarcticaBounds.get(option);
  if (!bounds) {
    bounds = getProjection(option).pathGenerator.bounds(antarcticaGeometry);
    antarcticaBounds.set(option, bounds);
  }
  return bounds;
}

// Projected lake paths and label anchors, per data set and projection.
interface ProjectedLake {
  name: string;
  d: string;
  measurement: GeometryMeasurement;
}
const lakeCache = new WeakMap<
  WaterData,
  Map<ProjectionOption, ProjectedLake[]>
>();
function getLakes(water: WaterData, option: ProjectionOption): ProjectedLake[] {
  let byProjection = lakeCache.get(water);
  if (!byProjection) {
    byProjection = new Map();
    lakeCache.set(water, byProjection);
  }
  let lakes = byProjection.get(option);
  if (!lakes) {
    const { pathGenerator } = getProjection(option);
    lakes = water.lakes.flatMap((lake) => {
      const d = compactPath(pathGenerator(lake));
      return d
        ? [
            {
              name: lake.properties.n,
              d,
              measurement: measureFeature(
                pathGenerator,
                getLargestGeometryPart(pathGenerator, lake),
              ),
            },
          ]
        : [];
    });
    byProjection.set(option, lakes);
  }
  return lakes;
}

function toValue({ value }: DataItem<string | number>): number {
  return typeof value === "string" ? 0 : value;
}

// Returns React.ReactElement rather than JSX.Element: the global JSX
// namespace is gone from the React 19 types.
export default function WorldMap<T extends number | string>(
  presetProps: Props<T>,
): React.ReactElement {
  // A preset fills in the props it sets that are not passed.
  const props = applyPreset(presetProps);
  const {
    data,
    title,
    valuePrefix = "",
    valueSuffix = "",
    color = defaultColor,
    strokeOpacity = 0.2,
    theme: themeProp = defaultMapTheme,
    tooltipBgColor = "black",
    tooltipTextColor = "white",
    rtl = false,
    size = defaultSize,
    projection: projectionProp = defaultProjection,
    frame = false,
    richInteraction = false,
    showDisputedTerritories = false,
    disputedTerritoryColor = defaultDisputedTerritoryColor,
    disputedTerritoryTooltipFunction = defaultDisputedTerritoryTooltip,
    onDisputedTerritoryClick,
    styleFunction: styleFunctionProp,
    tooltipTextFunction = defaultTooltip,
    onClickFunction,
    hrefFunction,
    textLabelFunction = () => [],
    containerClassName,
    regionClassName,
    zoom,
    onZoomChange,
    pins,
    detailLevel = "countries",
    detailProvider,
    onDetailStatusChange,
    styleMode,
  } = props;
  // Presentation attributes and class names instead of style attributes,
  // for server rendering under a strict Content Security Policy (#155).
  const attributeStyles = styleMode === "attributes";
  // Plain JavaScript callers can pass any string; fall back to the default
  // theme. Colour props that are set override the theme's values.
  const themeValues =
    mapThemes[
      mapThemeOptions.includes(themeProp) ? themeProp : defaultMapTheme
    ];
  const {
    backgroundColor = themeValues.backgroundColor,
    borderColor = themeValues.borderColor,
    frameColor = themeValues.frameColor,
    labelColor = themeValues.labelColor,
    labelHaloColor = themeValues.labelHaloColor,
    pinColor = themeValues.pinColor,
    pinTextColor = themeValues.pinTextColor,
    pinOutlineColor = themeValues.pinOutlineColor,
    regionLabelColor = themeValues.regionLabelColor,
    showAntarctica = true,
    dataList = false,
    waterLabelColor = themeValues.waterLabelColor,
  } = props;
  const { landColor, regionBorder, labelFont } = themeValues;
  const [figureEl, setFigureEl] = useState<HTMLElement | null>(null);
  const containerRef = useRef<SVGSVGElement>(null);
  const containerWidth = useContainerWidth(figureEl);
  const windowWidth = useWindowWidth();
  const effectiveWidth = containerWidth ?? windowWidth;

  const defaultStyle = React.useMemo(
    () => defaultCountryStyle(borderColor, strokeOpacity, landColor),
    [borderColor, strokeOpacity, landColor],
  );
  const styleFunction = styleFunctionProp ?? defaultStyle;

  // Inits
  const width =
    typeof size === "number" ? size : responsify(size, effectiveWidth);
  // Plain JavaScript callers can pass any string; fall back to the default
  // projection instead of failing on an unknown one.
  const projection = projectionOptions.includes(projectionProp)
    ? projectionProp
    : defaultProjection;
  const layout = projectionLayouts[projection];
  // Water only inside the globe, for projections that draw its outline.
  const oceanInGlobe = themeValues.oceanShape === "globe" && layout.outline;
  const height = width * layout.heightRatio;
  const {
    options: zoomOptions,
    state: zoomState,
    mapTransform: {
      transform: mapTransform,
      mapScale,
      contentTranslate: [contentX, contentY],
    },
    svgProps,
    controls,
    status: zoomStatus,
    layerStyle,
  } = useZoom({
    zoom,
    onZoomChange,
    richInteraction,
    width,
    height,
    projection,
    svgRef: containerRef,
  });
  const zoomEnabled = zoomOptions.enabled;
  // The layers' transition: a style, or a data attribute that styles.css
  // turns into the same transition.
  const layerStyleProps = attributeStyles
    ? {
        "data-map-transition": layerStyle.transition === "none" ? "off" : "on",
      }
    : { style: layerStyle };
  // Style attributes of HTML elements are blocked by a strict CSP when they
  // come from server-rendered HTML, but not when set through the DOM, so the
  // figure's background colour (not known to styles.css) is set here.
  useIsomorphicLayoutEffect(() => {
    if (!attributeStyles || !figureEl) return;
    figureEl.style.backgroundColor = oceanInGlobe ? "" : backgroundColor;
  }, [attributeStyles, figureEl, oceanInGlobe, backgroundColor]);
  // Keep borders one pixel wide at any zoom. Only with zoom or a theme that
  // asks for it, so the default render is unchanged.
  const vectorEffect =
    zoomEnabled || themeValues.nonScalingStroke
      ? "non-scaling-stroke"
      : undefined;

  // Sharper borders when zoomed in: the detailed geometry loads on first use.
  const detailedFeatures = useDetailedCountryFeatures(
    zoomEnabled &&
      zoomOptions.detailedGeometry &&
      zoomState.scale >= zoomOptions.detailedGeometryMinScale,
  );

  // Stable refs per region for tooltips (avoids ref identity churn)
  const triggerRefs = useRef<Array<{ current: SVGPathElement | null }>>([]);
  if (triggerRefs.current.length !== geoFeatures.length) {
    triggerRefs.current = geoFeatures.map(
      (_, i) => triggerRefs.current[i] ?? { current: null },
    );
  }

  const territoryRefs = useRef<Array<{ current: SVGPathElement | null }>>([]);
  if (territoryRefs.current.length !== disputedTerritoryFeatures.length) {
    territoryRefs.current = disputedTerritoryFeatures.map(
      (_, i) => territoryRefs.current[i] ?? { current: null },
    );
  }

  // Calc min/max values and build country map for direct access
  const countryValueMap = Object.fromEntries(
    data.map(({ country, value }) => [country.toUpperCase(), value]),
  );

  const numericValues = data.map(toValue);
  const minValue = numericValues.length > 0 ? Math.min(...numericValues) : 0;
  const maxValue = numericValues.length > 0 ? Math.max(...numericValues) : 0;

  // Build a path & a tooltip for each country
  const { projection: geoProjection, pathGenerator } =
    getProjection(projection);
  const detailedPaths = React.useMemo(
    () =>
      detailedFeatures &&
      getDetailedCountryPaths(
        projection,
        pathGenerator,
        geoFeatures,
        detailedFeatures,
      ),
    [detailedFeatures, pathGenerator, projection],
  );

  // What is in view, when zoomed in: the visible part of the map (with a
  // margin, so panning doesn't show gaps) and the countries it overlaps.
  // Countries out of view keep their light default borders; those in view
  // get the detailed ones, and from FINE_MIN_SCALE the full-detail ones.
  const zoomedIn = zoomEnabled && zoomState.scale > 1 && mapScale > 0;
  const [viewTranslateX, viewTranslateY] = zoomState.translate;
  const viewRect = React.useMemo(() => {
    if (!zoomedIn) return undefined;
    const marginX = (width / mapScale) * 0.15;
    const marginY = (height / mapScale) * 0.15;
    return {
      left: -viewTranslateX / mapScale - contentX - marginX,
      right: (width - viewTranslateX) / mapScale - contentX + marginX,
      top: -viewTranslateY / mapScale - contentY - marginY,
      bottom: (height - viewTranslateY) / mapScale - contentY + marginY,
    };
  }, [
    contentX,
    contentY,
    height,
    mapScale,
    viewTranslateX,
    viewTranslateY,
    width,
    zoomedIn,
  ]);
  const inViewCodes = React.useMemo((): ReadonlySet<string> | undefined => {
    if (!viewRect) return undefined;
    const bounds = getCountryBounds(projection);
    return new Set(
      geoFeatures
        .filter((_, i) => {
          const [[x0, y0], [x1, y1]] = bounds[i]!;
          return (
            x1 >= viewRect.left &&
            x0 <= viewRect.right &&
            y1 >= viewRect.top &&
            y0 <= viewRect.bottom
          );
        })
        .map((geoFeature) => geoFeature.properties.I),
    );
  }, [projection, viewRect]);
  const fineActive =
    detailedFeatures != null && zoomState.scale >= FINE_MIN_SCALE;
  const fineCountries = useFineCountries(
    fineActive,
    fineActive && inViewCodes
      ? [
          ...inViewCodes,
          ...(showAntarctica &&
          viewRect &&
          getAntarcticaBounds(projection)[0][1] <= viewRect.bottom
            ? ["AQ"]
            : []),
        ]
      : [],
  );
  // One zoom step before full detail, fetch it for the countries in the
  // middle of the view while the browser is idle, so the next step does not
  // wait for the network.
  const prefetchFine =
    detailedFeatures != null &&
    !fineActive &&
    zoomState.scale * (zoomOptions.zoomFactor || 2) >= FINE_MIN_SCALE;
  const centerCodes = React.useMemo(() => {
    if (!prefetchFine || !viewRect) return "";
    const midX = (viewRect.left + viewRect.right) / 2;
    const midY = (viewRect.top + viewRect.bottom) / 2;
    const halfW = (viewRect.right - viewRect.left) / 4;
    const halfH = (viewRect.bottom - viewRect.top) / 4;
    const bounds = getCountryBounds(projection);
    return geoFeatures
      .filter((_, i) => {
        const [[x0, y0], [x1, y1]] = bounds[i]!;
        return (
          x1 >= midX - halfW &&
          x0 <= midX + halfW &&
          y1 >= midY - halfH &&
          y0 <= midY + halfH
        );
      })
      .map((feature) => feature.properties.I)
      .join(",");
  }, [prefetchFine, projection, viewRect]);
  React.useEffect(() => {
    if (!centerCodes) return undefined;
    return whenIdle(() => {
      for (const code of centerCodes.split(",")) void loadFineCountry(code);
    });
  }, [centerCodes]);

  // Detailed or full-detail countries in view draw only their parts in
  // view (with the 15% margin of viewRect); parts outside it are not drawn.
  const detailedByCode = React.useMemo(
    () =>
      new Map(
        (detailedFeatures ?? []).map((feature) => [
          feature.properties.I,
          feature,
        ]),
      ),
    [detailedFeatures],
  );
  const countryPathOf = (geoFeature: CountryGeoFeature, i: number): string => {
    const code = geoFeature.properties.I;
    if (inViewCodes && !inViewCodes.has(code))
      return pathGenerator(geoFeature)!;
    const detailed =
      (fineActive ? fineCountries.get(code) : undefined) ??
      detailedByCode.get(code);
    if (!detailed) return detailedPaths?.[i] ?? pathGenerator(geoFeature)!;
    return (
      getCountryPathInView(projection, pathGenerator, detailed, viewRect) ??
      pathGenerator(geoFeature)!
    );
  };

  // Antarctica: detailed only when in view.
  const antarcticaInView =
    !viewRect || getAntarcticaBounds(projection)[0][1] <= viewRect.bottom;
  const fineAntarctica =
    fineActive && antarcticaInView ? fineCountries.get("AQ") : undefined;
  const antarcticaPath = showAntarctica
    ? fineAntarctica
      ? getFineCountryPath(projection, pathGenerator, fineAntarctica)
      : getAntarcticaPath(
          projection,
          antarcticaInView ? detailedFeatures : undefined,
        )
    : undefined;

  // Region detail: the regions of the countries in view, once zoomed in.
  const regionsActive =
    detailLevel === "regions" &&
    detailProvider != null &&
    zoomEnabled &&
    zoomState.scale >= zoomOptions.regionDetailMinScale &&
    mapScale > 0;
  const [translateX, translateY] = zoomState.translate;
  const visibleCountryCodes = React.useMemo((): ISOCode[] => {
    if (!regionsActive) return [];
    const left = -translateX / mapScale - contentX;
    const right = (width - translateX) / mapScale - contentX;
    const top = -translateY / mapScale - contentY;
    const bottom = (height - translateY) / mapScale - contentY;
    const bounds = getCountryBounds(projection);
    return geoFeatures
      .filter((_, i) => {
        const [[x0, y0], [x1, y1]] = bounds[i]!;
        return x1 >= left && x0 <= right && y1 >= top && y0 <= bottom;
      })
      .map((geoFeature) => geoFeature.properties.I as ISOCode);
  }, [
    contentX,
    contentY,
    height,
    mapScale,
    projection,
    regionsActive,
    translateX,
    translateY,
    width,
  ]);
  // The visible area in degrees, for providers that load by view, with the
  // same 15% margin as the view culling, so regions just past the edge are
  // ready before they are panned into view.
  const detailView = React.useMemo((): DetailView | undefined => {
    if (!regionsActive || detailProvider.viewKey == null) return undefined;
    const spanX = (width / mapScale) * 1.3;
    const spanY = (height / mapScale) * 1.3;
    const left = -translateX / mapScale - contentX - (width / mapScale) * 0.15;
    const top = -translateY / mapScale - contentY - (height / mapScale) * 0.15;
    const points: Array<[number, number]> = [];
    for (let i = 0; i <= 6; i += 1) {
      for (let j = 0; j <= 6; j += 1) {
        const x = left + (spanX * i) / 6;
        const y = top + (spanY * j) / 6;
        const point = geoProjection.invert!([x, y]);
        // Points off the globe (Equal Earth's corners) don't round-trip.
        const back = point && geoProjection(point);
        if (
          point &&
          back &&
          Math.abs(back[0] - x) < 1e-3 &&
          Math.abs(back[1] - y) < 1e-3
        )
          points.push(point);
      }
    }
    const bounds = boundsOfPoints(points);
    return bounds && { scale: zoomState.scale, bounds };
  }, [
    contentX,
    contentY,
    detailProvider,
    geoProjection,
    height,
    mapScale,
    regionsActive,
    translateX,
    translateY,
    width,
    zoomState.scale,
  ]);
  const regionResults = useRegionDetail({
    active: regionsActive,
    provider: detailProvider,
    countryCodes: visibleCountryCodes,
    view: detailView,
    onStatusChange: onDetailStatusChange,
  });
  // Only the regions in view are drawn.
  const regionPaths = visibleCountryCodes.flatMap((countryCode) => {
    const result: DetailProviderResult | undefined = regionResults[countryCode];
    return result && isReadyDetailResult(result)
      ? getRegionPaths(result.collection, projection).filter(
          ({ bounds: [[x0, y0], [x1, y1]] }) =>
            !viewRect ||
            (x1 >= viewRect.left &&
              x0 <= viewRect.right &&
              y1 >= viewRect.top &&
              y0 <= viewRect.bottom),
        )
      : [];
  });

  const countryPathData: string[] = [];
  const dataListItems: string[] = [];
  const regionElements = geoFeatures.map((geoFeature, i) => {
    const triggerRef = triggerRefs.current[i]!;
    const d = countryPathOf(geoFeature, i);
    const { N: countryName, I: isoCode } = geoFeature.properties;
    // With the theme's own country style, countries without data are
    // painted in the land colour already; the land beneath them is only
    // needed under countries with data.
    if (styleFunctionProp != null || countryValueMap[isoCode] !== undefined)
      countryPathData.push(d);
    const context: CountryContext<T> = {
      countryCode: isoCode as ISOCode,
      countryValue: countryValueMap[isoCode],
      countryName,
      color,
      minValue,
      maxValue,
      prefix: valuePrefix,
      suffix: valueSuffix,
      dispute: getDisputeByCountryCode(isoCode as ISOCode),
    };

    // Resolve href and interactivity once so they can be used for both the
    // Region props and to decide whether keyboard / ARIA support is needed.
    const resolvedHref = hrefFunction?.(context);
    const isInteractive = Boolean(onClickFunction ?? resolvedHref);
    // Tooltip text doubles as the SVG <title> to give a text alternative for
    // colour-coded data values (WCAG 1.1.1, 1.4.1).
    const tooltipContent =
      typeof context.countryValue === "undefined"
        ? undefined
        : tooltipTextFunction(context);
    const svgTitle = tooltipContent ?? countryName;
    if (dataList !== false && tooltipContent != null)
      dataListItems.push(tooltipContent);
    const handleRegionClick =
      onClickFunction == null
        ? undefined
        : (event: React.MouseEvent<SVGPathElement>) =>
            onClickFunction({ ...context, event });

    const path = (
      <Region
        ref={triggerRef}
        d={d}
        style={styleFunction(context)}
        // eslint-disable-next-line react/jsx-no-bind -- Region expects a callback prop.
        onClick={handleRegionClick}
        strokeOpacity={strokeOpacity}
        href={resolvedHref}
        key={countryName}
        countryName={countryName}
        data-country-code={isoCode}
        data-country-name={countryName}
        vectorEffect={vectorEffect}
        svgTitle={svgTitle}
        isInteractive={isInteractive}
        styleMode={attributeStyles ? "attributes" : "inline"}
        // Zoomed in, countries out of view leave the Tab order (WCAG 2.4.11).
        focusable={!inViewCodes || inViewCodes.has(isoCode)}
        {...(regionClassName != null ? { regionClassName } : {})}
      />
    );
    const tooltip = (
      <React.Fragment key={`tooltip-${isoCode}`}>
        {drawTooltip(
          tooltipContent,
          tooltipBgColor,
          tooltipTextColor,
          rtl,
          triggerRef,
          containerRef,
        )}
      </React.Fragment>
    );

    return { path, highlightedTooltip: tooltip };
  });

  // Opt-in overlay: one shape per disputed territory, drawn above the
  // countries so that only the territory itself is highlighted.
  const territoryElements = showDisputedTerritories
    ? disputedTerritoryFeatures.map((territoryFeature, i) => {
        const triggerRef = territoryRefs.current[i]!;
        const { id, d, n, a } = territoryFeature.properties;
        const context: DisputedTerritoryContext = {
          territoryId: id,
          territoryName: n,
          administration: a,
          dispute: disputedTerritories[d],
        };
        const tooltipContent = disputedTerritoryTooltipFunction(context);
        const handleTerritoryClick =
          onDisputedTerritoryClick == null
            ? undefined
            : (event: React.MouseEvent<SVGPathElement>) =>
                onDisputedTerritoryClick({ ...context, event });
        const dashed = context.dispute.display.borderStyle === "dashed";

        return {
          path: (
            <Region
              ref={triggerRef}
              d={pathGenerator(territoryFeature)!}
              style={{
                fill: disputedTerritoryColor,
                fillOpacity: 0.5,
                stroke: disputedTerritoryColor,
                strokeWidth: 0.75,
                strokeDasharray: dashed ? "2 1" : undefined,
                cursor: "pointer",
              }}
              // eslint-disable-next-line react/jsx-no-bind -- Region expects a callback prop.
              onClick={handleTerritoryClick}
              strokeOpacity={1}
              key={id}
              countryName={n}
              svgTitle={tooltipContent}
              isInteractive={handleTerritoryClick != null}
              styleMode={attributeStyles ? "attributes" : "inline"}
              data-disputed-territory={id}
              vectorEffect={vectorEffect}
            />
          ),
          tooltip: (
            <React.Fragment key={`tooltip-territory-${id}`}>
              {drawTooltip(
                tooltipContent,
                tooltipBgColor,
                tooltipTextColor,
                rtl,
                triggerRef,
                containerRef,
              )}
            </React.Fragment>
          ),
        };
      })
    : [];

  // Country labels: shown with zoom, sized in screen pixels and kept only
  // where they fit inside their country without overlapping a larger one.
  const labelFontSize = resolveCountryLabelMapFontSize(
    zoomState.scale,
    mapScale,
    zoomOptions,
  );
  const showCountryLabels = zoomEnabled && zoomOptions.showCountryLabels;
  const countryLabels = React.useMemo(
    () =>
      showCountryLabels
        ? placeCountryLabels(
            getLabelAnchors(projection).map((anchor) =>
              createCountryLabelCandidateFromAnchor(
                anchor,
                labelFontSize,
                zoomOptions.countryLabelFormat,
              ),
            ),
          )
        : [],
    [
      labelFontSize,
      projection,
      showCountryLabels,
      zoomOptions.countryLabelFormat,
    ],
  );

  // Water: the largest lakes drawn as water, and ocean, sea and lake labels
  // that overlap no country label.
  const showWater = zoomEnabled && zoomOptions.showWater;
  const water = useWater(showWater);
  const lakesInView = React.useMemo(() => {
    const lakes = water ? getLakes(water, projection) : [];
    return viewRect
      ? lakes.filter(
          ({
            measurement: {
              bounds: [[x0, y0], [x1, y1]],
            },
          }) =>
            x1 >= viewRect.left &&
            x0 <= viewRect.right &&
            y1 >= viewRect.top &&
            y0 <= viewRect.bottom,
        )
      : lakes;
  }, [projection, viewRect, water]);
  // Whether a label box lies over water only: points across it, on each
  // line, must be on no country (nor Antarctica when drawn).
  const countryBoundsList = water ? getCountryBounds(projection) : [];
  const landMask = water
    ? getLandMask(projection, antarcticaPath != null)
    : undefined;
  const isOnLand = (x: number, y: number): boolean => {
    if (landMask) {
      const kind = landAt(landMask, x, y);
      if (kind !== "coast") return kind === "land";
    }
    const lonLat = geoProjection.invert!([x, y]);
    if (lonLat == null) return false;
    if (antarcticaPath != null && geoContains(antarcticaGeometry, lonLat))
      return true;
    return geoFeatures.some((country, i) => {
      const [[x0, y0], [x1, y1]] = countryBoundsList[i]!;
      return (
        x >= x0 && x <= x1 && y >= y0 && y <= y1 && geoContains(country, lonLat)
      );
    });
  };
  const isInWater = (
    box: { x: number; y: number; width: number; height: number },
    lineCount: number,
  ): boolean => {
    const left = box.x - box.width / 2;
    const top = box.y - box.height / 2;
    const xs = [0, 0.25, 0.5, 0.75, 1].map((f) => left + box.width * f);
    const ys = Array.from(
      { length: lineCount * 2 + 1 },
      (_, i) => top + (box.height * i) / (lineCount * 2),
    );
    return xs.every((x) => ys.every((y) => !isOnLand(x, y)));
  };
  // The area labels are placed for: the view with its margin, kept while
  // the view (without the margin) stays inside it. Labels are still placed
  // again on each pan step, because the lakes in view and the countries in
  // view change with it; keeping them during a pan is left for a later
  // release.
  const labelRectRef = useRef(viewRect);
  const labelViewRect = stickyRect(labelRectRef.current, viewRect);
  labelRectRef.current = labelViewRect;
  // Memoized, so hover and tooltip re-renders reuse the placement; checking
  // labels against the land is the costly part.
  const waterLabels = React.useMemo(
    () =>
      water && mapScale > 0
        ? placeWaterLabels(
            [
              ...water.labels
                .filter((label) => label.minScale <= zoomState.scale)
                .map((label, i) => {
                  const point = geoProjection(label.coordinates);
                  // Only the names around the view are placed.
                  const inView =
                    point && (!labelViewRect || isInRect(point, labelViewRect));
                  return inView
                    ? createWaterLabelCandidate(
                        { key: `w${i}`, kind: label.kind, name: label.name },
                        point,
                        resolveWaterLabelMapFontSize(
                          label.kind,
                          zoomState.scale,
                          mapScale,
                          zoomOptions,
                        ),
                        undefined,
                        isInWater,
                      )
                    : undefined;
                }),
              ...lakesInView.map((lake, i) =>
                createWaterLabelCandidate(
                  { key: `l${i}`, kind: "lake", name: lake.name },
                  lake.measurement.centroid,
                  resolveWaterLabelMapFontSize(
                    "lake",
                    zoomState.scale,
                    mapScale,
                    zoomOptions,
                  ),
                  lake.measurement,
                ),
              ),
            ],
            countryLabels,
          )
        : [],
    // GeoProjection and isInWater follow from projection, mapScale,
    // antarcticaPath and the land mask; the font sizes from the zoom and
    // the three country-label options.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      antarcticaPath,
      countryLabels,
      lakesInView,
      mapScale,
      projection,
      labelViewRect,
      water,
      zoomState.scale,
      zoomOptions.countryLabelMinFontSize,
      zoomOptions.countryLabelMaxFontSize,
      zoomOptions.countryLabelZoomGrowthRate,
    ],
  );

  // Region labels: smaller, in small capitals, kept only where they fit
  // inside their region without overlapping a country label.
  const showRegionLabels =
    zoomOptions.showRegionLabels && regionPaths.length > 0;
  const regionLabelFontSize = resolveRegionLabelMapFontSize(
    zoomState.scale,
    mapScale,
    zoomOptions,
  );
  // Memoized like the water labels, and only for regions whose anchor is in
  // the label area.
  const regionLabelFormat = zoomOptions.regionLabelFormat;
  const regionLabels = React.useMemo(() => {
    if (!showRegionLabels) return [];
    const readyCollections = visibleCountryCodes.flatMap((countryCode) => {
      const result: DetailProviderResult | undefined =
        regionResults[countryCode];
      return result && isReadyDetailResult(result) ? [result.collection] : [];
    });
    return placeRegionLabels(
      readyCollections.flatMap((collection) => {
        const anchors = getRegionAnchors(collection, projection);
        return collection.regions.flatMap((region, i) => {
          const anchor = anchors[i]!;
          if (labelViewRect && !isInRect(anchor.centroid, labelViewRect))
            return [];
          return [
            createRegionLabelCandidate(
              {
                id: region.id,
                countryCode: region.countryCode.toUpperCase(),
                name: region.name,
                ...(region.shortName != null
                  ? { shortName: region.shortName }
                  : {}),
              },
              anchor,
              regionLabelFontSize,
              regionLabelFormat,
            ),
          ];
        });
      }),
      [...countryLabels, ...waterLabels],
    );
  }, [
    countryLabels,
    labelViewRect,
    projection,
    regionLabelFontSize,
    regionLabelFormat,
    regionResults,
    showRegionLabels,
    visibleCountryCodes,
    waterLabels,
  ]);

  // Pins render with or without zoom; overlapping ones are dropped. They are
  // sized in screen pixels, so wait until the map has a width.
  const showPins =
    zoomOptions.showPins && pins != null && pins.length > 0 && mapScale > 0;
  // With zoom, pins can start small and without captions (pinMinSize,
  // pinCaptionMinScale) and grow as you zoom in.
  const pinSize = zoomEnabled
    ? resolvePinSize(
        zoomState.scale,
        zoomOptions.maxScale,
        zoomOptions.pinMinSize,
      )
    : 1;
  const pinCaptions =
    !zoomEnabled || zoomState.scale >= zoomOptions.pinCaptionMinScale;
  // Tooltip refs for pins with a `tooltip`, kept per pin key.
  const pinTooltipRefs = useRef(
    new Map<string, { current: SVGCircleElement | null }>(),
  );
  const pinTooltipRef = (key: string) => {
    let ref = pinTooltipRefs.current.get(key);
    if (!ref) {
      ref = { current: null };
      pinTooltipRefs.current.set(key, ref);
    }
    return ref;
  };
  // A pin's key does not depend on which other pins are shown, so its
  // marker (and tooltip) survive pins appearing and disappearing.
  const pinKey = (pin: MapPin, index: number) =>
    pin.id ??
    `${pin.caption}-${pin.coordinates.join(",")}-${pins?.indexOf(pin) ?? index}`;
  const mapPins = React.useMemo(
    () =>
      showPins
        ? projectMapPins(pins, geoProjection, mapScale, {
            size: pinSize,
            captions: pinCaptions,
            keepOverlapping: zoomEnabled && zoomOptions.keepOverlappingPins,
          })
        : [],
    [
      geoProjection,
      mapScale,
      pinCaptions,
      pinSize,
      pins,
      showPins,
      zoomEnabled,
      zoomOptions.keepOverlappingPins,
    ],
  );

  // Build paths
  const countryPaths = regionElements.map((entry) => entry.path);

  // Escape closes a tooltip opened by the pointer (WCAG 1.4.13); focused
  // countries and pins close their own.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      for (const element of containerRef.current?.querySelectorAll(":hover") ??
        [])
        setTooltipShown(element, false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Build tooltips
  const regionTooltips = regionElements.map(
    (entry) => entry.highlightedTooltip,
  );

  const svg = (
    <svg
      ref={containerRef}
      // A direct aria-label avoids SSR hydration mismatches from generated
      // ids while still giving the SVG an accessible name (WCAG 1.1.1).
      // An image when nothing in it is interactive (as in 2.x); a group
      // when it holds controls, so they are not hidden inside an image
      // (WCAG 4.1.2).
      role={
        zoomEnabled ||
        onClickFunction ||
        hrefFunction ||
        mapPins.some(({ pin }) => pin.tooltip != null)
          ? "group"
          : "img"
      }
      aria-label={title ?? "World map"}
      // Focus, keyboard and pointer handlers for richInteraction or zoom.
      // Spread before the size so the markup matches earlier releases.
      {...svgProps}
      height={`${height}px`}
      width={`${width}px`}>
      <g
        data-map-layer="ocean"
        data-map-layer-order={mapRenderingLayerOrder.ocean}>
        {/* Same colour as the figure behind it, so it adds no visible
            change; it gives the water its own element to style. */}
        <rect
          data-map-ocean="true"
          x={0}
          y={0}
          width="100%"
          height="100%"
          fill={oceanInGlobe ? "none" : backgroundColor}
          aria-hidden="true"
        />
      </g>
      {frame && <Frame color={frameColor} />}
      {/* Every layer that moves with the countries shares mapTransform. */}
      <g
        data-map-layer="countries"
        data-map-layer-order={mapRenderingLayerOrder.countries}
        // Which borders are drawn; only with zoom, the one case that loads
        // the detailed ones.
        data-map-geometry={
          zoomEnabled ? (detailedPaths ? "detailed" : "default") : undefined
        }
        transform={mapTransform}
        {...layerStyleProps}>
        {layout.outline && (
          <path
            className="worldmap__outline"
            d={pathGenerator({ type: "Sphere" })!}
            fill={oceanInGlobe ? backgroundColor : "none"}
            stroke={borderColor}
            strokeOpacity={strokeOpacity}
            vectorEffect={vectorEffect}
            aria-hidden="true"
          />
        )}
        {/* Themes with a land colour paint the land once beneath the
            countries, so countries with data (drawn semi-transparent) show
            over land rather than water. Antarctica paints itself. */}
        {landColor != null && (
          <path
            className="worldmap__land"
            data-map-sublayer="land"
            d={countryPathData.join("")}
            fill={landColor}
            stroke="none"
            pointerEvents="none"
            aria-hidden="true"
          />
        )}
        {countryPaths}
        {/* After the countries, so their paths come first in the DOM as in
            2.x. */}
        {antarcticaPath != null && (
          <path
            className="worldmap__antarctica"
            data-map-sublayer="antarctica"
            d={antarcticaPath}
            fill={landColor ?? "none"}
            stroke={borderColor}
            strokeOpacity={strokeOpacity}
            strokeWidth={1}
            vectorEffect={vectorEffect}
            pointerEvents="none"
            aria-hidden="true"
          />
        )}
        {/* The largest lakes, as water, above the countries (whose borders
            include them as land). */}
        {lakesInView.length > 0 && (
          <path
            className="worldmap__lakes"
            data-map-sublayer="lakes"
            d={lakesInView.map((lake) => lake.d).join("")}
            fill={backgroundColor}
            stroke="none"
            pointerEvents="none"
            aria-hidden="true"
          />
        )}
        {/* Region borders, above the countries and in the same layer, so
            the layer order numbers of earlier releases stay the same. */}
        {regionPaths.length > 0 && (
          <g
            className="worldmap__regions"
            data-map-sublayer="regions"
            pointerEvents="none"
            aria-hidden="true">
            {regionPaths.map((region) => (
              <path
                key={region.id}
                d={region.d}
                data-region-id={region.id}
                data-region-name={region.name}
                data-country-code={region.countryCode}
                fill="none"
                stroke={regionBorder.color ?? borderColor}
                strokeOpacity={regionBorder.opacity ?? strokeOpacity}
                strokeWidth={regionBorder.width}
                strokeDasharray={regionBorder.dasharray}
                strokeLinecap={regionBorder.linecap}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        )}
      </g>
      {showDisputedTerritories && (
        <g
          className="worldmap__disputed-territories"
          data-map-layer="disputed-territories"
          data-map-layer-order={mapRenderingLayerOrder["disputed-territories"]}
          transform={mapTransform}
          {...layerStyleProps}>
          {territoryElements.map((entry) => entry.path)}
        </g>
      )}
      <g
        data-map-layer="labels"
        data-map-layer-order={mapRenderingLayerOrder.labels}>
        {textLabelFunction(width).map((labelProps) => (
          <TextLabel {...labelProps} key={labelProps.label} />
        ))}
      </g>
      {showRegionLabels && (
        <g
          className="worldmap__region-labels"
          data-map-layer="region-labels"
          data-map-layer-order={mapRenderingLayerOrder["region-labels"]}
          transform={mapTransform}
          {...layerStyleProps}
          pointerEvents="none"
          aria-hidden="true">
          {regionLabels.map((label) => (
            <TextLabel
              key={label.regionId}
              label={label.label}
              x={label.x}
              y={label.y}
              data-region-id={label.regionId}
              data-country-code={label.countryCode}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={regionLabelFontSize}
              letterSpacing={`${REGION_LABEL_LETTER_SPACING}em`}
              {...(labelFont != null
                ? {
                    fontFamily: labelFont.family,
                    fontWeight: labelFont.regionWeight,
                  }
                : {})}
              fill={regionLabelColor}
              {...(labelHaloColor != null
                ? {
                    paintOrder: "stroke",
                    stroke: labelHaloColor,
                    strokeWidth: 2 / mapScale,
                    strokeOpacity: 0.8,
                    strokeLinejoin: "round" as const,
                  }
                : {})}
            />
          ))}
        </g>
      )}
      {waterLabels.length > 0 && (
        <g
          className="worldmap__water-labels"
          data-map-layer="water-labels"
          data-map-layer-order={mapRenderingLayerOrder["water-labels"]}
          transform={mapTransform}
          {...layerStyleProps}
          pointerEvents="none"
          aria-hidden="true">
          {waterLabels.map((label) => (
            <text
              key={label.key}
              x={label.x}
              y={label.y}
              aria-label={label.label}
              data-water-kind={label.kind}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={label.fontSize}
              fontStyle="italic"
              letterSpacing={`${WATER_LABEL_LETTER_SPACING[label.kind]}em`}
              {...(labelFont != null
                ? { fontFamily: labelFont.family, fontWeight: 400 }
                : {})}
              fill={waterLabelColor}>
              {label.lines.length === 1
                ? label.label
                : label.lines.map((line, i) => (
                    <tspan
                      key={line}
                      x={label.x}
                      dy={`${i === 0 ? -0.6 : 1.2}em`}>
                      {line}
                    </tspan>
                  ))}
            </text>
          ))}
        </g>
      )}
      {showCountryLabels && (
        <g
          className="worldmap__country-labels"
          data-map-layer="country-labels"
          data-map-layer-order={mapRenderingLayerOrder["country-labels"]}
          transform={mapTransform}
          {...layerStyleProps}
          pointerEvents="none"
          aria-hidden="true">
          {countryLabels.map((label) => (
            <TextLabel
              key={label.countryCode}
              label={label.label}
              x={label.x}
              y={label.y}
              data-country-code={label.countryCode}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={labelFontSize}
              {...(labelFont != null
                ? {
                    fontFamily: labelFont.family,
                    fontWeight: labelFont.countryWeight,
                  }
                : {})}
              fill={labelColor}
              {...(labelHaloColor != null
                ? {
                    paintOrder: "stroke",
                    stroke: labelHaloColor,
                    strokeWidth: 3 / mapScale,
                    strokeLinejoin: "round" as const,
                  }
                : {})}
            />
          ))}
        </g>
      )}
      {showPins && (
        <g
          className="worldmap__pins"
          data-map-layer="pins"
          data-map-layer-order={mapRenderingLayerOrder.pins}
          transform={mapTransform}
          {...layerStyleProps}>
          {mapPins.map(({ pin, x, y, showCaption }, index) => (
            <PinMarker
              key={pinKey(pin, index)}
              caption={pin.caption}
              mapScale={mapScale}
              x={x}
              y={y}
              color={pin.color ?? pinColor}
              size={pinSize}
              showCaption={pinCaptions && showCaption}
              {...(pin.shape != null ? { shape: pin.shape } : {})}
              {...(pin.tooltip != null
                ? {
                    markerRef: pinTooltipRef(pinKey(pin, index)),
                    label: pin.tooltip,
                    // Out of view, out of the Tab order (WCAG 2.4.11).
                    focusable: !viewRect || isInRect([x, y], viewRect),
                  }
                : {})}
              textColor={pinTextColor}
              outlineColor={pinOutlineColor}
              {...(pin.countryCode != null
                ? { countryCode: pin.countryCode }
                : {})}
              {...(pin.kind != null ? { kind: pin.kind } : {})}
            />
          ))}
        </g>
      )}
      {regionTooltips}
      {mapPins.map(({ pin }, index) =>
        pin.tooltip != null ? (
          <React.Fragment key={`tooltip-pin-${pinKey(pin, index)}`}>
            {drawTooltip(
              pin.tooltip,
              tooltipBgColor,
              tooltipTextColor,
              rtl,
              pinTooltipRef(pinKey(pin, index)),
              containerRef,
            )}
          </React.Fragment>
        ) : null,
      )}
      {territoryElements.map((entry) => entry.tooltip)}
    </svg>
  );

  // Render the SVG. The figure is measured rather than the wrapper so the
  // figure's default (or user-styled) margins don't make the SVG overflow.
  // With zoom, a positioned box the size of the map holds the SVG and the
  // zoom buttons; the figure itself keeps its styles.
  return (
    <div
      className={containerClassName ?? "worldmap__wrapper"}
      {...(attributeStyles
        ? { "data-worldmap-style": "attributes" }
        : { style: { width: "100%", minHeight: 0 } })}>
      <figure
        ref={setFigureEl}
        className="worldmap__figure-container"
        {...(attributeStyles
          ? {}
          : { style: oceanInGlobe ? {} : { backgroundColor } })}>
        {title && (
          // The map is named by the same title, so it is read once.
          <figcaption aria-hidden="true" className="worldmap__figure-caption">
            {title}
          </figcaption>
        )}
        {zoomEnabled ? (
          <div
            className="worldmap__zoom-viewport"
            {...(attributeStyles
              ? {}
              : { style: { position: "relative", width: `${width}px` } })}>
            {/* The buttons come before the map in the tab order, so keyboard
                users don't have to tab through every clickable country first. */}
            {zoomOptions.showControls && (
              <ZoomControls
                styleMode={attributeStyles ? "attributes" : "inline"}
                onZoomIn={controls.zoomIn}
                onZoomOut={controls.zoomOut}
                onResetZoom={controls.reset}
              />
            )}
            {svg}
            <ZoomStatus
              message={zoomStatus}
              styleMode={attributeStyles ? "attributes" : "inline"}
            />
          </div>
        ) : (
          svg
        )}
        {dataList !== false && (
          <ul
            aria-label={title ?? "World map"}
            {...(attributeStyles
              ? {
                  className:
                    dataList === "visible"
                      ? "worldmap__data-list"
                      : "worldmap__data-list worldmap__visually-hidden",
                }
              : {
                  className: "worldmap__data-list",
                  style: dataList === "visible" ? undefined : visuallyHidden,
                })}>
            {dataListItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </figure>
    </div>
  );
}

const regions = geoFeatures.map((f) => ({
  name: f.properties.N,
  code: f.properties.I,
}));

export { WorldMap, regions };
