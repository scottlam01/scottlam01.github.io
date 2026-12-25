import { smooth } from '../scene/math';
import { CARD_HEIGHT, CARD_WIDTH } from './constants';
import type { LinkPart } from './links';
import { getFollowShare, limit } from './math';
import { pushCard, stepSwing, SWAY_SECONDS } from './step-swing';
import type { Point, Swing } from './swing';
import { CARD_POINT, CLIP_POINT, getCardAngle, getPlaceOnCard, STEP_SECONDS } from './swing';

// A longer pause between two frames counts as this many seconds
const LONGEST_FRAME = 1 / 20;

const RADIANS = Math.PI / 180;

/** How far the card leans to the side, towards the mouse. */
export const LEAN_ANGLE: number = 16 * RADIANS;
/** How far the card leans up or down, towards the mouse. */
export const LEAN_PITCH_ANGLE: number = LEAN_ANGLE * 0.62;

// How long the lean takes in seconds, and the smallest change that still counts
const LEAN_SECONDS = 0.33;
const SMALLEST_LEAN_CHANGE = 0.004;

// The card notices the mouse from this many art pixels away, and leans less while it is held
const MOUSE_REACH = 60;
const HELD_LEAN_SHARE = 0.7;

// The card turns into its own movement, like a card in the air
const FAST_SPEED = 900;
const MOVEMENT_FOLLOW_RATE = 7;
const MOVEMENT_YAW = 34 * RADIANS;
const MOVEMENT_PITCH = 14 * RADIANS;

// At rest it slowly turns from side to side, out of step with its sway
const REST_YAW = 3.2 * RADIANS;
const REST_YAW_SECONDS = SWAY_SECONDS * 1.37;

// The card comes closer while the mouse is on its link. It waits this many seconds first, so that
// a mouse that only passes by doesn't move it. A steady card is also easier to scan.
const ZOOM_WAIT = 0.12;
const ZOOM_RATE = 9;
const ZOOMED_LEAN_SHARE = 0.25;
const SMALLEST_ZOOM = 0.002;

// A flip springs a bit too far and back. It also makes the badge swing.
const FLIP_SECONDS = 1;
const FLIP_PUSH = 260;
const FLIP_LIFT = 65;

/** The two sides of the card. */
export type BadgeSide = 'front' | 'back';

/** How the badge is held in space at one moment. Angles are in radians. */
export interface BadgePose {
  /** The top of the clip, in CSS pixels. */
  x: number;
  y: number;
  /** The swing to the left or right. */
  angle: number;
  /** The turn around the strap, without any flips. */
  yaw: number;
  /** The nod forward or back. */
  pitch: number;
  /** How far the card is flipped: even numbers are the front, and odd numbers the back. */
  turn: number;
  /** The side that faces the visitor. */
  side: BadgeSide;
  /** How much larger the card is than usual. It is 1 when the card hangs at its own place. */
  zoom: number;
  /** The link that the mouse is on: the address on one of the sides, or the code. */
  link: LinkPart | null;
}

// A value on its way to a goal. It starts fast and ends slowly.
interface Glide {
  value: number;
  start: number;
  goal: number;
}

/** The movement of the card on top of its swing. */
export interface Motion {
  pose: BadgePose;
  /**
   * Moves the badge on. `mouse` is null when the mouse is nowhere near, and `link` is the link that
   * the mouse is on.
   */
  update(seconds: number, mouse: Point | null, link: LinkPart | null): void;
  /** Flips the card to the right (1) or the left (-1), and gives the side it will show. */
  flip(direction: 1 | -1): BadgeSide;
}

