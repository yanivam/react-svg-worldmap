import { useEffect, useRef, useState } from "react";
import type {
  DetailProvider,
  DetailProviderResult,
  DetailView,
  ISOCode,
} from "../types.js";
import {
  createFailedDetailResult,
  createIdleDetailResult,
} from "./providerState.js";

interface UseRegionDetailArgs {
  /** Whether regions should be shown (detailLevel, zoom level, provider). */
  active: boolean;
  provider: DetailProvider | undefined;
  /** The countries in view; their regions are requested once each. */
  countryCodes: readonly ISOCode[];
  /**
   * The view, for a provider with `viewKey`: a country is requested again
   * whenever its key changes.
   */
  view?: DetailView | undefined;
  onStatusChange: ((status: DetailProviderResult) => void) | undefined;
}

/**
 * Loads the regions of the countries in view from a `DetailProvider` and
 * keeps the results per country for as long as the provider is the same.
 * With a provider `viewKey`, a country is asked again when its key for the
 * view changes; its previous regions stay until the new ones are ready.
 *
 * `onStatusChange` is called when a load starts and ends, and with `"idle"`
 * when the regions are hidden again: from the load and from that one
 * transition, never because a callback's identity changed.
 */
export function useRegionDetail({
  active,
  provider,
  countryCodes,
  view,
  onStatusChange,
}: UseRegionDetailArgs): Record<string, DetailProviderResult> {
  const [results, setResults] = useState<Record<string, DetailProviderResult>>(
    {},
  );
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;
  // The key last requested per country ("" without viewKey).
  const requested = useRef(new Map<string, string>());
  const providerRef = useRef(provider);
  const wasActive = useRef(false);

  // A new provider starts from scratch.
  if (providerRef.current !== provider) {
    providerRef.current = provider;
    requested.current = new Map();
  }

  const viewKeyOf = (countryCode: string): string =>
    provider?.viewKey != null && view != null
      ? provider.viewKey(countryCode as ISOCode, view)
      : "";
  // One string for the countries and their keys, so the effect runs only
  // when one of them changes.
  const countryKey = active
    ? countryCodes
        .map((countryCode) => `${countryCode}=${viewKeyOf(countryCode)}`)
        .join(",")
    : "";
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    if (!active || provider == null) {
      if (wasActive.current) {
        wasActive.current = false;
        onStatusChangeRef.current?.(createIdleDetailResult());
      }
      return;
    }
    wasActive.current = true;

    const report = (countryCode: string, result: DetailProviderResult) => {
      // Drop results for a provider that has since been replaced.
      if (providerRef.current !== provider) return;
      setResults((current) => ({ ...current, [countryCode]: result }));
      onStatusChangeRef.current?.(result);
    };

    const currentView = viewRef.current;
    for (const countryCode of countryCodes) {
      const key = countryCode.toUpperCase();
      const viewKey = viewKeyOf(countryCode);
      if (
        requested.current.get(key) === viewKey ||
        !provider.supports(countryCode)
      )
        continue;
      const first = !requested.current.has(key);
      requested.current.set(key, viewKey);
      const loading: DetailProviderResult = {
        status: "loading",
        layer: "regions",
        countryCode,
      };
      // Keep showing the earlier regions while the new view loads.
      if (first) report(key, loading);
      else onStatusChangeRef.current?.(loading);
      const settle = (result: DetailProviderResult) => {
        // A newer view of this country was asked for in the meantime.
        if (requested.current.get(key) !== viewKey) return;
        report(key, result);
      };
      Promise.resolve()
        .then(() =>
          provider.viewKey != null && currentView != null
            ? provider.loadRegions(countryCode, currentView)
            : provider.loadRegions(countryCode),
        )
        .then(settle, () => settle(createFailedDetailResult(countryCode)));
    }
    // CountryKey stands for countryCodes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, provider, countryKey]);

  // Results of an earlier provider are not shown.
  const [resultsProvider, setResultsProvider] = useState(provider);
  if (resultsProvider !== provider) {
    setResultsProvider(provider);
    setResults({});
  }

  return results;
}
