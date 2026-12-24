// The colors of the card, from the palette of the site
export const PAPER = '#f3eee3';
export const PAPER_LINE = '#cfc6b4';
export const PAPER_LIGHT_EDGE = '#ffffff';
export const PAPER_SIDE_EDGE = '#ddd5c4';
export const PAPER_LOW_EDGE = '#b8ad98';
export const WHITE = '#ffffff';
export const INK = '#16131f';
export const WINE = '#7c2340';
export const STEEL = '#b0a8bd';

// The purple of the card's bands and of the strap, from light to dark
export const LIGHT_PURPLE = '#8b5cf6';
export const PURPLE = '#3b2470';
export const SHADED_PURPLE = '#2d1b57';
export const DARK_PURPLE = '#1f1538';

// The gold of the trim and the shine, from dark to bright
export const DEEP_GOLD = '#c9962a';
export const GOLD = '#e5b544';
export const WARM_GOLD = '#f0c862';
export const PALE_GOLD = '#f7dc94';
export const CREAM = '#f3eee3';

/** The near black of the page, as red, green and blue. Shadows are see-through layers of it. */
const SHADOW_PARTS = '7, 6, 10';

/** A shadow color with an opacity from 0 to 1. */
export function getShadowColor(opacity: number): string {
  return `rgba(${SHADOW_PARTS}, ${opacity})`;
}