/** Leans, turns and flips the card on top of its swing. */
export function createMotion(swing: Swing): Motion {
  const pose: BadgePose = {
    x: 0,
    y: 0,
    angle: 0,
    yaw: 0,
    pitch: 0,
    turn: 0,
    side: 'front',
    zoom: 1,
    link: null,
  };
  const leanX: Glide = { value: 0, start: 0, goal: 0 };
  const leanY: Glide = { value: 0, start: 0, goal: 0 };
  let leanProgress = 1;
  let movementX = 0;
  let movementY = 0;
  let flipStart = 0;
  let flipGoal = 0;
  let flipProgress = 1;
  let unusedSeconds = 0;
  let linkSeconds = 0;
  let zoomShare = 0;

  function updateLean(seconds: number, mouse: Point | null) {
    // Head for the new goal, starting from where the card is now
    const goal = getLeanGoal(swing, mouse);
    const change = Math.abs(goal.x - leanX.goal) + Math.abs(goal.y - leanY.goal);
    if (change > SMALLEST_LEAN_CHANGE) {
      setGoal(leanX, goal.x);
      setGoal(leanY, goal.y);
      leanProgress = 0;
    }

    // Go fast at first, then slow down
    leanProgress = Math.min(1, leanProgress + seconds / LEAN_SECONDS);
    const share = 1 - (1 - leanProgress) ** 3;
    leanX.value = leanX.start + (leanX.goal - leanX.start) * share;
    leanY.value = leanY.start + (leanY.goal - leanY.start) * share;
  }

  function updateMovement(seconds: number) {
    // Follow the speed of the card with a little delay
    const fastSpeed = FAST_SPEED * swing.size.scale;
    const share = getFollowShare(MOVEMENT_FOLLOW_RATE, seconds);
    movementX += (limit(swing.speedX[CARD_POINT] / fastSpeed, -1, 1) - movementX) * share;
    movementY += (limit(swing.speedY[CARD_POINT] / fastSpeed, -1, 1) - movementY) * share;
  }

  function updateFlip(seconds: number) {
    flipProgress = Math.min(1, flipProgress + seconds / FLIP_SECONDS);
    pose.turn = flipStart + (flipGoal - flipStart) * springOver(flipProgress);
  }

  // One more whole screen pixel for each art pixel, so that the art stays crisp
  function updateZoom(seconds: number, link: LinkPart | null) {
    pose.link = link;
    linkSeconds = link === pose.side ? linkSeconds + seconds : 0;
    const goal = linkSeconds > ZOOM_WAIT ? 1 : 0;
    zoomShare += (goal - zoomShare) * getFollowShare(ZOOM_RATE, seconds);
    if (Math.abs(goal - zoomShare) < SMALLEST_ZOOM) {
      zoomShare = goal;
    }
    pose.zoom = 1 + zoomShare / swing.size.scale;
  }

  return {
    pose,

    update(seconds, mouse, link) {
      // Swing in small fixed steps, and save what is left for the next frame
      const frameSeconds = limit(seconds, 0, LONGEST_FRAME);
      unusedSeconds += frameSeconds;
      while (unusedSeconds >= STEP_SECONDS) {
        stepSwing(swing, leanX.goal);
        unusedSeconds -= STEP_SECONDS;
      }

      updateLean(frameSeconds, mouse);
      updateMovement(frameSeconds);
      updateFlip(frameSeconds);
      updateZoom(frameSeconds, link);

      // Add it all up
      const restTurn = Math.sin((swing.clock * 2 * Math.PI) / REST_YAW_SECONDS);
      pose.x = swing.x[CLIP_POINT];
      pose.y = swing.y[CLIP_POINT];
      pose.angle = getCardAngle(swing);
      const leanShare = 1 - zoomShare * (1 - ZOOMED_LEAN_SHARE);
      pose.yaw =
        leanX.value * leanShare * LEAN_ANGLE + movementX * MOVEMENT_YAW + restTurn * REST_YAW;
      pose.pitch = leanY.value * leanShare * LEAN_PITCH_ANGLE - movementY * MOVEMENT_PITCH;
      pose.side = Math.cos(pose.turn * Math.PI + pose.yaw) >= 0 ? 'front' : 'back';
    },

    flip(direction) {
      // A flip can start in the middle of another one
      flipStart = pose.turn;
      flipGoal += direction;
      flipProgress = 0;
      pushCard(swing, direction * FLIP_PUSH, -FLIP_LIFT);
      return flipGoal % 2 === 0 ? 'front' : 'back';
    },
  };
}

function setGoal(glide: Glide, goal: number) {
  glide.start = glide.value;
  glide.goal = goal;
}

// Where the card wants to lean, from -1 to 1 both ways. It looks at a hand or a mouse close by.
function getLeanGoal(swing: Swing, mouse: Point | null): Point {
  const hand = swing.cardGrip?.hand ?? (swing.strapGrip ? null : mouse);
  if (!hand) {
    return { x: 0, y: 0 };
  }

  // Lean less the further away it is from the edge of the card
  const place = getPlaceOnCard(swing, hand);
  const distance = Math.hypot(
    Math.max(0, Math.abs(place.x) - CARD_WIDTH / 2),
    Math.max(0, Math.abs(place.y) - CARD_HEIGHT / 2),
  );
  const strength = smooth(1 - distance / MOUSE_REACH) * (swing.cardGrip ? HELD_LEAN_SHARE : 1);
  return {
    x: limit(place.x / (CARD_WIDTH / 2), -1, 1) * strength,
    y: limit(place.y / (CARD_HEIGHT / 2), -1, 1) * strength,
  };
}

// Goes from 0 to 1, past it, and back to it like a spring
function springOver(progress: number): number {
  if (progress >= 1) {
    return 1;
  }
  return 1 - Math.exp(-5.2 * progress) * Math.cos(progress * 8.6);
}
