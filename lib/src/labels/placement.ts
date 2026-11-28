import type GeoJSON from "geojson";
import type { GeoPath } from "d3-geo";
import type { CountryLabelCandidate, ISOCode } from "../types.js";
import type { ResolvedZoomOptions } from "../zoom/state.js";
import { getLargestGeometryPart, measureFeature } from "../zoom/geometry.js";
import { countryShortNames } from "../countryShortNames.js";
import type { GeometryMeasurement } from "../zoom/geometry.js";

const LABEL_FONT_SIZE = 12;
const LABEL_HEIGHT = 14;
const AVERAGE_CHARACTER_WIDTH = 6.5;

type CountryFeature = GeoJSON.Feature & {
  properties: { N: string; I: string };
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function estimateTextWidth(label: string, fontSize: number): number {
  return label.length * AVERAGE_CHARACTER_WIDTH * (fontSize / LABEL_FONT_SIZE);
}

function estimateTextHeight(fontSize: number): number {
  return LABEL_HEIGHT * (fontSize / LABEL_FONT_SIZE);
}

function intersects(
  left: CountryLabelCandidate,
  right: CountryLabelCandidate,
): boolean {
  return !(
    left.x + left.width / 2 < right.x - right.width / 2 ||
    left.x - left.width / 2 > right.x + right.width / 2 ||
    left.y + left.height / 2 < right.y - right.height / 2 ||
    left.y - left.height / 2 > right.y + right.height / 2
  );
}

/** Where a country's label can go: its largest part, measured once. */
export interface CountryLabelAnchor {
  countryCode: ISOCode;
  countryName: string;
  measurement: GeometryMeasurement;
}

export function measureCountryLabelAnchor(
  pathGenerator: GeoPath,
  feature: CountryFeature,
): CountryLabelAnchor {
  const part = getLargestGeometryPart(pathGenerator, feature);
  return {
    countryCode: feature.properties.I as ISOCode,
    countryName: feature.properties.N,
    measurement: measureFeature(pathGenerator, part),
  };
}

/** A label for the anchor at `fontSize`, or undefined if it doesn't fit. */
/**
 * Which country name to show: `"long"` (the name), `"short"` (its UN
 * three-letter code, such as USA), or `"auto"`, the name where it fits and
 * the code otherwise.
 */
export type CountryLabelFormat = "auto" | "long" | "short";

// Codes are capitals, wider per character than a mixed-case name.
const SHORT_LABEL_CHARACTER_WIDTH = 0.68;

export function createCountryLabelCandidateFromAnchor(
  { countryCode, countryName, measurement }: CountryLabelAnchor,
  fontSize: number,
  format: CountryLabelFormat = "long",
): CountryLabelCandidate | undefined {
  const shortName = countryShortNames[countryCode] ?? countryName;
  const options =
    format === "long"
      ? [countryName]
      : format === "short"
        ? [shortName]
        : [countryName, shortName];
  for (const label of options) {
    const width =
      label === countryName
        ? estimateTextWidth(label, fontSize)
        : label.length * fontSize * SHORT_LABEL_CHARACTER_WIDTH;
    const height = estimateTextHeight(fontSize);
    const minWidth = Math.max(width * 1.2, fontSize * 1.2);
    const minHeight = height * 1.4;
    if (measurement.width < minWidth || measurement.height < minHeight)
      continue;
    return countryLabel(label, width, height);
  }
  return undefined;

  function countryLabel(
    label: string,
    width: number,
    height: number,
  ): CountryLabelCandidate {
    return {
      countryCode,
      countryName,
      label,
      x: measurement.centroid[0],
      y: measurement.centroid[1],
      width,
      height,
      availableWidth: measurement.width,
      availableHeight: measurement.height,
      priority: measurement.area,
    };
  }
}

export function createCountryLabelCandidate(
  pathGenerator: GeoPath,
  feature: CountryFeature,
  fontSize: number,
): CountryLabelCandidate | undefined {
  return createCountryLabelCandidateFromAnchor(
    measureCountryLabelAnchor(pathGenerator, feature),
    fontSize,
  );
}

/**
 * Keeps the labels that don't overlap a higher-priority (larger) one, sorted
 * by country name.
 */
export function placeCountryLabels(
  candidates: Array<CountryLabelCandidate | undefined>,
): CountryLabelCandidate[] {
  return candidates
    .filter((candidate): candidate is CountryLabelCandidate =>
      Boolean(candidate),
    )
    .sort((left, right) => right.priority - left.priority)
    .reduce<CountryLabelCandidate[]>((accepted, candidate) => {
      if (accepted.some((label) => intersects(label, candidate)))
        return accepted;
      accepted.push(candidate);
      return accepted;
    }, [])
    .sort((left, right) => left.countryName.localeCompare(right.countryName));
}

/** Label size on screen, in pixels, at a zoom level. */
export function resolveCountryLabelScreenFontSize(
  scale: number,
  options: ResolvedZoomOptions,
): number {
  const minFontSize = Math.max(1, options.countryLabelMinFontSize);
  const maxFontSize = Math.max(minFontSize, options.countryLabelMaxFontSize);
  const growthRate = Math.max(0, options.countryLabelZoomGrowthRate);
  const effectiveScale = Math.max(1, scale);
  const fontSize = minFontSize * effectiveScale ** growthRate;

  return clamp(fontSize, minFontSize, maxFontSize);
}

/** Label size in map coordinates, so it renders at the screen size. */
export function resolveCountryLabelMapFontSize(
  scale: number,
  mapScale: number,
  options: ResolvedZoomOptions,
): number {
  const safeMapScale = Math.max(Number.EPSILON, mapScale);

  return resolveCountryLabelScreenFontSize(scale, options) / safeMapScale;
}

/** A region label (name or short name), placed after the country labels. */
export interface RegionLabelCandidate {
  regionId: string;
  countryCode: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  priority: number;
}

/** Letter spacing of region labels, in em. */
export const REGION_LABEL_LETTER_SPACING = 0.04;

/** Region labels are this much smaller than the country labels. */
const REGION_LABEL_SIZE_RATIO = 0.6;
const REGION_LABEL_MIN_SCREEN_SIZE = 9;
const REGION_LABEL_MAX_SCREEN_SIZE = 12;

/** Region label size in map coordinates, so it renders at the screen size. */
export function resolveRegionLabelMapFontSize(
  scale: number,
  mapScale: number,
  options: ResolvedZoomOptions,
): number {
  const screenSize = clamp(
    resolveCountryLabelScreenFontSize(scale, options) * REGION_LABEL_SIZE_RATIO,
    REGION_LABEL_MIN_SCREEN_SIZE,
    REGION_LABEL_MAX_SCREEN_SIZE,
  );
  return screenSize / Math.max(Number.EPSILON, mapScale);
}

/**
 * Which region name to show: `auto` uses the short one when the long one
 * doesn't fit.
 */
export type RegionLabelFormat = "auto" | "long" | "short";

function regionLabelSize(label: string, fontSize: number) {
  // Codes are capitals; names are mixed case.
  const em = label === label.toUpperCase() ? 0.68 : 0.56;
  return {
    width: label.length * fontSize * (em + REGION_LABEL_LETTER_SPACING),
    height: fontSize * 1.2,
  };
}

/** A label for a region at `fontSize`, or undefined if it doesn't fit. */
export function createRegionLabelCandidate(
  region: { id: string; countryCode: string; name: string; shortName?: string },
  measurement: GeometryMeasurement,
  fontSize: number,
  format: RegionLabelFormat = "auto",
): RegionLabelCandidate | undefined {
  const options =
    format === "long"
      ? [region.name]
      : format === "short"
        ? [region.shortName ?? region.name]
        : [region.name, region.shortName];
  for (const label of options) {
    if (!label) continue;
    const { width, height } = regionLabelSize(label, fontSize);
    if (measurement.width < width * 1.15 || measurement.height < height * 1.6)
      continue;
    return {
      regionId: region.id,
      countryCode: region.countryCode,
      label,
      x: measurement.centroid[0],
      y: measurement.centroid[1],
      width,
      height,
      priority: measurement.area,
    };
  }
  return undefined;
}

export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.width + b.width &&
    Math.abs(a.y - b.y) * 2 < a.height + b.height
  );
}

