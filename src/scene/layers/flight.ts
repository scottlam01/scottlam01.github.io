import type { Silhouette } from '../canvas-tools';
import { drawSoftCopy } from '../canvas-tools';
import {
  BLACK,
  CLEAR,
  DEEP_PURPLE,
  GOLD,
  PALE_PURPLE,
  PURPLE,
  SHADOW_COLOR,
} from '../colors';
import {
  FLIGHT_HEIGHT,
  FLYER_FRAME_COUNT,
  FLYER_FRAME_RATE,
  FLYER_FRAME_SIZE,
} from '../constants';
import type { PixelGrid } from '../pixel-grid';
import { setPixel } from '../pixel-grid';
import { noise } from '../random';
import type { SceneSize } from '../scene-size';
import type { Sprite } from '../sprites';
import { stampSprite } from '../sprites';
import { FLIGHT_LENGTH, TEAR_LENGTH, TRAIL_FADE } from '../timeline';

// He flies in a shallow swoop, this much lower in the middle
const SWOOP_DEPTH = 14;

// The trail: rows of brush strokes above and below him
const TRAIL_HALF_HEIGHT = 19;
const TRAIL_GAP_SHARE = 0.22;
const TRAIL_GOLD_SHARE = 0.18;
const TRAIL_STROKE_LENGTH = 7;

// The torn edge of the purple: strips of it break up over this distance behind the edge
const TEAR_WIDTH = 46;
const TEAR_STROKE_LENGTH = 9;
const TEAR_RIM_WIDTH = 2;
const LONG_STRIP_SHARE = 0.2;
const LONG_STRIP_LENGTH = 34;

const HALF_FLYER = FLYER_FRAME_SIZE / 2;

// All times in this file count from the moment he comes in from the right.

/** Where the middle of the flying character is, from just off the right to just off the left. */
export function getFlyerX(size: SceneSize, time: number): number {
  const distance = size.width + FLYER_FRAME_SIZE;
  return size.width + HALF_FLYER - (distance * time) / FLIGHT_LENGTH;
}

/** How high he flies at this point of the screen. */
export function getFlyerY(size: SceneSize, x: number): number {
  const fromMiddle = (x - size.width / 2) / (size.width / 2);
  return size.floorY - FLIGHT_HEIGHT - SWOOP_DEPTH * Math.min(1, fromMiddle * fromMiddle);
}

/** Which of the flying drawings to show. */
export function getFlyerFrameIndex(time: number): number {
  return Math.floor(time * FLYER_FRAME_RATE) % FLYER_FRAME_COUNT;
}

/** Tears the purple away behind him in brush strokes. It is black underneath. */
export function drawPurpleTear(grid: PixelGrid, size: SceneSize, time: number): void {
  // Start with all the purple showing, or none of it once the tear has passed
  if (time >= TEAR_LENGTH) {
    grid.colors.fill(BLACK);
    return;
  }
  grid.colors.fill(CLEAR);

  const flyerX = getFlyerX(size, time);
  const flyerY = getFlyerY(size, flyerX);
  for (let y = 0; y < size.height; y++) {
    // Strips are two pixels high. The tear starts at him and lags behind above and below him.
    const strip = y >> 1;
    const longStrip = noise(strip, 21) < LONG_STRIP_SHARE ? LONG_STRIP_LENGTH : 0;
    const roughness = 22 * noise(strip >> 1, 22) + 9 * noise(strip, 23) + longStrip;
    const edge = Math.round(flyerX + 4 + Math.abs(y - flyerY) * 0.42 + roughness);

    // Everything to the right of the edge turns black, with some purple left close to it
    for (let x = Math.max(0, edge); x < size.width; x++) {
      const distance = x - edge;
      let color = BLACK;
      if (distance < TEAR_RIM_WIDTH) {
        color = PALE_PURPLE;
      } else if (distance < TEAR_WIDTH) {
        const stroke = Math.floor((x + 9 * noise(strip, 24)) / TEAR_STROKE_LENGTH);
        if (noise(strip, stroke + 40) < 0.34 * (1 - distance / TEAR_WIDTH)) {
          color = CLEAR;
        }
      }
      grid.colors[y * size.width + x] = color;
    }
  }
}

/** Draws the trail behind him: brush strokes that darken and break up as they get older. */
export function drawTrail(grid: PixelGrid, size: SceneSize, time: number): void {
  if (time > FLIGHT_LENGTH + TRAIL_FADE) {
    return;
  }

  const flyerX = getFlyerX(size, time);
  for (let row = -TRAIL_HALF_HEIGHT; row <= TRAIL_HALF_HEIGHT; row++) {
    // Leave some rows out, so it looks like separate strokes
    if (noise(row, 5) < TRAIL_GAP_SHARE) {
      continue;
    }

    // Rows near the middle last longer
    const lifetime = 1.5 + 5 * noise(row, 3) ** 1.5 * (1 - Math.abs(row) / 26);
    const isGold = noise(row, 8) > 1 - TRAIL_GOLD_SHARE;
    const start = Math.max(0, Math.ceil(flyerX + 16 + 26 * noise(row, 11)));
    for (let x = start; x < size.width; x++) {
      // The further behind him, the longer ago this pixel was painted
      const passedAt =
        ((size.width + HALF_FLYER - x) / (size.width + FLYER_FRAME_SIZE)) * FLIGHT_LENGTH;
      const age = (time - passedAt) / lifetime;
      if (age > 1) {
        break;
      }

      // Short pieces drop out one by one as the stroke gets older
      const piece = Math.floor((x + 7 * noise(row, 2)) / TRAIL_STROKE_LENGTH);
      if (noise(row, piece) < age * 1.05) {
        continue;
      }

      // Pale when fresh, then darker
      let color = DEEP_PURPLE;
      if (isGold) {
        color = GOLD;
      } else if (age < 0.22) {
        color = PALE_PURPLE;
      } else if (age < 0.6) {
        color = PURPLE;
      }
      setPixel(grid, x, getFlyerY(size, x) + row, color);
    }
  }
}

/** Draws the flying character. */
export function drawFlyer(
  grid: PixelGrid,
  size: SceneSize,
  flyer: Sprite,
  time: number,
): void {
  const flyerX = getFlyerX(size, time);
  const frame = {
    index: getFlyerFrameIndex(time),
    width: FLYER_FRAME_SIZE,
    height: FLYER_FRAME_SIZE,
  };
  const left = Math.round(flyerX) - HALF_FLYER;
  const top = Math.round(getFlyerY(size, flyerX)) - HALF_FLYER;
  stampSprite(grid, flyer, frame, left, top);
}

/** Draws his shadow on the purple wall as he flies past it. */
export function drawFlyerWallShadow(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  flyer: Sprite,
  silhouette: Silhouette,
  time: number,
): void {
  const flyerX = getFlyerX(size, time);
  silhouette.trace(flyer.image, getFlyerFrameIndex(time), FLYER_FRAME_SIZE, SHADOW_COLOR);

  // The light comes from the right, so the shadow falls down and to the left
  drawSoftCopy(context, silhouette.canvas, {
    x: flyerX - HALF_FLYER - 11,
    y: getFlyerY(size, flyerX) - HALF_FLYER + 15,
    size: FLYER_FRAME_SIZE,
    grow: 1.1,
    spread: 6,
    opacity: 0.45,
  });
}
