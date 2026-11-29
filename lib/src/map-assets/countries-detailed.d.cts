// The detailed country topology (see scripts/build-detailed-countries.mjs),
// with the import() calls for each country's full-detail file.
import type { Topology, GeometryCollection } from "topojson-specification";

declare const topology: Topology<{
  countries: GeometryCollection<{ N: string; I: string }>;
}> & {
  fineLoaders: Readonly<Record<string, () => Promise<unknown>>>;
};
export = topology;
