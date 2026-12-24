import {
  FALL_STEPS,
  findStep,
  getLength,
  HANG_LENGTH,
  LANDING_STEPS,
  RISE_STEPS,
} from '../entrance-steps';
import type { SceneTimeline } from '../timeline';
import type { Actor } from './actor';

// When each part starts, counted from the moment he bursts out of the box
const HANG_STARTS = getLength(RISE_STEPS);
const FALL_STARTS = HANG_STARTS + HANG_LENGTH;
const LANDING_STARTS = FALL_STARTS + getLength(FALL_STEPS);

// In the air his arms and legs shake, and he floats up and down a little
const HANG_DRAWINGS = [2, 3, 2, 4];
const HANG_DRAWINGS_PER_FRAME = 1.5;
const HANG_HEIGHT = 20;
const HANG_SWAY_SPEED = 0.5;

// The silent scream. The mouth has its own sheet: 0 is shut, 1 small, 2 half open, 3 wide open.
const SMALL_MOUTH = 1;
const SCREAM_STARTS = 0.4;
const SCREAM_MOUTHS = [2, 3, 3, 3, 3, 2, 2, 3, 3, 2, 2, 3, 3, 2, 2, 3, 3, 2, 2, 3, 3, 3, 2, 1];
const MOUTHS_PER_FRAME = 2;

// The dust puffs where he pushes off and where he lands, one drawing for each frame
const PUFF_DRAWING = 11;
const PUFF_LENGTH = 4;

// The box flies up to the left, moving on every half frame, and its shadow is soon gone
const BOX_FLIGHT_LENGTH = 16;
const BOX_MOVES_PER_FRAME = 2;
const BOX_LAST_DRAWING = 6;
const BOX_START_HEIGHT = 20;
const BOX_RISE_SPEED = 27;
const BOX_DRIFT_SPEED = 3;
const BOX_SHADOW_LENGTH = 3;

/** Everything to draw from the burst until he has landed, from back to front. */
export function getJumpActors(timeline: SceneTimeline, frame: number): Actor[] {
  const time = frame - timeline.jumpStarts;
  const actors: Actor[] = [];

  // The dust where he pushed off
  if (time < PUFF_LENGTH) {
    actors.push(createPuff(time));
  }

  // Himself, with the screaming mouth over his face. The landing drawings have their own mouth.
  const him = getHim(time);
  actors.push(him);
  if (time < LANDING_STARTS) {
    actors.push({ ...him, sheet: 'mouth', drawing: getMouth(time), hasShadow: false });
  }

  // The dust where he lands
  const landingTime = time - LANDING_STARTS;
  if (landingTime >= 0 && landingTime < PUFF_LENGTH) {
    actors.push(createPuff(landingTime));
  }

  // The box flies away in front of him
  if (time < BOX_FLIGHT_LENGTH) {
    const boxTime = Math.floor(time * BOX_MOVES_PER_FRAME) / BOX_MOVES_PER_FRAME;
    actors.push({
      sheet: 'boxFly',
      drawing: Math.min(BOX_LAST_DRAWING, Math.floor(time)),
      offsetX: Math.round(-boxTime * BOX_DRIFT_SPEED),
      height: Math.round(BOX_START_HEIGHT + boxTime * BOX_RISE_SPEED),
      hasShadow: time < BOX_SHADOW_LENGTH,
    });
  }
  return actors;
}

function getHim(time: number): Actor {
  const him: Actor = { sheet: 'jump', drawing: 0, offsetX: 0, height: 0, hasShadow: true };

  // Hanging in the air
  if (time >= HANG_STARTS && time < FALL_STARTS) {
    const hangTime = time - HANG_STARTS;
    const i = Math.floor(hangTime * HANG_DRAWINGS_PER_FRAME) % HANG_DRAWINGS.length;
    const sway = Math.round(Math.sin(hangTime * HANG_SWAY_SPEED));
    return { ...him, drawing: HANG_DRAWINGS[i], height: HANG_HEIGHT + sway };
  }

  // On the way up, on the way down, or landing
  let step;
  if (time < HANG_STARTS) {
    step = findStep(RISE_STEPS, time);
  } else if (time < LANDING_STARTS) {
    step = findStep(FALL_STEPS, time - FALL_STARTS);
  } else {
    step = findStep(LANDING_STEPS, time - LANDING_STARTS);
  }
  return { ...him, drawing: step.drawing, height: step.height ?? 0 };
}

function getMouth(time: number): number {
  if (time < SCREAM_STARTS) {
    return SMALL_MOUTH;
  }
  // After the scream his mouth stays shut
  return SCREAM_MOUTHS[Math.floor((time - SCREAM_STARTS) * MOUTHS_PER_FRAME)] ?? 0;
}

function createPuff(time: number): Actor {
  return {
    sheet: 'jump',
    drawing: PUFF_DRAWING + Math.floor(time),
    offsetX: 0,
    height: 0,
    hasShadow: false,
  };
}
