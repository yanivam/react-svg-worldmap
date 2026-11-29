import type * as React from "react";

/**
 * Shows or hides the tooltip of `element` (react-path-tooltip listens to
 * mouse events), so keyboard focus can open it as hovering does.
 */
export function setTooltipShown(
  element: Element | null | undefined,
  shown: boolean,
): void {
  element?.dispatchEvent(
    new MouseEvent(shown ? "mouseover" : "mouseout", { bubbles: true }),
  );
  element?.dispatchEvent(new MouseEvent(shown ? "mouseenter" : "mouseleave"));
}

/**
 * Escape on a focused element with a tooltip: the first press hides the
 * tooltip (WCAG 1.4.13) and stops there; the next one reaches the map (which
 * resets the zoom).
 */
export function hideTooltipOnEscape(event: React.KeyboardEvent): void {
  const element = event.currentTarget as Element & { tipHidden?: boolean };
  if (event.key !== "Escape" || element.tipHidden === true) return;
  element.tipHidden = true;
  setTooltipShown(element, false);
  event.stopPropagation();
}

/** Focus shows the tooltip again, and arms Escape. */
export function showTooltipOnFocus(event: React.FocusEvent): void {
  (event.currentTarget as Element & { tipHidden?: boolean }).tipHidden = false;
  setTooltipShown(event.currentTarget, true);
}

export function hideTooltipOnBlur(event: React.FocusEvent): void {
  setTooltipShown(event.currentTarget, false);
}
