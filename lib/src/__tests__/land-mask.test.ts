import { afterEach, describe, expect, it, vi } from "vitest";
import { createLandMask, landAt } from "../geometry/landMask.js";

// Without a canvas in jsdom, a fake one whose left half is land.
function fakeCanvas(width: number, height: number) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width / 2; x += 1) data[(y * width + x) * 4 + 3] = 255;
  return {
    getContext: () => ({
      setTransform: vi.fn(),
      fill: vi.fn(),
      fillStyle: "",
      getImageData: () => ({ data }),
    }),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("land mask", () => {
  it("is undefined without a canvas", () => {
    expect(
      createLandMask(
        ["M0,0L1,1Z"],
        [
          [0, 0],
          [10, 10],
        ],
      ),
    ).toBeUndefined();
  });

  it("tells water, land and coast apart", () => {
    vi.stubGlobal("Path2D", class {});
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) =>
      tag === "canvas"
        ? (Object.assign(fakeCanvas(20, 10), {
            width: 0,
            height: 0,
          }) as unknown as HTMLCanvasElement)
        : createElement(tag),
    );
    const mask = createLandMask(
      ["M0,0L1,1Z"],
      [
        [0, 0],
        [10, 5],
      ],
    )!;
    expect(mask).toMatchObject({ width: 20, height: 10, resolution: 2 });
    expect(landAt(mask, 1, 2)).toBe("land");
    expect(landAt(mask, 9, 2)).toBe("water");
    expect(landAt(mask, 5, 2)).toBe("coast");
    expect(landAt(mask, -5, 2)).toBe("water");
  });

  it("is undefined when the canvas has no 2D context", () => {
    vi.stubGlobal("Path2D", class {});
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) =>
      tag === "canvas"
        ? ({ getContext: () => null } as unknown as HTMLCanvasElement)
        : createElement(tag),
    );
    expect(
      createLandMask(
        ["M0,0Z"],
        [
          [0, 0],
          [1, 1],
        ],
      ),
    ).toBeUndefined();
  });
});
