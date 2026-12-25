// The cards stand on the wall of an unseen cylinder and climb it like a spiral staircase, from the
// first project at the bottom to the last one at the top. Lengths are counted in card heights, and
// places in cards: place 0 is the front, and 1 is the next card, which waits higher up on the left.

/** How wide a card is for its height. */
export const CARD_ASPECT: number = 16 / 9;

/** How round the corners of a card are, in card heights. */
export const CORNER = 0.055;

/** How far around the cylinder one card reaches, in radians. */
export const CARD_ANGLE = 0.8;

/** The angle from one card to the next, in radians. */
export const STEP_ANGLE = 2.1;

/** How much higher each next card stands. */
export const STEP_HEIGHT = 1.3;

/** The distance from the middle of the cylinder to the cards. */
export const RADIUS: number = CARD_ASPECT / CARD_ANGLE;

/** How far the eye is from the front card. Closer makes the near and far cards differ more. */
export const EYE_DISTANCE = 2.7;

/** How far the eye looks down on the spiral, in radians. */
export const TILT = 0.3;

/** The same for the front card. Less tilt keeps its bottom corners from pulling in. */
export const FRONT_TILT = 0.12;

/** How far the top of a card at the back leans to the right. The front card stands straight. */
export const LEAN = 0.5;

/** How wide the front card looks, because its sides bend away. */
export const FRONT_WIDTH: number = getFrontWidth();

/** A spot on the screen, in card heights from the middle of the front card. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Finds where a spot on a card shows on the screen. The vertex shader does the same sum.
 *
 * @param place - The place of the card, where 0 is the front.
 * @param across - From 0 at the left edge of the front card to 1 at its right edge.
 * @param down - From 0 at the top edge to 1 at the bottom edge.
 */
export function projectCardSpot(place: number, across: number, down: number): ScreenPoint {
  const middleAngle = -place * STEP_ANGLE;
  const turned = getTurnedPart(middleAngle);
  const angle = middleAngle + (across - 0.5) * CARD_ANGLE;
  const height = place * STEP_HEIGHT + 0.5 - down;
  const x = Math.sin(angle) * RADIUS + (0.5 - down) * LEAN * turned;
  const tilt = FRONT_TILT + (TILT - FRONT_TILT) * turned;
  const toEye = Math.cos(angle) * RADIUS - RADIUS;

  // Tip the cylinder toward the eye, around the middle of the front card
  const y = height * Math.cos(tilt) - toEye * Math.sin(tilt);
  const depth = -(height * Math.sin(tilt) + toEye * Math.cos(tilt));

  // Things farther away look smaller
  const scale = EYE_DISTANCE / (EYE_DISTANCE + depth);
  return { x: x * scale, y: y * scale };
}

// Goes from 0 at the front to 1 at the back of the cylinder. A card leans and tilts more with it.
function getTurnedPart(middleAngle: number): number {
  const part = Math.max(0, Math.min(1, (1 - Math.cos(middleAngle)) / 2));
  return part * part * (3 - 2 * part);
}

// The front card is widest at half its height
function getFrontWidth(): number {
  return projectCardSpot(0, 1, 0.5).x * 2;
}
