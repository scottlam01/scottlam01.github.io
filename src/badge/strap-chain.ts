import type { Swing } from './swing';
import {
  CARD_MOBILITY,
  CARD_POINT,
  CLIP_MOBILITY,
  CLIP_POINT,
  SPRING_STRENGTH,
  STEP_SECONDS,
} from './swing';

// The strap never gets longer than this many times its own length
const LONGEST_STRETCH = 1.22;

// How much of each step's correction the stretch gives away
const BADGE_MASS = 1 / CLIP_MOBILITY + 1 / CARD_MOBILITY;
const STRAP_GIVE = 1 / (BADGE_MASS * SPRING_STRENGTH) / STEP_SECONDS ** 2;

// The strap is a bit stiff, so it curves instead of folding
const STRAP_STIFFNESS = 0.06;

// The point that the card hangs from: the top of the strap, or the spot in the hand
function getHangingPoint({ strapGrip }: Swing): number {
  return strapGrip ? strapGrip.pointIndex : 0;
}

// How long the strap is below the point that the card hangs from
function getHangingLength(swing: Swing): number {
  if (swing.strapGrip) {
    return (CLIP_POINT - swing.strapGrip.pointIndex) * swing.pieceLength;
  }
  return swing.strapLength + swing.slack;
}

/** Pulls the clip back when the strap is longer than it should be. */
export function tightenStrap(swing: Swing, isFirstPass: boolean): void {
  const { x, y } = swing;
  const hangingPoint = getHangingPoint(swing);
  const length = getHangingLength(swing);
  const fromTopX = x[CLIP_POINT] - x[hangingPoint];
  const fromTopY = y[CLIP_POINT] - y[hangingPoint];
  const distance = Math.hypot(fromTopX, fromTopY) || 1;
  if (distance <= length) {
    return;
  }

  // It springs back softly once in every step, but it never stretches past its limit
  let correction = Math.max(0, distance - length * LONGEST_STRETCH);
  if (isFirstPass) {
    const softCorrection = (distance - length) * (CLIP_MOBILITY / (CLIP_MOBILITY + STRAP_GIVE));
    correction = Math.max(correction, softCorrection);
  }
  x[CLIP_POINT] -= (fromTopX * correction) / distance;
  y[CLIP_POINT] -= (fromTopY * correction) / distance;
}

/** Keeps the card at the same distance from its clip. */
export function straightenRod({ x, y, rodLength }: Swing): void {
  const rodX = x[CARD_POINT] - x[CLIP_POINT];
  const rodY = y[CARD_POINT] - y[CLIP_POINT];
  const distance = Math.hypot(rodX, rodY) || 1;

  // The lighter clip moves more than the heavy card
  const correction = (distance - rodLength) / distance / (CLIP_MOBILITY + CARD_MOBILITY);
  x[CLIP_POINT] += rodX * correction * CLIP_MOBILITY;
  y[CLIP_POINT] += rodY * correction * CLIP_MOBILITY;
  x[CARD_POINT] -= rodX * correction * CARD_MOBILITY;
  y[CARD_POINT] -= rodY * correction * CARD_MOBILITY;
}

/** Spreads the strap points evenly between the top, the hand and the clip. */
export function spaceStrapPoints(swing: Swing): void {
  const { x, y, strapGrip, pieceLength } = swing;
  const hangingPoint = getHangingPoint(swing);

  // Below the hanging point the pieces grow along when the strap is stretched
  const length = getHangingLength(swing);
  const distance = Math.hypot(
    x[CLIP_POINT] - x[hangingPoint],
    y[CLIP_POINT] - y[hangingPoint],
  );
  const lowerPiece = Math.max(length, distance) / (CLIP_POINT - hangingPoint);

  // Above a hand they reach at least from the top to the hand
  let upperPiece = pieceLength;
  if (strapGrip) {
    const lengthAboveHand = Math.hypot(strapGrip.x - x[0], strapGrip.y - y[0]);
    upperPiece = Math.max(pieceLength, lengthAboveHand / hangingPoint);
  }

  for (let i = 0; i < CLIP_POINT; i++) {
    // The top, the hand and the clip stay where they are. The strap follows them.
    const isFixed = i === 0 || i === hangingPoint;
    const isNextFixed = i + 1 === CLIP_POINT || i + 1 === hangingPoint;
    const freeCount = (isFixed ? 0 : 1) + (isNextFixed ? 0 : 1);
    if (freeCount === 0) {
      continue;
    }

    // Move the free ends towards each other or apart
    const pieceX = x[i + 1] - x[i];
    const pieceY = y[i + 1] - y[i];
    const currentLength = Math.hypot(pieceX, pieceY) || 1;
    const wantedLength = i < hangingPoint ? upperPiece : lowerPiece;
    const correction = (currentLength - wantedLength) / currentLength / freeCount;
    if (!isFixed) {
      x[i] += pieceX * correction;
      y[i] += pieceY * correction;
    }
    if (!isNextFixed) {
      x[i + 1] -= pieceX * correction;
      y[i + 1] -= pieceY * correction;
    }
  }
}

/** Moves each strap point a little towards the middle of its neighbors. */
export function smoothStrap(swing: Swing): void {
  const { x, y } = swing;
  const hangingPoint = getHangingPoint(swing);
  for (let i = 1; i < CLIP_POINT; i++) {
    if (i !== hangingPoint) {
      x[i] += ((x[i - 1] + x[i + 1]) / 2 - x[i]) * STRAP_STIFFNESS;
      y[i] += ((y[i - 1] + y[i + 1]) / 2 - y[i]) * STRAP_STIFFNESS;
    }
  }
}
