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
export const FRAME_DURATION_MS: number = 1000 / 12;

/** The hand appears. */
export const HAND_APPEARS = 1;
/** How long the hand takes to fade in. */
export const HAND_FADE_IN: number = 130 / FRAME_DURATION_MS;

// The snap
/** The spark starts to build up between the fingers. */
export const SPARK_GATHERS = 5;
/** The fingers snap. */
export const SNAP = 6;
/** The light rays let go of the hand. */
export const RAYS_LEAVE = 7;
/** The last light ray is gone. */
export const RAYS_GONE = 10;
/** The hand bursts into dust, right as it snaps. */
export const HAND_BREAKS_UP: number = SNAP;
/** Nothing is left of the hand. */
export const HAND_GONE: number = HAND_BREAKS_UP + 1;

// The flight
/** He flies in once the light of the snap is gone. Everything after this moves along with it. */
export const FLIGHT_STARTS: number = SNAP + 6.5;
/** The last of the dust is gone. */
export const DUST_GONE: number = FLIGHT_STARTS + 29.5;
/** How long he takes to cross the screen. */
export const FLIGHT_LENGTH = 13;
/** How long each part of his trail stays. */
export const TRAIL_FADE = 7;
/** How long the curtain tears. It goes on for a while after he has left the screen. */
export const TEAR_LENGTH: number = FLIGHT_LENGTH + 8;

// The walk under the box
/** He walks in under the box. */
export const WALK_STARTS: number = FLIGHT_STARTS + FLIGHT_LENGTH + 2.5;
/** Walking drawings in each frame. It is a little quicker than one. */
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

/** The times that depend on the size of the stage. */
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
  /** His feet are on the floor after the jump, and the street appears. */
  streetAppears: number;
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
    streetAppears: idleStarts - getLength(LANDING_STEPS) + LANDING_STEPS[0].length,
    idleStarts,
    standing: idleStarts + GLANCE_LENGTH,
  };
}
