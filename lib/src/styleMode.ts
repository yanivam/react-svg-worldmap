import type * as React from "react";

/**
 * How the map applies its styles.
 *
 * - `"inline"` (default): `style` attributes, as in every release so far.
 * - `"attributes"`: SVG presentation attributes (`fill`, `stroke`, ...) and
 *   class names styled by `react-svg-worldmap/styles.css`, so the map has no
 *   `style` attribute. Server-rendered HTML then works under a Content
 *   Security Policy without `'unsafe-inline'` in `style-src`.
 */
export type StyleMode = "inline" | "attributes";

export const styleModeOptions: readonly StyleMode[] = ["inline", "attributes"];

// CSS properties that are also SVG presentation attributes, under their
// React prop names. Other properties have no attribute and are dropped.
const presentationKeys = [
  "clipPath",
  "clipRule",
  "color",
  "cursor",
  "display",
  "fill",
  "fillOpacity",
  "fillRule",
  "filter",
  "mask",
  "opacity",
  "paintOrder",
  "pointerEvents",
  "shapeRendering",
  "stroke",
  "strokeDasharray",
  "strokeDashoffset",
  "strokeLinecap",
  "strokeLinejoin",
  "strokeMiterlimit",
  "strokeOpacity",
  "strokeWidth",
  "vectorEffect",
  "visibility",
] as const;

export type PresentationAttributes = Pick<
  React.SVGAttributes<SVGElement>,
  (typeof presentationKeys)[number]
>;

/**
 * The presentation attributes of a style object, for `styleMode="attributes"`.
 * Properties without an SVG attribute (`transition`, `transform`, ...) are
 * left out, and so are empty values.
 */
export function toPresentationAttributes(
  style: React.CSSProperties | undefined,
): PresentationAttributes {
  const attributes: Record<string, string | number> = {};
  if (!style) return attributes as PresentationAttributes;
  const values = style as Record<string, unknown>;
  for (const key of presentationKeys) {
    const value = values[key];
    if (typeof value === "string" || typeof value === "number")
      attributes[key] = value;
  }
  return attributes as PresentationAttributes;
}
