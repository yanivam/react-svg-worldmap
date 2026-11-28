// The water labels and lakes (see scripts/build-water.mjs).
import type { Topology, GeometryCollection } from "topojson-specification";

declare const water: {
  labels: Array<{
    n: string;
    k: "ocean" | "sea" | "lake";
    p: [number, number];
    z: number;
  }>;
  lakes: Topology<{ lakes: GeometryCollection<{ n: string }> }>;
};
export = water;
