import { describe, expect, it } from "vitest";

import { boundsOfPoints } from "../geometry/viewBounds.js";

describe("boundsOfPoints", () => {
  it("gives west < east for a view that does not cross 180°", () => {
    expect(
      boundsOfPoints([
        [10, 40],
        [20, 50],
        [15, 45],
      ]),
    ).toEqual([
      [10, 40],
      [20, 50],
    ]);
  });

  it("gives west > east for a view across the antimeridian", () => {
    expect(
      boundsOfPoints([
        [170, 60],
        [178, 65],
        [-175, 62],
        [-168, 66],
      ]),
    ).toEqual([
      [170, 60],
      [-168, 66],
    ]);
  });

  it("covers every longitude when the view takes in nearly all", () => {
    const ring = Array.from({ length: 12 }, (_, i): [number, number] => [
      -180 + i * 30,
      80,
    ]);
    expect(boundsOfPoints(ring)).toEqual([
      [-180, 80],
      [180, 80],
    ]);
  });

  it("gives nothing for no points", () => {
    expect(boundsOfPoints([])).toBeUndefined();
  });
});
