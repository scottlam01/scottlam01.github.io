import { mix } from './math';

/** The red, green and blue parts of a color, from 0 to 255. */
export type Color = readonly [red: number, green: number, blue: number];

/** Packs a color into one number, in the byte order that canvas image data uses. */
export function packColor(red: number, green: number, blue: number): number {
  return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
}

/** Splits a packed color back into its red, green and blue parts. */
export function unpackColor(color: number): [red: number, green: number, blue: number] {
  return [color & 255, (color >> 8) & 255, (color >> 16) & 255];
}

/** Mixes two colors. A share of 0 gives the first one, and 1 the second. */
export function mixColors(first: Color, second: Color, share: number): Color {
  const [red, green, blue] = first.map((part, i) => mix(part, second[i], share));
  return [red, green, blue];
}

/** Tells whether a packed color shows at all. */
export function isVisible(color: number): boolean {
  return color >>> 24 !== 0;
}

// Pixel colors, packed
export const CLEAR = 0;
export const BLACK: number = packColor(7, 6, 10);
export const BLACK_WINE: number = packColor(13, 4, 9);
export const DEEP_WINE: number = packColor(124, 35, 64);
export const BRIGHT_WINE: number = packColor(217, 74, 110);
export const PALE_WINE: number = packColor(255, 211, 218);
export const DARK_GOLD: number = packColor(107, 79, 20);
export const STAGE_GOLD: number = packColor(201, 150, 42);
export const PALE_GOLD: number = packColor(247, 220, 148);
export const GOLD: number = packColor(255, 214, 110);
export const CREAM: number = packColor(255, 243, 207);

// Colors for the smooth layers
export const GLOW_GOLD = '#e5b544';
export const SHADOW_COLOR = '#05030c';
export const DUST_COLOR = '#fff3cf';

// The sparks, streaks and twinkles of the snap
export const SPARK_COLORS = {
  white: '#fff',
  cream: '#fff3cf',
  gold: '#ffd66e',
  deepGold: '#e5b544',
  paleWine: '#ffd3da',
};
