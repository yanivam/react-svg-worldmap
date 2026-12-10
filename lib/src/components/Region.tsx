import * as React from "react";
import { useState } from "react";
import type { ComponentProps, ForwardedRef } from "react";

import { toPresentationAttributes } from "../styleMode.js";
import type { StyleMode } from "../styleMode.js";
import {
  hideTooltipOnBlur,
  hideTooltipOnEscape,
  showTooltipOnFocus,
} from "./tooltipTrigger.js";

export interface Props extends Omit<ComponentProps<"path">, "href"> {
  readonly strokeOpacity: string | number;
  readonly href?: ComponentProps<"a"> | string | undefined;
  readonly regionClassName?: string;
  /** Country name used as the accessible label and SVG title fallback. */
  readonly countryName?: string;
  /**
   * Text rendered as an SVG <title> child — read by screen readers and shown
   * as a native browser tooltip on hover. Provides a text alternative for the
   * colour-coded data values (WCAG 1.1.1, 1.4.1).
   */
  readonly svgTitle?: string;
  /**
   * When true the region is interactive (onClick or href is set).
   * Enables keyboard support and appropriate ARIA role (WCAG 2.1.1, 4.1.2).
   */
  readonly isInteractive?: boolean;
  /** Whether an interactive region is in the Tab order. Default `true`. */
  readonly focusable?: boolean;
  /**
   * `"attributes"` draws the style as SVG presentation attributes instead of
   * a `style` attribute (CSP-safe server rendering). Default `"inline"`.
   */
  readonly styleMode?: StyleMode;
}

const HOVER_CLASS = "worldmap__region--hover";

function Region(
  {
    href,
    regionClassName,
    className,
    countryName,
    svgTitle,
    isInteractive,
    focusable = true,
    styleMode = "inline",
    ...pathProps
  }: Props,
  forwardedRef: ForwardedRef<SVGPathElement>,
) {
  const [hover, setHover] = useState(false);
  const strokeOpacity = Number(pathProps.strokeOpacity);

  const pathClassName = [className, regionClassName, hover && HOVER_CLASS]
    .filter(Boolean)
    .join(" ");

  const hoverStyle =
    !regionClassName && hover
      ? {
          strokeWidth: 2,
          strokeOpacity: Math.min(strokeOpacity + 0.3, 1),
        }
      : undefined;

  const showHover = () => {
    setHover(true);
  };

  const hideHover = () => {
    setHover(false);
  };

  // Focus opens the tooltip as hovering does (react-path-tooltip listens to
  // mouse events), and Escape closes it (WCAG 1.4.13).
  const showFocusHover = (event: React.FocusEvent<SVGPathElement>) => {
    setHover(true);
    showTooltipOnFocus(event);
  };

  const hideFocusHover = (event: React.FocusEvent<SVGPathElement>) => {
    setHover(false);
    hideTooltipOnBlur(event);
  };

  // Activate onClick via Enter or Space for button-like regions (WCAG 2.1.1).
  const handleKeyDown = (e: React.KeyboardEvent<SVGPathElement>) => {
    hideTooltipOnEscape(e);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pathProps.onClick?.(e as unknown as React.MouseEvent<SVGPathElement>);
    }
  };

  // Extra ARIA/keyboard props — only applied when the region acts as a button.
  const buttonProps =
    isInteractive && !href
      ? {
          role: "button" as const,
          tabIndex: focusable ? 0 : -1,
          onKeyDown: handleKeyDown,
        }
      : {};

  const path = (
    <path
      ref={forwardedRef}
      className={pathClassName || undefined}
      aria-label={isInteractive ? countryName : undefined}
      {...buttonProps}
      {...pathProps}
      {...(styleMode === "attributes"
        ? // After the other props, as a style attribute would override them.
          {
            style: undefined,
            ...toPresentationAttributes(
              hoverStyle
                ? { ...pathProps.style, ...hoverStyle }
                : pathProps.style,
            ),
          }
        : {
            style: hoverStyle
              ? { ...pathProps.style, ...hoverStyle }
              : pathProps.style,
          })}
      // Accessibility handlers come after pathProps spread so they are never
      // accidentally overridden by the consumer.
      onMouseOver={showHover}
      onMouseOut={hideHover}
      onFocus={showFocusHover}
      onBlur={hideFocusHover}>
      {/* SVG <title> provides a text alternative for the colour-coded value
          (WCAG 1.1.1) and a native tooltip visible on hover/focus (WCAG 1.4.13). */}
      {svgTitle != null && <title>{svgTitle}</title>}
    </path>
  );

  if (href) {
    return (
      // Aria-label on <a> ensures the link has an accessible name even though
      // its only child is an SVG path (WCAG 4.1.2).
      <a
        aria-label={countryName}
        {...(typeof href === "string" ? { href } : href)}
        {...(focusable ? {} : { tabIndex: -1 })}>
        {path}
      </a>
    );
  }

  return path;
}

export default React.forwardRef(Region);
