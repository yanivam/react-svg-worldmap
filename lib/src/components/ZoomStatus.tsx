import * as React from "react";

import type { StyleMode } from "../styleMode.js";

interface Props {
  readonly message: string;
  /** `"attributes"`: a class styled by styles.css instead of a style. */
  readonly styleMode?: StyleMode;
}

const visuallyHiddenStyle: React.CSSProperties = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: 1,
  margin: -1,
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: 1,
};

export default function ZoomStatus({
  message,
  styleMode = "inline",
}: Props): JSX.Element {
  return (
    <div
      aria-live="polite"
      {...(styleMode === "attributes"
        ? { className: "worldmap__visually-hidden" }
        : { style: visuallyHiddenStyle })}>
      {message}
    </div>
  );
}
