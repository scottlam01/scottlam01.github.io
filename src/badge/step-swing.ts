import { CARD_HEIGHT, CLIP_ABOVE_CARD } from './constants';
import { followHandWithStrap, pullCardToHand } from './grip';
import { getFollowShare, limit } from './math';
import { smoothStrap, spaceStrapPoints, straightenRod, tightenStrap } from './strap-chain';
import type { Swing } from './swing';
import {
  CARD_POINT,
  CLIP_POINT,
  getCardAngle,
  GRAVITY,
  isHeld,
  POINT_COUNT,
  STEP_SECONDS,
} from './swing';

// The strap and the card are pulled back into shape this many times in each step
const TIGHTEN_PASSES = 5;

// How quickly a swing dies down. The thin strap slows down sooner than the card.
const AIR_DRAG = 0.75;
const EXTRA_STRAP_DRAG = 2.5;

// How quickly the card stops wiggling on its clip
const JOINT_DRAG = 2.2;
const JOINT_DRAG_SHARE = 0.8;

// The resting sway: two slow waves together. The angle is in radians, and the length of the
// second wave is a share of the first one.
const SWAY_ANGLE = 0.72 * (Math.PI / 180);
/** How long one sway to the left and right takes, in seconds. */
export const SWAY_SECONDS = 3.6;
const SECOND_WAVE = { strength: 0.4, duration: 0.61 };

// The badge drifts a little towards the mouse, in radians
const MOUSE_DRIFT_ANGLE = 1.92 * (Math.PI / 180);

// Limits for wild throws: speed in art pixels per second, and the card's angle on its clip
const TOP_SPEED = 1300;
const WIDEST_ANGLE = 1.15;
const ANGLE_CORRECTION = 0.25;

// The middle of the card stays in this part of the container
const STAGE_LEFT = 0.18;
const STAGE_RIGHT = 0.82;
const STAGE_TOP = 0.6;
const STAGE_BOTTOM = 0.94;
const STRAP_IN_VIEW = 14;

/** Gives the card a push, in art pixels per second. */
export function pushCard(swing: Swing, speedX: number, speedY: number): void {
  const { scale } = swing.size;
  swing.speedX[CARD_POINT] += speedX * scale;
  swing.speedY[CARD_POINT] += speedY * scale;

  // The clip follows with less than half of it
  swing.speedX[CLIP_POINT] += speedX * scale * 0.4;
  swing.speedY[CLIP_POINT] += speedY * scale * 0.4;
}

/**
 * Moves the badge on by one step of STEP_SECONDS.
 * `mousePull` is how far the mouse is to the left or right of the card, from -1 to 1.
 */
export function stepSwing(swing: Swing, mousePull: number): void {
  const { x, y, speedX, speedY, oldX, oldY } = swing;
  swing.clock += STEP_SECONDS;

  // 1. Change the speeds: gravity, drag, and the pull of the hand
  applyGravity(swing, mousePull);
  calmCard(swing);
  followHandWithStrap(swing);
  pullCardToHand(swing);

  // 2. Move every point by its speed
  const topSpeed = TOP_SPEED * swing.size.scale;
  for (let i = 1; i < POINT_COUNT; i++) {
    const speed = Math.hypot(speedX[i], speedY[i]);
    if (speed > topSpeed) {
      speedX[i] *= topSpeed / speed;
      speedY[i] *= topSpeed / speed;
    }
    oldX[i] = x[i];
    oldY[i] = y[i];
    x[i] += speedX[i] * STEP_SECONDS;
    y[i] += speedY[i] * STEP_SECONDS;
  }
  if (swing.strapGrip) {
    x[swing.strapGrip.pointIndex] = swing.strapGrip.x;
    y[swing.strapGrip.pointIndex] = swing.strapGrip.y;
  }

  // 3. Pull the points back to the right distances. Each pass gets closer.
  for (let pass = 0; pass < TIGHTEN_PASSES; pass++) {
    tightenStrap(swing, pass === 0);
    straightenRod(swing);
    spaceStrapPoints(swing);
    smoothStrap(swing);
  }

  // 4. Keep the card on the stage, and see how fast everything really moved
  limitAngle(swing);
  keepOnStage(swing);
  for (let i = 1; i < POINT_COUNT; i++) {
    speedX[i] = (x[i] - oldX[i]) / STEP_SECONDS;
    speedY[i] = (y[i] - oldY[i]) / STEP_SECONDS;
  }
}

