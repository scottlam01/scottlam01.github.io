import { NOISE_SIZE } from './noise-picture';

/**
 * Tells how bright the streaks of the beam are at a place, from 0 to 1. The beam shader in
 * shaders.ts does the same sum, so the light on the character matches the beam behind him.
 *
 * @param across From -1 at the left side of the beam to 1 at its right side.
 * @param up How far above the feet of the character, in half beam widths.
 */
export function getStreak(noise: Uint8Array, across: number, up: number, time: number): number {
  const wide = lookUp(noise, across * 0.22, up * 0.05 + time * 0.022);
  const fine = lookUp(noise, across * 0.9 + 0.4, up * 0.07 + time * 0.045);
  const share = Math.max(0, Math.min(1, (wide * 0.45 + fine * 0.55 - 0.3) / 0.5));
  return share * share * (3 - 2 * share);
}

// Blends the four pixels around a place. The picture repeats, and is 1 wide and 1 tall.
function lookUp(noise: Uint8Array, x: number, y: number): number {
  const pixelX = x * NOISE_SIZE - 0.5;
  const pixelY = y * NOISE_SIZE - 0.5;
  const left = Math.floor(pixelX);
  const top = Math.floor(pixelY);
  const shareX = pixelX - left;
  const shareY = pixelY - top;
  const upper = getPixel(noise, left, top) * (1 - shareX) + getPixel(noise, left + 1, top) * shareX;
  const lower =
    getPixel(noise, left, top + 1) * (1 - shareX) + getPixel(noise, left + 1, top + 1) * shareX;
  return (upper * (1 - shareY) + lower * shareY) / 255;
}

function getPixel(noise: Uint8Array, x: number, y: number): number {
  const column = ((x % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;
  const row = ((y % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;
  return noise[row * NOISE_SIZE + column];
}
