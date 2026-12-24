import { getFollowShare, limit } from './math';
import type { Point, Swing } from './swing';
import {
  CARD_MOBILITY,
  CARD_POINT,
  CLIP_MOBILITY,
  CLIP_POINT,
  getCardAngle,
  GRAVITY,
  STEP_SECONDS,
} from './swing';

// How tightly the badge follows the hand
const HAND_PULL = 30;
const CARD_PULL = 2 * Math.PI * HAND_PULL * 0.28;
const CARD_PULL_DAMPING = 1.8;
const CARD_PULL_LIMIT = 14000;
const STRAP_PULL = HAND_PULL * 1.1;
const SLACK_RETURN = HAND_PULL * 0.25 + 2;

// The badge flies on a bit faster than the hand that threw it
const THROW_BOOST = 1.3;

// A held strap can't be pulled lower than this share of the container
const LOWEST_STRAP_GRIP = 0.8;

/** Takes hold of the card at a spot. */
export function grabCard(swing: Swing, hand: Point): void {
  // Remember the spot relative to the card, so that it stays under the hand while the card turns
  const angle = getCardAngle(swing);
  const fromClipX = hand.x - swing.x[CLIP_POINT];
  const fromClipY = hand.y - swing.y[CLIP_POINT];
  swing.cardGrip = {
    hand,
    along: (fromClipX * Math.sin(angle) + fromClipY * Math.cos(angle)) / swing.rodLength,
    across: (fromClipX * Math.cos(angle) - fromClipY * Math.sin(angle)) / swing.rodLength,
  };
}

/** Takes hold of the strap at the point nearest to the hand. */
export function grabStrap(swing: Swing, hand: Point): void {
  // The clip and the top of the strap can't be held
  let pointIndex = 2;
  let shortestDistance = Infinity;
  for (let i = 2; i < CLIP_POINT; i++) {
    const distance = Math.hypot(swing.x[i] - hand.x, swing.y[i] - hand.y);
    if (distance < shortestDistance) {
      shortestDistance = distance;
      pointIndex = i;
    }
  }

  const x = swing.x[pointIndex];
  const y = swing.y[pointIndex];
  swing.strapGrip = { hand, pointIndex, offsetX: x - hand.x, offsetY: y - hand.y, x, y };
}

/** Moves the hand that holds the badge. */
export function moveHand(swing: Swing, hand: Point): void {
  if (swing.cardGrip) {
    swing.cardGrip.hand = hand;
  }
  if (swing.strapGrip) {
    swing.strapGrip.hand = hand;
  }
}

/** Lets go of the badge. */
export function letGo(swing: Swing): void {
  swing.cardGrip = null;
  swing.strapGrip = null;
}

/** Lets go of the card and gives it some extra speed. */
export function throwCard(swing: Swing): void {
  letGo(swing);
  for (const i of [CLIP_POINT, CARD_POINT]) {
    swing.speedX[i] *= THROW_BOOST;
    swing.speedY[i] *= THROW_BOOST;
  }
}

/** Moves the held strap point to the hand, and slides more strap in from above if needed. */
export function followHandWithStrap(swing: Swing): void {
  const { x, y, size, strapGrip: grip } = swing;
  if (!grip) {
    swing.slack *= Math.exp(-STEP_SECONDS * SLACK_RETURN);
    return;
  }

  const share = getFollowShare(STRAP_PULL, STEP_SECONDS);
  const targetX = limit(grip.hand.x + grip.offsetX, 0, size.width);
  const targetY = limit(grip.hand.y + grip.offsetY, 0, size.height * LOWEST_STRAP_GRIP);
  grip.x += (targetX - grip.x) * share;
  grip.y += (targetY - grip.y) * share;

  const lengthAboveHand = Math.hypot(grip.x - x[0], grip.y - y[0]);
  const lengthBelowHand = (CLIP_POINT - grip.pointIndex) * swing.pieceLength;
  swing.slack = Math.max(0, lengthAboveHand + lengthBelowHand - swing.strapLength);
}

/** Pulls the held spot of the card to the hand with a soft spring. */
export function pullCardToHand(swing: Swing): void {
  const { x, y, speedX, speedY, size, cardGrip } = swing;
  if (!cardGrip) {
    return;
  }

  // Where the held spot is, and how fast it moves
  const { along, across } = cardGrip;
  const rodX = x[CARD_POINT] - x[CLIP_POINT];
  const rodY = y[CARD_POINT] - y[CLIP_POINT];
  const spotX = x[CLIP_POINT] + along * rodX + across * rodY;
  const spotY = y[CLIP_POINT] + along * rodY - across * rodX;
  const ownSpeedX = speedX[CARD_POINT] - speedX[CLIP_POINT];
  const ownSpeedY = speedY[CARD_POINT] - speedY[CLIP_POINT];
  const spotSpeedX = speedX[CLIP_POINT] + along * ownSpeedX + across * ownSpeedY;
  const spotSpeedY = speedY[CLIP_POINT] + along * ownSpeedY - across * ownSpeedX;

  // The force of the spring. It also carries the weight of the card.
  const targetX = limit(cardGrip.hand.x, 0, size.width);
  const targetY = limit(cardGrip.hand.y, 0, size.height);
  const damping = CARD_PULL_DAMPING * CARD_PULL;
  let forceX = CARD_PULL ** 2 * (targetX - spotX) - damping * spotSpeedX;
  let forceY = CARD_PULL ** 2 * (targetY - spotY) - damping * spotSpeedY;
  forceY -= GRAVITY * size.scale;

  // Don't let a fast hand tear the card away
  const force = Math.hypot(forceX, forceY);
  const strongest = CARD_PULL_LIMIT * size.scale;
  if (force > strongest) {
    forceX *= strongest / force;
    forceY *= strongest / force;
  }

  // Share it between the clip and the card, depending on which one is closer to the hand
  const clipShare = 1 - along;
  const spotMobility =
    CLIP_MOBILITY * (clipShare ** 2 + across ** 2) + CARD_MOBILITY * (along ** 2 + across ** 2);
  const pushX = (forceX * STEP_SECONDS) / spotMobility;
  const pushY = (forceY * STEP_SECONDS) / spotMobility;
  speedX[CLIP_POINT] += CLIP_MOBILITY * (clipShare * pushX + across * pushY);
  speedY[CLIP_POINT] += CLIP_MOBILITY * (clipShare * pushY - across * pushX);
  speedX[CARD_POINT] += CARD_MOBILITY * (along * pushX - across * pushY);
  speedY[CARD_POINT] += CARD_MOBILITY * (along * pushY + across * pushX);
}
