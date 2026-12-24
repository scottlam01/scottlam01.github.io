// The usual 4 by 4 order for mixing two colors with a dot pattern
const DITHER_SIZE = 4;
const DITHER_ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The place of a pixel in the dot pattern, from 0 to 15. */
export function getDitherOrder(x: number, y: number): number {
  return DITHER_ORDER[(y % DITHER_SIZE) * DITHER_SIZE + (x % DITHER_SIZE)];
}