function applyGravity(swing: Swing, mousePull: number) {
  const { speedX, speedY, clock, size } = swing;
  const gravity = GRAVITY * size.scale;

  // The resting sway and the drift towards the mouse work like a soft wind
  let wind = 0;
  if (!isHeld(swing)) {
    const turn = (clock * 2 * Math.PI) / SWAY_SECONDS;
    const secondWave = SECOND_WAVE.strength * Math.sin(turn / SECOND_WAVE.duration);
    const sway = Math.sin(turn) + secondWave;
    wind = gravity * (SWAY_ANGLE * sway + MOUSE_DRIFT_ANGLE * mousePull);
  }

  // The thin strap loses its speed sooner than the card
  const cardKeeps = Math.exp(-AIR_DRAG * STEP_SECONDS);
  const strapKeeps = Math.exp(-(AIR_DRAG + EXTRA_STRAP_DRAG) * STEP_SECONDS);
  for (let i = 1; i < POINT_COUNT; i++) {
    const keeps = i < CLIP_POINT ? strapKeeps : cardKeeps;
    speedX[i] = (speedX[i] + wind * STEP_SECONDS) * keeps;
    speedY[i] = (speedY[i] + gravity * STEP_SECONDS) * keeps;
  }
}

// Slows down the card's own wiggle on its clip, but not the swing of the whole badge
function calmCard({ x, y, speedX, speedY, rodLength }: Swing) {
  // How fast the strap turns around its top
  const strapX = x[CLIP_POINT] - x[0];
  const strapY = y[CLIP_POINT] - y[0];
  const strapSquared = strapX * strapX + strapY * strapY || 1;
  const strapSpin = (strapX * speedY[CLIP_POINT] - strapY * speedX[CLIP_POINT]) / strapSquared;

  // How fast the card turns around its clip
  const rodX = x[CARD_POINT] - x[CLIP_POINT];
  const rodY = y[CARD_POINT] - y[CLIP_POINT];
  const ownSpeedX = speedX[CARD_POINT] - speedX[CLIP_POINT];
  const ownSpeedY = speedY[CARD_POINT] - speedY[CLIP_POINT];
  const cardSpin = (rodX * ownSpeedY - rodY * ownSpeedX) / (rodLength * rodLength);

  // Bring the two closer together
  const share = getFollowShare(JOINT_DRAG, STEP_SECONDS) * JOINT_DRAG_SHARE;
  const correction = (strapSpin - cardSpin) * share;
  speedX[CARD_POINT] -= rodY * correction * 0.75;
  speedY[CARD_POINT] += rodX * correction * 0.75;
  speedX[CLIP_POINT] += rodY * correction * 0.25;
  speedY[CLIP_POINT] -= rodX * correction * 0.25;
}

// Turns the card back when it swings too far around its clip
function limitAngle(swing: Swing) {
  const { x, y, rodLength } = swing;
  const angle = getCardAngle(swing);
  if (Math.abs(angle) > WIDEST_ANGLE) {
    const allowedAngle = Math.sign(angle) * WIDEST_ANGLE;
    const newAngle = angle + (allowedAngle - angle) * ANGLE_CORRECTION;
    x[CARD_POINT] = x[CLIP_POINT] + Math.sin(newAngle) * rodLength;
    y[CARD_POINT] = y[CLIP_POINT] + Math.cos(newAngle) * rodLength;
  }
}

function keepOnStage({ x, y, size, rodLength }: Swing) {
  const { width, height, scale } = size;

  // Find the middle of the card
  const middle = ((CLIP_ABOVE_CARD + CARD_HEIGHT / 2) * scale) / rodLength;
  const middleX = x[CLIP_POINT] + (x[CARD_POINT] - x[CLIP_POINT]) * middle;
  const middleY = y[CLIP_POINT] + (y[CARD_POINT] - y[CLIP_POINT]) * middle;

  // Keep the clip and a bit of the strap in view too
  const highest = Math.min(
    (CLIP_ABOVE_CARD + CARD_HEIGHT / 2 + STRAP_IN_VIEW) * scale,
    height * STAGE_TOP,
  );

  // Move the clip and the card back together
  const moveX = limit(middleX, width * STAGE_LEFT, width * STAGE_RIGHT) - middleX;
  const moveY = limit(middleY, highest, height * STAGE_BOTTOM) - middleY;
  for (const i of [CLIP_POINT, CARD_POINT]) {
    x[i] += moveX;
    y[i] += moveY;
  }
}
