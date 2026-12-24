// The band of light and the star glint are adapted from pixelfx
// (https://github.com/patch-gg/pixelfx). Its MIT license is in the LICENSE file next to this one.

import { getDitherOrder } from '../dither';
import { fillBox } from '../pixel-art';

/** How far from its middle the band can still light a pixel. */
export const BAND_REACH = 28;

/**
 * How bright a band of light is on a pixel, from 0 for none to 4 in the middle.
 * `distance` is how far the pixel is from the middle of the band. It is above 0 on the side with
 * the second streak.
 */
export function getBandLight(distance: number, x: number, y: number): number {
  // Two solid steps in the middle
  const fromMiddle = Math.abs(distance);
  if (fromMiddle < 3.5) {
    return 4;
  }
  if (fromMiddle < 8) {
    return 3;
  }

  // Then three dotted steps, with fewer and fewer pixels
  const dots = getDitherOrder(x, y);
  if (fromMiddle < 12) {
    return dots < 12 ? 2 : 0;
  }
  if (fromMiddle < 16) {
    return dots < 8 ? 1 : 0;
  }
  if (fromMiddle < 20) {
    return dots < 4 ? 1 : 0;
  }

  // A thin second streak follows the band
  return distance > 25 && distance < 28 ? 2 : 0;
}

/** Draws a star with four points. An arm length of 0 gives a single pixel. */
export function drawGlint(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  armLength: number,
  colors: { middle: string; arm: string; tip: string },
): void {
  // The arms, with a darker last pixel when they are long enough
  for (let distance = 1; distance <= armLength; distance++) {
    const color = distance === armLength && armLength > 1 ? colors.tip : colors.arm;
    fillBox(context, x + distance, y, 1, 1, color);
    fillBox(context, x - distance, y, 1, 1, color);
    fillBox(context, x, y + distance, 1, 1, color);
    fillBox(context, x, y - distance, 1, 1, color);
  }

  // The bright middle
  fillBox(context, x, y, 1, 1, armLength > 0 ? colors.middle : colors.arm);
}
