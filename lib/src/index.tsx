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
import { useWindowWidth, useContainerWidth, responsify } from "./utils.js";
import { drawTooltip } from "./draw.js";
import Frame from "./components/Frame.js";
import Region from "./components/Region.js";
import TextLabel from "./components/TextLabel.js";
import PinMarker from "./components/PinMarker.js";
import ZoomControls from "./components/ZoomControls.js";
import ZoomStatus from "./components/ZoomStatus.js";
import { useZoom } from "./zoom/useZoom.js";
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
  useDetailedCountryFeatures,
} from "./geometry/detailedCountries.js";
import { useRegionDetail } from "./detail/useRegionDetail.js";
import { useWater } from "./geometry/water.js";
import { antarcticaGeometry } from "./antarctica.js";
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
const geoFeatures = geoCollection.features as Array<
  GeoJSON.Feature & { properties: { N: string; I: string } }
>;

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
      const d = pathGenerator(region.geometry);
      return d
        ? [
            {
              id: region.id,
              countryCode: region.countryCode.toUpperCase(),
              name: region.name,
              d,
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
      const d = pathGenerator(lake);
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
  props: Props<T>,
): React.ReactElement {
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
  } = props;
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

  const antarcticaPath = showAntarctica
    ? getAntarcticaPath(projection, detailedFeatures)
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
  // The visible area in degrees, for providers that load by view.
  const detailView = React.useMemo((): DetailView | undefined => {
    if (!regionsActive || detailProvider.viewKey == null) return undefined;
    const left = -translateX / mapScale - contentX;
    const top = -translateY / mapScale - contentY;
    const spanX = width / mapScale;
    const spanY = height / mapScale;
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
    if (points.length === 0) return undefined;
    const longitudes = points.map(([lon]) => lon);
    const latitudes = points.map(([, lat]) => lat);
    return {
      scale: zoomState.scale,
      bounds: [
        [Math.min(...longitudes), Math.min(...latitudes)],
        [Math.max(...longitudes), Math.max(...latitudes)],
      ],
    };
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
  const regionPaths = visibleCountryCodes.flatMap((countryCode) => {
    const result: DetailProviderResult | undefined = regionResults[countryCode];
    return result && isReadyDetailResult(result)
      ? getRegionPaths(result.collection, projection)
      : [];
  });

  const countryPathData: string[] = [];
  const regionElements = geoFeatures.map((geoFeature, i) => {
    const triggerRef = triggerRefs.current[i]!;
    const d = detailedPaths?.[i] ?? pathGenerator(geoFeature)!;
    countryPathData.push(d);
    const { N: countryName, I: isoCode } = geoFeature.properties;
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
  const lakes = water ? getLakes(water, projection) : [];
  // Whether a label box lies over water only: points across it, on each
  // line, must be on no country (nor Antarctica when drawn).
  const countryBoundsList = water ? getCountryBounds(projection) : [];
  const isOnLand = (x: number, y: number): boolean => {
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
  // Placed only when the zoom level or the data changes: checking labels
  // against the land is the costly part.
  const waterLabels = React.useMemo(
    () =>
      water && mapScale > 0
        ? placeWaterLabels(
            [
              ...water.labels
                .filter((label) => label.minScale <= zoomState.scale)
                .map((label, i) => {
                  const point = geoProjection(label.coordinates);
                  return point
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
              ...lakes.map((lake, i) =>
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
    // GeoProjection, isInWater and the font sizes follow from these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      antarcticaPath,
      countryLabels,
      lakes,
      mapScale,
      projection,
      water,
      zoomState.scale,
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
  const readyCollections = visibleCountryCodes.flatMap((countryCode) => {
    const result: DetailProviderResult | undefined = regionResults[countryCode];
    return result && isReadyDetailResult(result) ? [result.collection] : [];
  });
  const regionLabels = showRegionLabels
    ? placeRegionLabels(
        readyCollections.flatMap((collection) => {
          const anchors = getRegionAnchors(collection, projection);
          return collection.regions.map((region, i) =>
            createRegionLabelCandidate(
              {
                id: region.id,
                countryCode: region.countryCode.toUpperCase(),
                name: region.name,
                ...(region.shortName != null
                  ? { shortName: region.shortName }
                  : {}),
              },
              anchors[i]!,
              regionLabelFontSize,
              zoomOptions.regionLabelFormat,
            ),
          );
        }),
        [...countryLabels, ...waterLabels],
      )
    : [];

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
    new Map<string, { current: SVGPathElement | null }>(),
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

  // Build tooltips
  const regionTooltips = regionElements.map(
    (entry) => entry.highlightedTooltip,
  );

  const svg = (
    <svg
      ref={containerRef}
      // A direct aria-label avoids SSR hydration mismatches from generated
      // ids while still giving the SVG an accessible name (WCAG 1.1.1).
      role="img"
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
        style={layerStyle}>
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
        {/* Themes with a land colour paint all land once beneath the
            countries, so countries with data (drawn semi-transparent) show
            over land rather than water. */}
        {landColor != null && (
          <path
            className="worldmap__land"
            data-map-sublayer="land"
            d={countryPathData.join("") + (antarcticaPath ?? "")}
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
        {lakes.length > 0 && (
          <path
            className="worldmap__lakes"
            data-map-sublayer="lakes"
            d={lakes.map((lake) => lake.d).join("")}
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
          style={layerStyle}>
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
          transform={mapTransform}
          style={layerStyle}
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
          transform={mapTransform}
          style={layerStyle}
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
          style={layerStyle}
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
          style={layerStyle}>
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
              {...(pin.tooltip != null
                ? { markerRef: pinTooltipRef(pinKey(pin, index)) }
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
      style={{ width: "100%", minHeight: 0 }}>
      <figure
        ref={setFigureEl}
        className="worldmap__figure-container"
        style={oceanInGlobe ? {} : { backgroundColor }}>
        {title && (
          <figcaption className="worldmap__figure-caption">{title}</figcaption>
        )}
        {zoomEnabled ? (
          <div
            className="worldmap__zoom-viewport"
            style={{ position: "relative", width: `${width}px` }}>
            {/* The buttons come before the map in the tab order, so keyboard
                users don't have to tab through every clickable country first. */}
            {zoomOptions.showControls && (
              <ZoomControls
                onZoomIn={controls.zoomIn}
                onZoomOut={controls.zoomOut}
                onResetZoom={controls.reset}
              />
            )}
            {svg}
            <ZoomStatus message={zoomStatus} />
          </div>
        ) : (
          svg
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
