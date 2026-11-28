/**
 * The longitude and latitude bounds of a set of points in view, as
 * `[[west, south], [east, north]]`. When the points straddle the
 * antimeridian, `west` is greater than `east` (the Bering Strait:
 * `[[170, …], [-170, …]]`). A view that takes in nearly every longitude
 * (a pole, or most of the world) gets `[-180, 180]`.
 */
export function boundsOfPoints(
  points: ReadonlyArray<readonly [number, number]>,
): [[number, number], [number, number]] | undefined {
  if (points.length === 0) return undefined;
  const latitudes = points.map(([, lat]) => lat);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);
  const longitudes = [...new Set(points.map(([lon]) => lon))].sort(
    (a, b) => a - b,
  );
  // The longitudes leave out one stretch of the circle: the widest gap
  // between neighbors, counting the gap that wraps around 180°.
  const first = longitudes[0]!;
  const last = longitudes[longitudes.length - 1]!;
  let gap = first + 360 - last;
  let west = first;
  let east = last;
  for (let i = 1; i < longitudes.length; i += 1) {
    const width = longitudes[i]! - longitudes[i - 1]!;
    if (width > gap) {
      gap = width;
      west = longitudes[i]!;
      east = longitudes[i - 1]!;
    }
  }
  // Less than 60° left out: treat the view as all longitudes.
  if (gap < 60) {
    return [
      [-180, south],
      [180, north],
    ];
  }
  return [
    [west, south],
    [east, north],
  ];
}
