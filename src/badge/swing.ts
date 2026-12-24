import type { BadgeSize } from './badge-size';
import { CARD_HEIGHT, CLIP_ABOVE_CARD } from './constants';

// The strap is a chain of points. The last strap point sits at the top of the clip, and one more
// point inside the card makes the card swing.
/** The number of the strap point at the top of the clip. */
export const CLIP_POINT = 11;
/** The number of the point inside the card. */
export const CARD_POINT = 12;
/** How many points the chain has. */
export const POINT_COUNT = 13;

// Where the point inside the card is, as a share of the card's height
const CARD_POINT_DEPTH = 0.68;

// How easily the points move: strap points are light with a value of 1, and the card is heavy
/** How easily the clip moves. */
export const CLIP_MOBILITY = 0.12;
/** How easily the card moves. */
export const CARD_MOBILITY = 0.05;

/** The length of one step in seconds. Small steps keep the swinging stable. */
export const STEP_SECONDS: number = 1 / 480;

/** How the badge falls, in art pixels per second squared. */
export const GRAVITY = 3600;

// The strap stretches like a spring that bounces this many times a second
const STRAP_BOUNCES = 3.1;

/** How strongly the strap pulls back when it is stretched. */
export const SPRING_STRENGTH: number = (2 * Math.PI * STRAP_BOUNCES) ** 2;

/** A place in the container, in CSS pixels. */
export interface Point {
  x: number;
  y: number;
}

/** The spot of the card that is in the hand, along and across the card as shares of its rod. */
export interface CardGrip {
  hand: Point;
  along: number;
  across: number;
}

/** The strap point that is in the hand. */
export interface StrapGrip {
  hand: Point;
  pointIndex: number;
  /** From the hand to the strap point when it was grabbed. */
  offsetX: number;
  offsetY: number;
  /** Where the strap point is now, on its way to the hand. */
  x: number;
  y: number;
}

/** The strap and the card as moving points. Places are in CSS pixels, and y goes down. */
export interface Swing {
  size: BadgeSize;
  x: Float64Array;
  y: Float64Array;
  speedX: Float64Array;
  speedY: Float64Array;
  oldX: Float64Array;
  oldY: Float64Array;
  /** The strap's length without any stretch, and its share for each piece of the chain. */
  strapLength: number;
  pieceLength: number;
  /** From the top of the clip to the point inside the card. */
  rodLength: number;
  /** Extra strap that was pulled in from above the container. */
  slack: number;
  cardGrip: CardGrip | null;
  strapGrip: StrapGrip | null;
  /** The time in seconds. It drives the resting sway. */
  clock: number;
}

/** Hangs the badge straight down in a container of this size. */
export function createSwing(size: BadgeSize): Swing {
  const swing: Swing = {
    size,
    x: new Float64Array(POINT_COUNT),
    y: new Float64Array(POINT_COUNT),
    speedX: new Float64Array(POINT_COUNT),
    speedY: new Float64Array(POINT_COUNT),
    oldX: new Float64Array(POINT_COUNT),
    oldY: new Float64Array(POINT_COUNT),
    strapLength: 0,
    pieceLength: 0,
    rodLength: 0,
    slack: 0,
    cardGrip: null,
    strapGrip: null,
    // Start at a random moment of the sway
    clock: Math.random() * 20,
  };
  updateLengths(swing);
  hangStill(swing);
  return swing;
}

/** Fits the swing to a new container size. */
export function resizeSwing(swing: Swing, size: BadgeSize): void {
  const oldSize = swing.size;
  swing.size = size;
  updateLengths(swing);

  // Start over with another scale, or when the old container had no size yet
  if (size.scale !== oldSize.scale || oldSize.height === 0) {
    hangStill(swing);
    return;
  }

  // Otherwise it keeps swinging, only somewhere else
  for (let i = 0; i < POINT_COUNT; i++) {
    swing.x[i] += size.middleX - oldSize.middleX;
    swing.y[i] += size.clipTop - oldSize.clipTop;
  }

  // The top of the strap stays at the same height above the container
  swing.y[0] = size.strapTop;
}

function updateLengths(swing: Swing) {
  const { scale, clipTop, strapTop } = swing.size;

  // The weight of the badge stretches the strap, so the strap itself is shorter
  const stretch = (GRAVITY * scale) / SPRING_STRENGTH;
  swing.strapLength = clipTop - strapTop - stretch;
  swing.pieceLength = swing.strapLength / CLIP_POINT;
  swing.rodLength = (CLIP_ABOVE_CARD + CARD_HEIGHT * CARD_POINT_DEPTH) * scale;
}

function hangStill(swing: Swing) {
  const { middleX, strapTop, clipTop } = swing.size;

  // Spread the strap points evenly, and hang the card below them
  for (let i = 0; i <= CLIP_POINT; i++) {
    swing.y[i] = strapTop + (i / CLIP_POINT) * (clipTop - strapTop);
  }
  swing.y[CARD_POINT] = clipTop + swing.rodLength;
  swing.x.fill(middleX);

  // Take away all movement, and let go of the badge
  swing.speedX.fill(0);
  swing.speedY.fill(0);
  swing.slack = 0;
  swing.cardGrip = null;
  swing.strapGrip = null;
}

/** The angle the card hangs at, in radians. It is 0 when it hangs straight down. */
export function getCardAngle({ x, y }: Swing): number {
  return Math.atan2(x[CARD_POINT] - x[CLIP_POINT], y[CARD_POINT] - y[CLIP_POINT]);
}

/** Turns a place in the container into art pixels on the card, measured from its middle. */
export function getPlaceOnCard(swing: Swing, place: Point): Point {
  const angle = getCardAngle(swing);
  const fromClipX = place.x - swing.x[CLIP_POINT];
  const fromClipY = place.y - swing.y[CLIP_POINT];
  const across = (fromClipX * Math.cos(angle) - fromClipY * Math.sin(angle)) / swing.size.scale;
  const along = (fromClipX * Math.sin(angle) + fromClipY * Math.cos(angle)) / swing.size.scale;
  return { x: across, y: along - CLIP_ABOVE_CARD - CARD_HEIGHT / 2 };
}


/** Tells whether the card or the strap is in the visitor's hand. */
export function isHeld(swing: Swing): boolean {
  return swing.cardGrip !== null || swing.strapGrip !== null;
}
