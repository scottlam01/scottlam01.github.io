// What he does after the flight, step by step: the walk under the box, the jump out of it and
// the glance. Every length is in animation frames. The layers draw these steps, and the timeline
// adds up their lengths.

/** One drawing, or a small group of them, that stays for a while. */
export interface Step {
  /** Which drawing of the sprite sheet to show. */
  drawing: number;
  length: number;
  /** How far he moves sideways during this step, in pixels. */
  offsetX?: number;
  /** How far he is above the floor, in pixels. */
  height?: number;
}

/** Adds up how long a list of steps takes. */
export function getLength(steps: Step[]): number {
  let length = 0;
  for (const step of steps) {
    length += step.length;
  }
  return length;
}

/** Finds the step that is showing at a time. After the end, the last step stays. */
export function findStep(steps: Step[], time: number): Step {
  let timeLeft = time;
  for (const step of steps) {
    if (timeLeft < step.length) {
      return step;
    }
    timeLeft -= step.length;
  }
  return steps[steps.length - 1];
}

// ---------- The box, in box-walk.webp ----------

/** He walks past the middle and stops. Then he notices it, with a "!" above the box. */
export const BOX_PAUSE_STEPS: Step[] = [{ drawing: 8, length: 5 }];

/** The shock: a small hop, then his feet shuffle on the spot. The "!" shows the whole time. */
export const BOX_PANIC_STEPS: Step[] = [
  { drawing: 8, length: 2 },
  { drawing: 10, length: 2 },
  { drawing: 11, length: 1, offsetX: 1 },
  { drawing: 12, length: 1, offsetX: 1 },
  { drawing: 13, length: 1.5 },
  { drawing: 14, length: 1 },
  { drawing: 15, length: 1 },
  { drawing: 16, length: 1.5 },
  { drawing: 3, length: 0.7, offsetX: -1 },
  { drawing: 3, length: 0.7, offsetX: 1 },
  { drawing: 7, length: 0.7, offsetX: -1 },
  { drawing: 7, length: 0.7, offsetX: 1 },
  { drawing: 3, length: 0.7, offsetX: -1 },
  { drawing: 7, length: 0.7, offsetX: 1 },
];

/** He turns around under the box. */
export const BOX_TURN_STEPS: Step[] = [
  { drawing: 8, length: 1.5 },
  { drawing: 17, length: 1.2 },
  { drawing: 18, length: 1.2 },
  { drawing: 19, length: 1.2 },
];

/** Pixels he runs in each frame on the way back to the middle. */
export const DASH_SPEED = 7;

/** The run ends this far from the middle, and the first step below skids the rest of the way. */
export const SKID_LENGTH = 3;

/** He skids, lifts the box to gather energy and slams it down over himself. */
export const BOX_SLAM_STEPS: Step[] = [
  { drawing: 28, length: 1, offsetX: SKID_LENGTH },
  { drawing: 30, length: 1 },
  { drawing: 31, length: 1 },
  { drawing: 32, length: 2 },
  { drawing: 33, length: 0.8 },
  { drawing: 34, length: 1 },
  { drawing: 35, length: 1 },
  { drawing: 36, length: 1 },
  { drawing: 37, length: 1.2 },
];

/** The box sits still, wiggles once, rattles harder and squashes down before he bursts out. */
export const BOX_SHAKE_STEPS: Step[] = [
  { drawing: 38, length: 5 },
  { drawing: 39, length: 0.8, offsetX: -1 },
  { drawing: 38, length: 0.6 },
  { drawing: 40, length: 0.8, offsetX: 1 },
  { drawing: 38, length: 2.6 },
  { drawing: 41, length: 0.6, offsetX: -1 },
  { drawing: 40, length: 0.6, offsetX: 1 },
  { drawing: 39, length: 0.6, offsetX: -1 },
  { drawing: 41, length: 0.6, offsetX: 1 },
  { drawing: 40, length: 0.6, offsetX: -1 },
  { drawing: 39, length: 0.6, offsetX: 1 },
  { drawing: 42, length: 0.8 },
  { drawing: 43, length: 1.6 },
];

// ---------- The starfish jump, in jump.webp ----------

/** He shoots up out of the box. The first two drawings are blurred. */
export const RISE_STEPS: Step[] = [
  { drawing: 0, length: 1, height: 9 },
  { drawing: 1, length: 1, height: 16 },
  { drawing: 5, length: 1, height: 19 },
];

/** How long he hangs in the air like a starfish. */
export const HANG_LENGTH = 8;

/** He drops, and his arms and legs come back in. */
export const FALL_STEPS: Step[] = [
  { drawing: 6, length: 0.9, height: 14 },
  { drawing: 7, length: 0.9, height: 6 },
];

/** His knees bend, then he straightens up into the idle. */
export const LANDING_STEPS: Step[] = [
  { drawing: 8, length: 1.4 },
  { drawing: 9, length: 1.2 },
  { drawing: 10, length: 1 },
];

// ---------- The glance, in idle.webp ----------

/** The rows of eyes in the idle sheet. Each one has a full round of idle drawings. */
export const EYES = {
  normal: 0,
  open: 1,
  right: 2,
  left: 3,
  shut: 4,
  upRight: 5,
  up: 6,
  upLeft: 7,
  downRight: 8,
  down: 9,
  downLeft: 10,
};

/** Only his eyes move: right, a blink on the way across, then left. `drawing` is one of EYES. */
export const GLANCE_STEPS: Step[] = [
  { drawing: EYES.normal, length: 6 },
  { drawing: EYES.open, length: 1.5 },
  { drawing: EYES.right, length: 11 },
  { drawing: EYES.open, length: 1 },
  { drawing: EYES.shut, length: 1.2 },
  { drawing: EYES.open, length: 1 },
  { drawing: EYES.left, length: 11 },
  { drawing: EYES.open, length: 1.5 },
];
