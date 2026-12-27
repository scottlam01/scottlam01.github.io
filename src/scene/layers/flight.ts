import type { Silhouette } from '../canvas-tools';
import { drawSoftCopy } from '../canvas-tools';
import { BLACK, CLEAR, PALE_WINE, SHADOW_COLOR } from '../colors';
import {
  FLIGHT_HEIGHT,
  FLYER_FRAME_COUNT,
  FLYER_FRAME_RATE,
  FLYER_FRAME_SIZE,
} from '../constants';
import type { PixelGrid } from '../pixel-grid';
import { noise } from '../random';
import type { SceneSize } from '../scene-size';
import type { Sprite } from '../sprites';
import type { AuraSprite } from '../../sky/aura-sprite';
import { FLYER_CUT } from '../../sky/aura-sprite';
import { FLIGHT_LENGTH, TEAR_LENGTH } from '../timeline';

// He flies in a shallow swoop, this much lower in the middle
const SWOOP_DEPTH = 14;

// The torn edge of the curtain: strips of it break up over this distance behind the edge
const TEAR_WIDTH = 46;
const TEAR_STROKE_LENGTH = 9;
const TEAR_RIM_WIDTH = 2;
const LONG_STRIP_SHARE = 0.2;
const LONG_STRIP_LENGTH = 34;

const HALF_FLYER = FLYER_FRAME_SIZE / 2;

// The orbs turn this far in each frame, and start on both sides of him
const ORB_TURN = 0.46;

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

/** Tears the curtain away behind him in brush strokes. It is black underneath. */
export function drawCurtainTear(grid: PixelGrid, size: SceneSize, time: number): void {
  // Start with the whole curtain showing, or none of it once the tear has passed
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

    // Everything to the right of the edge turns black, with some curtain left close to it
    for (let x = Math.max(0, edge); x < size.width; x++) {
      const distance = x - edge;
      let color = BLACK;
      if (distance < TEAR_RIM_WIDTH) {
        color = PALE_WINE;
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

/** Draws the flying character with his glow and the two orbs around him. */
export function drawFlyer(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  flyer: AuraSprite,
  time: number,
): void {
  const flyerX = getFlyerX(size, time);
  const { left, top, width, height } = FLYER_CUT;
  flyer.draw(context, {
    index: getFlyerFrameIndex(time),
    x: flyerX - HALF_FLYER + left + width / 2,
    y: getFlyerY(size, flyerX) - HALF_FLYER + top + height / 2,
    turn: time * ORB_TURN,
    isMirrored: false,
  });
}

/** Draws his shadow on the curtain as he flies past it. */
export function drawFlyerShadow(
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
