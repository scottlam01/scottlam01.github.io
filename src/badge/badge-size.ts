import { CARD_HEIGHT, CARD_WIDTH, CLIP_ABOVE_CARD } from './constants';

const LARGEST_SCALE = 3;
const SHARPEST_PIXEL_RATIO = 2;

// Free space around the badge when choosing its scale, in screen pixels and in art pixels
const SIDE_SPACE = 32;
const END_SPACE = 24;
const STRAP_SPACE = 8;

// Where the card hangs at rest, in art pixels: how far its bottom edge is below the center of
// the container plus half a card, and how close it may come to the bottom
const REST_DROP = 26;
const REST_BOTTOM_SPACE = 8;

// The strap starts this far above the container, out of view
const STRAP_START = 46;

/** The size of the container, and where the badge hangs in it. Everything is in CSS pixels. */
export interface BadgeSize {
  width: number;
  height: number;
  /** How many CSS pixels one art pixel covers. Always a whole number. */
  scale: number;
  /** How many canvas pixels one CSS pixel has. */
  pixelRatio: number;
  /** The middle column, where the strap and the badge hang. */
  middleX: number;
  strapTop: number;
  /** Where the strap ends and the clip starts when the badge hangs still. */
  clipTop: number;
}

/** The pixel ratio of the screen. It stops at 2, because more costs time and is hard to see. */
export function getPixelRatio(): number {
  return Math.min(SHARPEST_PIXEL_RATIO, window.devicePixelRatio);
}

/** Works out the scale and the place of the badge for a container. */
export function createBadgeSize(width: number, height: number): BadgeSize {
  // The largest whole scale that fits both ways
  const fitsHeight = (height - END_SPACE) / (CARD_HEIGHT + CLIP_ABOVE_CARD + STRAP_SPACE);
  const fitsWidth = (width - SIDE_SPACE) / CARD_WIDTH;
  const wholeScale = Math.floor(Math.min(fitsHeight, fitsWidth));
  const scale = Math.max(1, Math.min(LARGEST_SCALE, wholeScale));

  // Leave a little air under the card
  const cardBottom = Math.min(
    height - REST_BOTTOM_SPACE * scale,
    height / 2 + (CARD_HEIGHT / 2 + REST_DROP) * scale,
  );

  return {
    width,
    height,
    scale,
    pixelRatio: getPixelRatio(),
    middleX: width / 2,
    strapTop: -STRAP_START * scale,
    clipTop: Math.round(cardBottom - (CARD_HEIGHT + CLIP_ABOVE_CARD) * scale),
  };
}
