// "Art pixel" in this folder means one pixel of the badge drawings. The badge is shown at a whole
// number of screen pixels for each of them, so the pixel art stays crisp.

/** The width of the card. */
export const CARD_WIDTH = 104;
/** The height of the card. */
export const CARD_HEIGHT = 148;
/** How thick the card looks from the side. */
export const CARD_THICKNESS = 1.6;

/** The hole at the top of the card that the clip goes through. */
export const SLOT = { left: 42, top: 6, width: 20, height: 5 };

/** The width of the clip. */
export const CLIP_WIDTH = 18;
/** The height of the clip, with the rows that reach over the card. */
export const CLIP_HEIGHT = 30;

// How many of the lowest rows of the clip reach over the card
const CLIP_OVERLAP = 10;
/** How much of the clip shows above the card. */
export const CLIP_ABOVE_CARD: number = CLIP_HEIGHT - CLIP_OVERLAP;

/** The width of the repeating piece of the strap. */
export const STRAP_TILE_WIDTH = 12;
/** The height of the repeating piece of the strap. */
export const STRAP_TILE_HEIGHT = 6;

/** Extra room on each side of the card for the glints on its edge. */
export const GLINT_MARGIN = 52;