/**
 * Keeps the region labels that overlap neither a country (or water) label
 * nor a larger region's label.
 */
export function placeRegionLabels(
  candidates: Array<RegionLabelCandidate | undefined>,
  countryLabels: readonly LabelBox[] = [],
): RegionLabelCandidate[] {
  const accepted: RegionLabelCandidate[] = [];
  const overlaps = boxesOverlap;
  candidates
    .filter((candidate): candidate is RegionLabelCandidate =>
      Boolean(candidate),
    )
    .sort((left, right) => right.priority - left.priority)
    .forEach((candidate) => {
      if (
        countryLabels.some((label) => overlaps(label, candidate)) ||
        accepted.some((label) => overlaps(label, candidate))
      )
        return;
      accepted.push(candidate);
    });
  return accepted;
}

/** A water label: an ocean, sea or lake name, on one or two lines. */
export interface WaterLabelCandidate {
  key: string;
  kind: "ocean" | "sea" | "lake";
  label: string;
  lines: string[];
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  priority: number;
}

/** Letter spacing of water labels, in em; wider for oceans. */
export const WATER_LABEL_LETTER_SPACING = {
  ocean: 0.12,
  sea: 0.04,
  lake: 0.02,
};
const WATER_LABEL_SIZE_RATIO = { ocean: 1, sea: 0.75, lake: 0.6 };
const WATER_LABEL_PRIORITY = { ocean: 3, sea: 2, lake: 1 };

