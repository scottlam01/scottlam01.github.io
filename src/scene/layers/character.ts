import type { GradientStops } from '../canvas-tools';
import { addStops } from '../canvas-tools';
import {
  CHARACTER_FEET_ROW,
  CHARACTER_FRAME_HEIGHT,
  CHARACTER_FRAME_WIDTH,
  CHARACTER_MIDDLE_COLUMN,
  PACE_LENGTH,
  WALK_FRAME_COUNT,
} from '../constants';
import type { PixelGrid } from '../pixel-grid';
import type { SceneSize } from '../scene-size';
import type { Sprite } from '../sprites';
import { stampSprite } from '../sprites';
import type { SceneTimeline } from '../timeline';
import { FRAME_DURATION_MS, STOP_LENGTH, TURN_LENGTH, WALK_SPEED } from '../timeline';

// Where each part starts in the sprite sheet
const STOP_FRAME = 8;
const TURN_FRAME = 17;
const IDLE_FRAME = 26;

// How many pixels he moves with each drawing while he stops, and what they add up to
const STOP_STEPS = [3, 3, 3, 2, 2, 0, 0, 0, 0];
const STOP_DISTANCE = 13;

// How long each idle drawing stays, in milliseconds. The shortest one is his blink.
const IDLE_DURATIONS_MS = [420, 170, 170, 420, 130, 170, 170, 280, 280];

// The spotlight points at the average of where he was this many frames ago, so it trails him
const LIGHT_DELAYS = [0, 0.8, 1.6, 2.4, 3.2];

// The light falls on him from above: warm on top, darker towards the shoes
const LIGHT_STOPS: GradientStops = [
  [0, 'rgba(255,206,120,.16)'],
  [0.35, 'rgba(255,206,120,0)'],
  [0.5, 'rgba(7,6,10,0)'],
  [1, 'rgba(7,6,10,.34)'],
];

export interface CharacterPose {
  frameIndex: number;
  /** How far he is from the middle of the stage. Negative is left. */
  offsetX: number;
}

/** Works out where he is and which drawing to show. `time` counts from his first step. */
export function getCharacterPose(timeline: SceneTimeline, time: number): CharacterPose {
  // Walking in from the left
  const { paceCount } = timeline;
  const pace = Math.floor(time * WALK_SPEED);
  if (pace < paceCount) {
    return {
      frameIndex: pace % WALK_FRAME_COUNT,
      offsetX: -STOP_DISTANCE - PACE_LENGTH * (paceCount - 1 - pace),
    };
  }

  // Slowing down until he stands in the middle
  const timeSinceWalk = time - paceCount / WALK_SPEED;
  const drawing = Math.floor(timeSinceWalk);
  if (drawing < STOP_LENGTH) {
    let offsetX = -STOP_DISTANCE;
    for (let i = 0; i <= drawing; i++) {
      offsetX += STOP_STEPS[i];
    }
    return { frameIndex: STOP_FRAME + drawing, offsetX };
  }

  // Turning towards the visitor
  if (drawing < STOP_LENGTH + TURN_LENGTH) {
    return { frameIndex: TURN_FRAME + drawing - STOP_LENGTH, offsetX: 0 };
  }

  // Idling
  const idleTime = (timeSinceWalk - STOP_LENGTH - TURN_LENGTH) * FRAME_DURATION_MS;
  return { frameIndex: IDLE_FRAME + getIdleDrawing(idleTime), offsetX: 0 };
}

function getIdleDrawing(idleTimeMs: number): number {
  // Find how far into the current round we are
  let roundLength = 0;
  for (const duration of IDLE_DURATIONS_MS) {
    roundLength += duration;
  }
  let timeLeft = idleTimeMs % roundLength;

  // Go through the drawings until the time runs out
  for (let i = 0; i < IDLE_DURATIONS_MS.length; i++) {
    if (timeLeft < IDLE_DURATIONS_MS[i]) {
      return i;
    }
    timeLeft -= IDLE_DURATIONS_MS[i];
  }
  return IDLE_DURATIONS_MS.length - 1;
}

/** Where the spotlight points while he walks. It trails him and glides to a stop after him. */
export function getTrailingLightX(
  size: SceneSize,
  timeline: SceneTimeline,
  time: number,
): number {
  let total = 0;
  for (const delay of LIGHT_DELAYS) {
    total += getCharacterPose(timeline, Math.max(0, time - delay)).offsetX;
  }
  return size.middleX + total / LIGHT_DELAYS.length;
}

/** The part of the sprite sheet that holds one drawing of him. */
export function getCharacterFrame(pose: CharacterPose) {
  return {
    index: pose.frameIndex,
    width: CHARACTER_FRAME_WIDTH,
    height: CHARACTER_FRAME_HEIGHT,
  };
}

/** Draws him standing on the floor. */
export function drawCharacter(
  grid: PixelGrid,
  size: SceneSize,
  character: Sprite,
  pose: CharacterPose,
): void {
  const left = size.middleX + pose.offsetX - CHARACTER_MIDDLE_COLUMN;
  const top = size.floorY + 1 - CHARACTER_FEET_ROW;
  stampSprite(grid, character, getCharacterFrame(pose), left, top);
}

/** Tints him with the light from above. Call it after his pixels are on the canvas. */
export function drawLightOnCharacter(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  pose: CharacterPose,
): void {
  const { floorY } = size;
  const x = size.middleX + pose.offsetX;
  context.save();
  // Only color pixels that are already there
  context.globalCompositeOperation = 'source-atop';
  context.fillStyle = addStops(
    context.createLinearGradient(0, floorY - 66, 0, floorY),
    LIGHT_STOPS,
  );
  context.fillRect(x - 30, floorY - 70, 60, 76);
  context.restore();
}
