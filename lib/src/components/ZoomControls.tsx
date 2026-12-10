import * as React from "react";

import type { StyleMode } from "../styleMode.js";

interface Props {
  /** `"attributes"`: class names styled by styles.css instead of styles. */
  readonly styleMode?: StyleMode;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onResetZoom: () => void;
}

const buttonStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  border: 0,
  background: "#fff",
  color: "#1f2933",
  cursor: "pointer",
  fontSize: 22,
  fontWeight: 600,
  lineHeight: 1,
  padding: 0,
};

const dividerBorder = "1px solid rgba(38, 50, 56, 0.16)";

const controlGroupStyle: React.CSSProperties = {
  position: "absolute",
  right: 12,
  bottom: 12,
  zIndex: 2,
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
  border: "1px solid rgba(38, 50, 56, 0.28)",
  borderRadius: 4,
  background: "#fff",
  boxShadow: "0 2px 8px rgba(31, 41, 51, 0.22)",
};

export default function ZoomControls({
  onZoomIn,
  onZoomOut,
  onResetZoom,
  styleMode = "inline",
}: Props): JSX.Element {
  const classes = styleMode === "attributes";
  const divided = { ...buttonStyle, borderBottom: dividerBorder };
  return (
    <div
      aria-label="Map zoom controls"
      data-placement="bottom-right"
      role="group"
      {...(classes
        ? { className: "worldmap__zoom-controls" }
        : { style: controlGroupStyle })}>
      <button
        type="button"
        aria-label="Zoom in"
        // Hover hints name the keys too (with the map focused).
        title="Zoom in (+)"
        onClick={onZoomIn}
        {...(classes
          ? { className: "worldmap__zoom-button" }
          : { style: divided })}>
        +
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out (-)"
        onClick={onZoomOut}
        {...(classes
          ? { className: "worldmap__zoom-button" }
          : { style: divided })}>
        -
      </button>
      <button
        type="button"
        aria-label="Reset zoom"
        title="Reset zoom (Escape); arrow keys pan"
        onClick={onResetZoom}
        {...(classes
          ? { className: "worldmap__zoom-button" }
          : { style: buttonStyle })}>
        <svg
          aria-hidden="true"
          focusable="false"
          height="18"
          viewBox="0 0 24 24"
          width="18">
          <path
            d="M3 11.5 12 4l9 7.5M5.5 10.5V20h13v-9.5M9.5 20v-5.5h5V20"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      </button>
    </div>
  );
}
