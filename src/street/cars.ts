import type { StreetLines } from './street-lines';

// Lengths are in pixels of the street, and the speed is in pixels in each second
const SPEED = 150;
const HALF_CAR = 96;
const WHEEL_RADIUS = 15;

// The headlights shine ahead, so a car starts this far outside
const LIGHT_LENGTH = 160;

// The cars, from the far lane to the near one. "drawing" is the row in the picture, and "lane" is
// how many of his pixels the wheels are below the shops. A car comes every "wait" seconds, for the
// first time at "start".
const CARS = [
  { drawing: 1, direction: -1, lane: 7, start: 20, wait: 23 },
  { drawing: 0, direction: 1, lane: 13.5, start: 29, wait: 31 },
];

/** How many cars drive on the road. */
export const CAR_COUNT = CARS.length;

/** Where the cars drive. */
export interface CarPlaces {
  /**
   * Four numbers for each car: the place of the wheels on the road, in pixels of the street from
   * the middle and from where the shops stand, then -1 or 1 for the direction, and the row in the
   * picture.
   */
  places: number[];
  /** How far the wheels of each car have turned. */
  turns: number[];
}

/**
 * Tells where the cars drive at this time, in seconds. `camera` is how far the mouse moves the eye,
 * in pixels of the street.
 */
export function getCars(lines: StreetLines, time: number, camera: number): CarPlaces {
  const { width, middleX, pixelSize, characterPixel, wallBelowHorizon, feetBelowHorizon } = lines;
  const edge = Math.max(middleX, width - middleX) / pixelSize + HALF_CAR + LIGHT_LENGTH;

  const places: number[] = [];
  const turns: number[] = [];
  for (const { drawing, direction, lane, start, wait } of CARS) {
    const sinceStart = time - start;
    const driven = (sinceStart - Math.floor(sinceStart / wait) * wait) * SPEED;
    const wheels = lane * characterPixel;
    const nearness = (wheels + wallBelowHorizon) / feetBelowHorizon;
    const x = direction * (driven - edge) - camera * (1 - nearness);
    places.push(Math.round(x), Math.round(wheels / pixelSize), direction, drawing);
    turns.push(driven / WHEEL_RADIUS);
  }
  return { places, turns };
}
