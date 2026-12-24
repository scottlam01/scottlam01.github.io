import { PACE_LENGTH } from './constants';
import {
  BOX_PANIC_STEPS,
  BOX_PAUSE_STEPS,
  BOX_SHAKE_STEPS,
  BOX_SLAM_STEPS,
  BOX_TURN_STEPS,
  DASH_SPEED,
  FALL_STEPS,
  getLength,
  GLANCE_STEPS,
  HANG_LENGTH,
  LANDING_STEPS,
  RISE_STEPS,
  SKID_LENGTH,
} from './entrance-steps';

// Every time here is counted in animation frames, at 12 frames a second.
// The hand appears at frame 1 and snaps its fingers at frame 6.

/** Length of one animation frame, in milliseconds. */
export const FRAME_DURATION_MS = 1000 / 12;

/** When the hand appears, and how long it takes to fade in. */
export const HAND_APPEARS = 1;
export const HAND_FADE_IN = 130 / FRAME_DURATION_MS;

// The snap. The light rays let go of the hand before they are gone.
export const SPARK_GATHERS = 5;
export const SNAP = 6;
export const RAYS_LEAVE = 7;
export const RAYS_GONE = 12;
export const HAND_BREAKS_UP = 12;
export const HAND_GONE = 19;
export const DUST_GONE = 47;

// The flight. The curtain keeps tearing for a while after he has left the screen.
export const FLIGHT_STARTS = 17.5;
export const FLIGHT_LENGTH = 13;
export const TRAIL_FADE = 7;
export const TEAR_LENGTH = FLIGHT_LENGTH + 8;

// The walk under the box. He walks a little quicker than one drawing per frame.
export const WALK_STARTS = FLIGHT_STARTS + FLIGHT_LENGTH + 2.5;
export const WALK_SPEED = 1.35;

// The headline: the most walking drawings between two landing words, and the fewest he still
// walks after the last word has landed
const PACES_PER_WORD = 4;
const PACES_AFTER_LAST_WORD = 9;

// How long each part takes after the walk. The way back to the middle depends on the screen.
const PANIC_LENGTH =
  getLength(BOX_PAUSE_STEPS) + getLength(BOX_PANIC_STEPS) + getLength(BOX_TURN_STEPS);
const SLAM_LENGTH = getLength(BOX_SLAM_STEPS);
const SHAKE_LENGTH = getLength(BOX_SHAKE_STEPS);
const JUMP_LENGTH =
  getLength(RISE_STEPS) + HANG_LENGTH + getLength(FALL_STEPS) + getLength(LANDING_STEPS);
const GLANCE_LENGTH = getLength(GLANCE_STEPS);

export interface SceneTimeline {
  /** Walking drawings from where he starts, out of sight, to the middle. */
  paceCount: number;
  /** How far past the middle he walks before he notices, in pixels. */
  overshoot: number;
  /** Walking drawings between two landing words. */
  pacesPerWord: number;
  /** He stops under the box, on the far side of the middle. */
  walkEnds: number;
  /** He runs back. */
  dashStarts: number;
  /** He is back in the middle and slams the box down. */
  slamStarts: number;
  /** The box is flat on the floor, and the page lights up. */
  lightsUp: number;
  /** He bursts out of the box. */
  jumpStarts: number;
  /** He has landed and starts to idle. First he glances around. */
  idleStarts: number;
  /** The glance is over, so from here he only idles. */
  standing: number;
}

/** Works out the times that depend on how far he walks and how many words have to land. */
export function createTimeline(
  paceCount: number,
  overshoot: number,
  wordCount: number,
): SceneTimeline {
  // Each part starts when the one before it ends
  const walkEnds = WALK_STARTS + (paceCount + overshoot / PACE_LENGTH) / WALK_SPEED;
  const dashStarts = walkEnds + PANIC_LENGTH;
  const slamStarts = dashStarts + (overshoot - SKID_LENGTH) / DASH_SPEED;
  const lightsUp = slamStarts + SLAM_LENGTH;
  const jumpStarts = lightsUp + SHAKE_LENGTH;
  const idleStarts = jumpStarts + JUMP_LENGTH;

  return {
    paceCount,
    overshoot,
    // On phones the walk is short, so the words land closer together to finish while he walks
    pacesPerWord: Math.min(
      PACES_PER_WORD,
      (paceCount - PACES_AFTER_LAST_WORD) / (wordCount + 1),
    ),
    walkEnds,
    dashStarts,
    slamStarts,
    lightsUp,
    jumpStarts,
    idleStarts,
    standing: idleStarts + GLANCE_LENGTH,
  };
}
