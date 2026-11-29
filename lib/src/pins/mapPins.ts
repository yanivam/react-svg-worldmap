import type { GeoProjection } from "d3-geo";
import type { MapPin } from "../types.js";

const PIN_SIZE = 16;
const LABEL_OFFSET = 10;
const AVERAGE_CHARACTER_WIDTH = 6.5;
const LABEL_HEIGHT = 12;

export interface ProjectedMapPin {
  pin: MapPin;
  x: number;
  y: number;
  width: number;
  height: number;
  priority: number;
  /** False when the pin is kept but its caption would overlap another. */
  showCaption: boolean;
}

function isValidCoordinate(coordinates: readonly [number, number]): boolean {
  const [longitude, latitude] = coordinates;

  return (
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    latitude >= -90 &&
    latitude <= 90
  );
}

function intersects(left: ProjectedMapPin, right: ProjectedMapPin): boolean {
  return !(
    left.x + left.width / 2 < right.x - right.width / 2 ||
    left.x - left.width / 2 > right.x + right.width / 2 ||
    left.y + left.height / 2 < right.y - right.height / 2 ||
    left.y - left.height / 2 > right.y + right.height / 2
  );
}

/**
 * Pin size, as a share of full size, at a zoom level: `minSize` at zoom 1,
 * growing on a log scale to full size at `maxScale`.
 */
export function resolvePinSize(
  scale: number,
  maxScale: number,
  minSize: number,
): number {
  const min = Math.min(1, Math.max(0.05, minSize));
  if (min >= 1 || maxScale <= 1) return 1;
  const progress = Math.log(Math.max(1, scale)) / Math.log(maxScale);
  return Math.min(1, min + (1 - min) * progress);
}

/**
 * Projects the pins into map coordinates and drops the ones whose marker
 * (and caption, when captions show) would overlap a higher-priority pin.
 * With `keepOverlapping`, no pin is dropped: an overlapping pin keeps its
 * marker and hides its caption. `mapScale` is the number of screen pixels
 * per map unit, so overlaps are judged at the rendered size.
 */
export function projectMapPins(
  pins: readonly MapPin[],
  projection: GeoProjection,
  mapScale: number,
  {
    size = 1,
    captions = true,
    keepOverlapping = false,
  }: { size?: number; captions?: boolean; keepOverlapping?: boolean } = {},
): ProjectedMapPin[] {
  return pins
    .map((pin, index): ProjectedMapPin | undefined => {
      if (!isValidCoordinate(pin.coordinates)) return undefined;

      const point = projection([...pin.coordinates]);
      if (point == null) return undefined;

      const markerScale = size / mapScale;
      const width =
        (captions
          ? PIN_SIZE +
            LABEL_OFFSET +
            pin.caption.length * AVERAGE_CHARACTER_WIDTH
          : PIN_SIZE) * markerScale;
      const height =
        (captions ? Math.max(PIN_SIZE, LABEL_HEIGHT) : PIN_SIZE) * markerScale;

      return {
        pin,
        x: point[0],
        y: point[1],
        width,
        height,
        priority: pin.priority ?? pins.length - index,
        showCaption: captions,
      };
    })
    .filter((pin): pin is ProjectedMapPin => Boolean(pin))
    .sort((left, right) => right.priority - left.priority)
    .reduce<ProjectedMapPin[]>((accepted, pin) => {
      // Without captions, only the markers are compared.
      if (!captions) {
        if (
          keepOverlapping ||
          !accepted.some((acceptedPin) => intersects(acceptedPin, pin))
        )
          accepted.push(pin);
        return accepted;
      }
      const overlaps = accepted.some(
        (acceptedPin) =>
          acceptedPin.showCaption && intersects(acceptedPin, pin),
      );
      // KeepOverlapping: keep the pin and hide only its caption.
      if (overlaps && keepOverlapping)
        accepted.push({ ...pin, showCaption: false });
      else if (!overlaps) accepted.push(pin);
      return accepted;
    }, []);
}
