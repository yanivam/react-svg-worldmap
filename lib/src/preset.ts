import type { MapPreset, Props, ZoomOptions } from "./types.js";

/** The zoom options of the `"v3"` preset. */
const v3Zoom: ZoomOptions = {
  maxScale: 64,
  countryLabelFormat: "auto",
  showRegionLabels: true,
  showWater: true,
  pinMinSize: 0.5,
  pinCaptionMinScale: 4,
  keepOverlappingPins: true,
};

/**
 * The props each preset sets. Props the caller passes win; a `zoom` object
 * is merged over the preset's zoom options, and `zoom={false}` turns zoom
 * off.
 */
export const mapPresets: Record<
  MapPreset,
  Pick<Props, "theme" | "projection" | "size" | "detailLevel"> & {
    zoom: ZoomOptions;
  }
> = {
  v3: {
    theme: "atlasLight",
    projection: "equalEarth",
    size: "responsive",
    detailLevel: "regions",
    zoom: v3Zoom,
  },
};

/** Fills in the props a `preset` sets and the caller left out. */
export function applyPreset<T extends string | number>(
  props: Props<T>,
): Props<T> {
  const { preset } = props;
  // Plain JavaScript callers can pass any string: ignore an unknown preset.
  if (preset === undefined || !Object.keys(mapPresets).includes(preset))
    return props;
  const { zoom: presetZoom, ...presetProps } = mapPresets[preset];
  const resolved: Props<T> = { ...props };
  for (const [key, value] of Object.entries(presetProps)) {
    if (resolved[key as keyof typeof presetProps] === undefined)
      (resolved as Record<string, unknown>)[key] = value;
  }
  const { zoom } = props;
  resolved.zoom =
    zoom === undefined || zoom === true
      ? presetZoom
      : zoom === false
        ? false
        : { ...presetZoom, ...zoom };
  return resolved;
}
