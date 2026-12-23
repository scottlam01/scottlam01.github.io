/** Packs a color into one number, in the byte order that canvas image data uses. */
export function packColor(red: number, green: number, blue: number): number {
  return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
}

/** Splits a packed color back into its red, green and blue parts. */
export function unpackColor(color: number): [red: number, green: number, blue: number] {
  return [color & 255, (color >> 8) & 255, (color >> 16) & 255];
}

/** Tells whether a packed color shows at all. */
export function isVisible(color: number): boolean {
  return color >>> 24 !== 0;
}

// Pixel colors, packed
export const CLEAR = 0;
export const BLACK = packColor(7, 6, 10);
export const PURPLE = packColor(139, 92, 246);
export const DEEP_PURPLE = packColor(76, 48, 140);
export const PALE_PURPLE = packColor(221, 208, 255);
export const GOLD = packColor(255, 214, 110);
export const CREAM = packColor(255, 243, 207);
export const WHITE = packColor(255, 255, 255);

// Colors for the smooth layers
export const GLOW_GOLD = '#e5b544';
export const SHADOW_COLOR = '#05030c';
export const DUST_COLOR = '#fff3cf';
