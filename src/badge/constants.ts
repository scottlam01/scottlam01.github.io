// "Art pixel" in this folder means one pixel of the badge drawings. The badge is shown at a whole
// number of screen pixels for each of them, so the pixel art stays crisp.

export const CARD_WIDTH = 104;
export const CARD_HEIGHT = 148;
export const CARD_THICKNESS = 1.6;

/** The hole at the top of the card that the clip goes through. */
export const SLOT = { left: 42, top: 6, width: 20, height: 5 };

// The clip, and how many of its lowest rows reach over the card
export const CLIP_WIDTH = 18;
export const CLIP_HEIGHT = 30;
const CLIP_OVERLAP = 10;
export const CLIP_ABOVE_CARD = CLIP_HEIGHT - CLIP_OVERLAP;

// The repeating piece of the strap
export const STRAP_TILE_WIDTH = 12;
export const STRAP_TILE_HEIGHT = 6;

/** Extra room on each side of the card for the glints on its edge. */
export const GLINT_MARGIN = 52;
