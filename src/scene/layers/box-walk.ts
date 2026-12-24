import { packColor } from '../colors';
import { PACE_LENGTH, WALK_FRAME_COUNT } from '../constants';
import {
  BOX_PANIC_STEPS,
  BOX_PAUSE_STEPS,
  BOX_SHAKE_STEPS,
  BOX_SLAM_STEPS,
  BOX_TURN_STEPS,
  DASH_SPEED,
  findStep,
  getLength,
} from '../entrance-steps';
import type { PixelGrid } from '../pixel-grid';
import { setPixel } from '../pixel-grid';
import type { SceneSize } from '../scene-size';
import type { SceneTimeline } from '../timeline';
import { WALK_SPEED, WALK_STARTS } from '../timeline';
import type { Actor } from './actor';

// What happens between the walk and the run back
const PANIC_STEPS = [...BOX_PAUSE_STEPS, ...BOX_PANIC_STEPS, ...BOX_TURN_STEPS];
const ALERT_STARTS = getLength(BOX_PAUSE_STEPS);
const ALERT_LENGTH = getLength(BOX_PANIC_STEPS);

// The run back: where its drawings start, how many there are, and how many show in each frame
const DASH_DRAWING = 20;
const DASH_DRAWING_COUNT = 8;
const DASH_DRAWINGS_PER_FRAME = 2;

// The "!" pops up small, gets too tall and then settles. It moves on at this many times a frame.
const ALERT_HEIGHTS = [5, 14, 12];
const ALERT_POP_SPEED = 1.5;
// Its dot, the gap above the dot while it is small and once it is tall, and the wider rows at
// the top
const ALERT_DOT_HEIGHT = 3;
const ALERT_SMALL_GAP = 1;
const ALERT_TALL_GAP = 2;
const ALERT_WIDE_ROWS = 4;
const ALERT_HALF_WIDTH = 1;
const ALERT_WIDE_HALF_WIDTH = 2;
const ALERT_ABOVE_FLOOR = 57;
const ALERT_EDGE_SPACE = 16;
const ALERT_OUTLINE = packColor(21, 13, 8);
const ALERT_LIGHT = packColor(255, 226, 140);
const ALERT_SHADE = packColor(229, 181, 68);

// How high the box is off the floor in each drawing of the small hop. The "!" rises with it.
const HOP_HEIGHTS = new Map([
  [11, 5],
  [12, 9],
  [13, 10],
  [14, 8],
  [15, 4],
]);

/** Works out where the box is and which drawing to show, until he bursts out of it. */
export function getBoxActor(timeline: SceneTimeline, frame: number): Actor {
  const { paceCount, overshoot, walkEnds, dashStarts, slamStarts, lightsUp } = timeline;

  // Sneaking in from the left, past the middle
  if (frame < walkEnds) {
    const pace = Math.floor((frame - WALK_STARTS) * WALK_SPEED);
    return createBox(pace % WALK_FRAME_COUNT, PACE_LENGTH * (pace - paceCount));
  }

  // He stops, notices where he is, panics and turns around
  if (frame < dashStarts) {
    const step = findStep(PANIC_STEPS, frame - walkEnds);
    return createBox(step.drawing, overshoot + (step.offsetX ?? 0));
  }

  // Running back to the middle. He moves on every half frame, together with his feet.
  if (frame < slamStarts) {
    const drawing = Math.floor((frame - dashStarts) * DASH_DRAWINGS_PER_FRAME);
    const distance = (drawing / DASH_DRAWINGS_PER_FRAME) * DASH_SPEED;
    return createBox(
      DASH_DRAWING + (drawing % DASH_DRAWING_COUNT),
      Math.round(overshoot - distance),
    );
  }

  // Slamming the box down, then shaking inside it
  const step =
    frame < lightsUp
      ? findStep(BOX_SLAM_STEPS, frame - slamStarts)
      : findStep(BOX_SHAKE_STEPS, frame - lightsUp);
  return createBox(step.drawing, step.offsetX ?? 0);
}

function createBox(drawing: number, offsetX: number): Actor {
  return { sheet: 'boxWalk', drawing, offsetX, height: 0, hasShadow: true };
}

/** Draws the "!" above the box while he panics. */
export function drawAlert(
  grid: PixelGrid,
  size: SceneSize,
  timeline: SceneTimeline,
  frame: number,
): void {
  const time = frame - timeline.walkEnds - ALERT_STARTS;
  if (time < 0 || time >= ALERT_LENGTH) {
    return;
  }

  // It moves with the box, but stays on the screen when he is close to the edge
  const box = getBoxActor(timeline, frame);
  const middle = Math.min(size.middleX + box.offsetX, size.width - ALERT_EDGE_SPACE);
  const bottom = size.floorY - ALERT_ABOVE_FLOOR - (HOP_HEIGHTS.get(box.drawing) ?? 0);

  // List its pixels: a dot, a gap and a line that gets wider at the top
  const popStep = Math.min(ALERT_HEIGHTS.length - 1, Math.floor(time * ALERT_POP_SPEED));
  const height = ALERT_HEIGHTS[popStep];
  const gapEnds = ALERT_DOT_HEIGHT + (popStep === 0 ? ALERT_SMALL_GAP : ALERT_TALL_GAP);
  const pixels: Array<{ x: number; y: number }> = [];
  for (let row = 0; row < height; row++) {
    if (row >= ALERT_DOT_HEIGHT && row < gapEnds) {
      continue;
    }
    const isWide = row >= ALERT_DOT_HEIGHT && row >= height - ALERT_WIDE_ROWS;
    const halfWidth = isWide ? ALERT_WIDE_HALF_WIDTH : ALERT_HALF_WIDTH;
    for (let x = -halfWidth; x <= halfWidth; x++) {
      pixels.push({ x: middle + x, y: bottom - row });
    }
  }

  // The dark outline goes around every pixel first, then the gold on top
  for (const { x, y } of pixels) {
    for (let outlineY = -1; outlineY <= 1; outlineY++) {
      for (let outlineX = -1; outlineX <= 1; outlineX++) {
        setPixel(grid, x + outlineX, y + outlineY, ALERT_OUTLINE);
      }
    }
  }
  for (const { x, y } of pixels) {
    setPixel(grid, x, y, x > middle ? ALERT_SHADE : ALERT_LIGHT);
  }
}
