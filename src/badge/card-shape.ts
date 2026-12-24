import { CARD_HEIGHT, CARD_WIDTH, SLOT } from './constants';
import {
  DARK_PURPLE,
  GOLD,
  INK,
  PAPER,
  PAPER_LIGHT_EDGE,
  PAPER_LOW_EDGE,
  PAPER_SIDE_EDGE,
  PURPLE,
  STEEL,
} from './colors';
import { fillBox } from './pixel-art';

// Pixels this close to a corner, counted along both edges together, are cut off
const CORNER_CUT = 2;

/** Tells whether a pixel is part of the card, so not in the slot or a cut corner. */
export function isOnCard(x: number, y: number): boolean {
  // Count from the nearest edges. Outside the card this is below 0.
  const fromSide = Math.min(x, CARD_WIDTH - 1 - x);
  const fromEnd = Math.min(y, CARD_HEIGHT - 1 - y);
  if (fromSide < 0 || fromEnd < 0 || fromSide + fromEnd < CORNER_CUT) {
    return false;
  }
  return !isInSlot(x, y);
}

/** Tells whether a pixel lies in the hole for the clip. */
export function isInSlot(x: number, y: number): boolean {
  const isInColumns = x >= SLOT.left && x < SLOT.left + SLOT.width;
  const isInRows = y >= SLOT.top && y < SLOT.top + SLOT.height;
  return isInColumns && isInRows;
}

/** Draws the empty card: cream paper, a purple header, and a purple band along the bottom. */
export function drawBlankCard(context: CanvasRenderingContext2D, headerHeight: number): void {
  fillBox(context, 0, 0, CARD_WIDTH, CARD_HEIGHT, PAPER);

  // The header with its gold trim
  fillBox(context, 2, 2, CARD_WIDTH - 4, headerHeight, PURPLE);
  fillBox(context, 2, 2 + headerHeight, CARD_WIDTH - 4, 2, GOLD);

  // The bottom band with its gold trim
  fillBox(context, 2, CARD_HEIGHT - 7, CARD_WIDTH - 4, 1, GOLD);
  fillBox(context, 2, CARD_HEIGHT - 6, CARD_WIDTH - 4, 4, PURPLE);

  drawRim(context);
  drawSlotRing(context);
  cutOut(context);
}

// A dark line around the card, and a bevel inside it that is bright on top and dim below
function drawRim(context: CanvasRenderingContext2D) {
  const right = CARD_WIDTH - 1;
  const bottom = CARD_HEIGHT - 1;

  // The outer line
  fillBox(context, 0, 0, CARD_WIDTH, 1, INK);
  fillBox(context, 0, bottom, CARD_WIDTH, 1, INK);
  fillBox(context, 0, 0, 1, CARD_HEIGHT, INK);
  fillBox(context, right, 0, 1, CARD_HEIGHT, INK);

  // The bevel
  fillBox(context, 1, 1, CARD_WIDTH - 2, 1, PAPER_LIGHT_EDGE);
  fillBox(context, 1, 1, 1, CARD_HEIGHT - 2, PAPER_SIDE_EDGE);
  fillBox(context, right - 1, 1, 1, CARD_HEIGHT - 2, PAPER_SIDE_EDGE);
  fillBox(context, 1, bottom - 1, CARD_WIDTH - 2, 1, PAPER_LOW_EDGE);

  // Step the line and the bevel around each corner. The directions point into the card.
  for (const [cornerX, directionX] of [[0, 1], [right, -1]]) {
    for (const [cornerY, directionY] of [[0, 1], [bottom, -1]]) {
      const bevelColor = cornerY === 0 ? PAPER_LIGHT_EDGE : PAPER_LOW_EDGE;
      fillBox(context, cornerX + directionX, cornerY + directionY, 1, 1, INK);
      fillBox(context, cornerX + directionX * 2, cornerY + directionY, 1, 1, INK);
      fillBox(context, cornerX + directionX, cornerY + directionY * 2, 1, 1, INK);
      fillBox(context, cornerX + directionX * 2, cornerY + directionY * 2, 1, 1, bevelColor);
    }
  }
}

// The metal ring around the slot
function drawSlotRing(context: CanvasRenderingContext2D) {
  const { left, top, width, height } = SLOT;

  // The dark outline, with corners stepped in by two pixels
  fillBox(context, left - 1, top - 3, width + 2, height + 6, DARK_PURPLE);
  fillBox(context, left - 2, top - 2, width + 4, height + 4, DARK_PURPLE);
  fillBox(context, left - 3, top - 1, width + 6, height + 2, DARK_PURPLE);

  // The steel, with corners stepped in by one pixel, and a bright line along its top
  fillBox(context, left - 1, top - 2, width + 2, height + 4, STEEL);
  fillBox(context, left - 2, top - 1, width + 4, height + 2, STEEL);
  fillBox(context, left - 1, top - 2, width + 2, 1, PAPER);
}

// Makes the slot and the cut corners see-through
function cutOut(context: CanvasRenderingContext2D) {
  for (let y = 0; y < CARD_HEIGHT; y++) {
    for (let x = 0; x < CARD_WIDTH; x++) {
      if (!isOnCard(x, y)) {
        context.clearRect(x, y, 1, 1);
      }
    }
  }
}
