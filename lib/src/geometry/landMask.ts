/**
 * A coarse picture of where the land is, in projected map coordinates, so
 * placing ocean and sea labels can test hundreds of points quickly. Drawn
 * once per projection on a canvas: each cell is water, land, or coast. Only
 * coast cells need an exact test.
 */
export interface LandMask {
  x0: number;
  y0: number;
  /** Cells per map unit. */
  resolution: number;
  width: number;
  height: number;
  /** 0 water, 1 land, 2 coast (look closer). */
  cells: Uint8Array;
}

const WATER = 0;
const LAND = 1;
const COAST = 2;

/**
 * Draws `paths` (SVG path data in map coordinates) into a mask covering
 * `bounds`, or undefined where there is no canvas (server rendering, tests).
 */
export function createLandMask(
  paths: readonly string[],
  bounds: [[number, number], [number, number]],
  resolution = 2,
): LandMask | undefined {
  if (typeof document === "undefined" || typeof Path2D === "undefined")
    return undefined;
  const [[x0, y0], [x1, y1]] = bounds;
  const width = Math.max(1, Math.ceil((x1 - x0) * resolution));
  const height = Math.max(1, Math.ceil((y1 - y0) * resolution));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.setTransform(
    resolution,
    0,
    0,
    resolution,
    -x0 * resolution,
    -y0 * resolution,
  );
  context.fillStyle = "#000";
  for (const d of paths) context.fill(new Path2D(d));
  const { data } = context.getImageData(0, 0, width, height);
  const land = new Uint8Array(width * height);
  for (let i = 0; i < land.length; i += 1)
    land[i] = data[i * 4 + 3]! > 127 ? LAND : WATER;
  // A cell next to a cell of the other kind is coast.
  const cells = new Uint8Array(land);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = land[y * width + x];
      for (let dy = -1; dy <= 1 && cells[y * width + x] !== COAST; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          if (land[ny * width + nx] !== value) {
            cells[y * width + x] = COAST;
            break;
          }
        }
      }
    }
  }
  return { x0, y0, resolution, width, height, cells };
}

/**
 * Water, land or coast at a map point; points outside the mask are water.
 */
export function landAt(
  mask: LandMask,
  x: number,
  y: number,
): "water" | "land" | "coast" {
  const cx = Math.floor((x - mask.x0) * mask.resolution);
  const cy = Math.floor((y - mask.y0) * mask.resolution);
  if (cx < 0 || cy < 0 || cx >= mask.width || cy >= mask.height) return "water";
  const value = mask.cells[cy * mask.width + cx];
  if (value === LAND) return "land";
  return value === COAST ? "coast" : "water";
}
