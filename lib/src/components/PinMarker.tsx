import * as React from "react";
import type { RefObject } from "react";

import TextLabel from "./TextLabel.js";
import {
  hideTooltipOnBlur,
  hideTooltipOnEscape,
  showTooltipOnFocus,
} from "./tooltipTrigger.js";
import type { ISOCode, MapPinShape } from "../types.js";

export interface Props {
  readonly caption: string;
  readonly countryCode?: ISOCode;
  readonly kind?: string;
  /** Screen pixels per map unit, so the marker keeps its on-screen size. */
  readonly mapScale: number;
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly textColor: string;
  readonly outlineColor: string;
  /** Marker size as a share of full size. Default `1`. */
  readonly size?: number;
  /** Whether to draw the caption. Default `true`. */
  readonly showCaption?: boolean;
  /** Marker shape. Default `"pin"`. */
  readonly shape?: MapPinShape;
  /**
   * Set for a pin with a tooltip: the pin then has a 24 px target that
   * takes the pointer and keyboard focus, named by `label`.
   */
  readonly markerRef?: RefObject<SVGCircleElement>;
  readonly label?: string;
  /** Whether the pin is in the Tab order (false when out of view). */
  readonly focusable?: boolean;
}

// The marker's outline: a head above the point and a tip on it.
function markerPath(
  shape: MapPinShape,
  x: number,
  y: number,
  unit: number,
): string {
  const r = 6 * unit;
  const top = y - 7 * unit;
  const tip = y + 8 * unit;
  if (shape === "square")
    return `M ${x - r} ${top - r} H ${x + r} V ${top + r} H ${x + r / 2} L ${x} ${tip} L ${x - r / 2} ${top + r} H ${x - r} Z`;
  if (shape === "diamond")
    return `M ${x} ${top - 1.4 * r} L ${x + 1.2 * r} ${top} L ${x} ${tip} L ${x - 1.2 * r} ${top} Z`;
  return [
    `M ${x} ${tip}`,
    `C ${x - 5 * unit} ${y + unit}`,
    `${x - r} ${y - 4 * unit}`,
    `${x - r} ${top}`,
    `A ${r} ${r} 0 1 1 ${x + r} ${top}`,
    `C ${x + r} ${y - 4 * unit}`,
    `${x + 5 * unit} ${y + unit}`,
    `${x} ${tip}`,
    "Z",
  ].join(" ");
}

export default function PinMarker({
  caption,
  countryCode,
  kind = "pin",
  mapScale,
  x,
  y,
  color,
  textColor,
  outlineColor,
  size = 1,
  showCaption = true,
  shape = "pin",
  markerRef,
  label,
  focusable = true,
}: Props): JSX.Element {
  const markerScale = size / mapScale;
  const labelOffset = 10 * markerScale;

  return (
    <g
      data-map-pin={kind}
      {...(countryCode != null
        ? { "data-country-code": countryCode.toUpperCase() }
        : {})}
      pointerEvents="none">
      <path
        d={markerPath(shape, x, y, markerScale)}
        fill={color}
        stroke={outlineColor}
        strokeWidth={1.5 * markerScale}
      />
      {showCaption && (
        <TextLabel
          label={caption}
          x={x + labelOffset}
          y={y - labelOffset}
          fill={textColor}
          fontSize={10 * markerScale}
          paintOrder="stroke"
          stroke={outlineColor}
          strokeWidth={3 * markerScale}
        />
      )}
      {markerRef != null && (
        // At least 24 px across at any zoom (WCAG 2.5.8), around the head.
        <circle
          ref={markerRef}
          cx={x}
          cy={y - 7 * markerScale}
          r={Math.max(12 / mapScale, 8 * markerScale)}
          fill="transparent"
          pointerEvents="all"
          role="img"
          aria-label={label}
          tabIndex={focusable ? 0 : -1}
          onFocus={showTooltipOnFocus}
          onBlur={hideTooltipOnBlur}
          onKeyDown={hideTooltipOnEscape}
        />
      )}
    </g>
  );
}