/** Water label size in map coordinates, so it renders at the screen size. */
export function resolveWaterLabelMapFontSize(
  kind: "ocean" | "sea" | "lake",
  scale: number,
  mapScale: number,
  options: ResolvedZoomOptions,
): number {
  const screenSize = Math.max(
    REGION_LABEL_MIN_SCREEN_SIZE,
    resolveCountryLabelScreenFontSize(scale, options) *
      WATER_LABEL_SIZE_RATIO[kind],
  );
  return screenSize / Math.max(Number.EPSILON, mapScale);
}

/**
 * The ways to lay out a water name: one line, then, for a name of three or
 * more words, the two-line split with the shortest longest line (ties: more
 * words on the first line). Never more than two lines.
 */
export function waterLabelLayouts(name: string): string[][] {
  const words = name.split(" ");
  if (words.length < 3) return [[name]];
  let best = [name];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...lines.map((line) => line.length));
    if (width <= bestWidth) {
      best = lines;
      bestWidth = width;
    }
  }
  return [[name], best];
}

/**
 * A water label at a projected point. A lake label needs the lake's
 * measurement and is dropped when it doesn't fit inside the lake. An ocean
 * or sea label is tried on one line, then (three or more words) on two, each
 * at its point and a few positions around it, and kept at the first for
 * which `inWater` holds; an ocean name then tries smaller sizes, down to a
 * third; otherwise it is dropped.
 */
export function createWaterLabelCandidate(
  water: { key: string; kind: "ocean" | "sea" | "lake"; name: string },
  point: [number, number],
  fontSize: number,
  lake?: GeometryMeasurement,
  inWater?: (box: LabelBox, lines: number) => boolean,
): WaterLabelCandidate | undefined {
  const em = 0.56 + WATER_LABEL_LETTER_SPACING[water.kind];
  const layouts = lake ? [[water.name]] : waterLabelLayouts(water.name);
  // Ocean names may shrink, down to a third of their size, to stay over
  // water.
  const sizes =
    water.kind === "ocean" && inWater
      ? OCEAN_LABEL_SHRINK.map((factor) => fontSize * factor)
      : [fontSize];
  for (const size of sizes) {
    const label = layoutWaterLabel(
      water,
      point,
      size,
      em,
      layouts,
      lake,
      inWater,
    );
    if (label !== null) return label;
  }
  return undefined;
}

/** Shares of full size an ocean name may shrink to, largest first. */
const OCEAN_LABEL_SHRINK = [1, 0.85, 0.7, 0.55, 0.45, 0.34];

// `null`: nothing fits at this size; `undefined`: a lake name that doesn't
// fit its lake.
function layoutWaterLabel(
  water: { key: string; kind: "ocean" | "sea" | "lake"; name: string },
  point: [number, number],
  fontSize: number,
  em: number,
  layouts: string[][],
  lake: GeometryMeasurement | undefined,
  inWater: ((box: LabelBox, lines: number) => boolean) | undefined,
): WaterLabelCandidate | undefined | null {
  for (const lines of layouts) {
    const width = Math.max(...lines.map((line) => line.length)) * fontSize * em;
    const height = fontSize * 1.2 * lines.length;
    if (lake && (lake.width < width * 1.1 || lake.height < height * 1.4))
      return undefined;
    // Natural Earth's label point first, then nearby positions, so a name
    // near a coast can move off the land.
    const offsets: Array<[number, number]> = inWater
      ? [
          [0, 0],
          [0, -height],
          [0, height],
          [-width / 4, 0],
          [width / 4, 0],
          [0, -2 * height],
          [0, 2 * height],
          [-width / 2, 0],
          [width / 2, 0],
        ]
      : [[0, 0]];
    const box = offsets
      .map(([dx, dy]) => ({
        x: point[0] + dx,
        y: point[1] + dy,
        width,
        height,
      }))
      .find((candidate) => !inWater || inWater(candidate, lines.length));
    if (!box) continue;
    return {
      key: water.key,
      kind: water.kind,
      label: water.name,
      lines,
      ...box,
      fontSize,
      priority: WATER_LABEL_PRIORITY[water.kind] * 1e9 + (lake?.area ?? 0),
    };
  }
  return lake ? undefined : null;
}

/** Keeps the water labels that overlap neither a land label nor each other. */
export function placeWaterLabels(
  candidates: Array<WaterLabelCandidate | undefined>,
  countryLabels: readonly LabelBox[] = [],
): WaterLabelCandidate[] {
  const accepted: WaterLabelCandidate[] = [];
  candidates
    .filter((candidate): candidate is WaterLabelCandidate => Boolean(candidate))
    .sort((left, right) => right.priority - left.priority)
    .forEach((candidate) => {
      if (
        countryLabels.some((label) => boxesOverlap(label, candidate)) ||
        accepted.some((label) => boxesOverlap(label, candidate))
      )
        return;
      accepted.push(candidate);
    });
  return accepted;
}
