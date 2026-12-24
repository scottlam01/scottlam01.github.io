import type { Silhouette } from '../canvas-tools';
import { drawSoftCopy } from '../canvas-tools';
import { GLOW_GOLD, isVisible, packColor, SHADOW_COLOR, unpackColor } from '../colors';
import {
  HAND_FRAME_COUNT,
  HAND_FRAME_SIZE,
  LIGHT_DETAIL,
  SPARK_COLUMN,
  SPARK_ROW,
} from '../constants';
import type { SceneSize } from '../scene-size';
import type { Sprite } from '../sprites';
import { HAND_BREAKS_UP, SNAP } from '../timeline';
import { getSparkBrightness } from './burst';

const PIXELS_PER_FRAME = HAND_FRAME_SIZE * HAND_FRAME_SIZE;

// How the flat drawing gets depth: brighter pixels than this are glove, darker ones are outline,
// and the glove swells up over this many pixels to this height
const OUTLINE_BRIGHTNESS = 230;
const SWELL_WIDTH = 10;
const SWELL_HEIGHT = 9;
const SMOOTHING_PASSES = 9;
const DIAGONAL_STEP = 1.4;

// The spark burns this far in front of the drawing, and fades over this distance
const SPARK_HEIGHT = 13;
const SPARK_FALLOFF = 30;

// Pixels with more red than blue by this much are the drawn gold spark, not the glove
const GOLD_DIFFERENCE = 60;

// The gold glow is two blurs on top of each other. The hand that casts it is drawn far off
// to the side, so that only its glow lands on the screen.
const GLOW_BLURS = [10, 20];
const GLOW_OPACITY = 0.5;
const GLOW_FADE = 3;
const GLOW_OFFSET = 2000;

const SHADOW_FADE = 2.5;

/** One drawing of the hand with its depth: for each pixel, its height and which way it faces. */
export interface HandSurface {
  colors: Uint32Array;
  heights: Float32Array;
  slopesX: Float32Array;
  slopesY: Float32Array;
}

/** Works out the depth of every hand drawing. It is slow, so do it once after loading. */
export function createHandSurfaces(hand: Sprite): HandSurface[] {
  const surfaces: HandSurface[] = [];
  for (let frameIndex = 0; frameIndex < HAND_FRAME_COUNT; frameIndex++) {
    surfaces.push(createHandSurface(hand, frameIndex));
  }
  return surfaces;
}

function createHandSurface(hand: Sprite, frameIndex: number): HandSurface {
  const size = HAND_FRAME_SIZE;
  const colors = new Uint32Array(PIXELS_PER_FRAME);
  const distances = new Float32Array(PIXELS_PER_FRAME);

  // 1. Copy the drawing, and mark which pixels are glove and which are outline or empty
  for (let i = 0; i < PIXELS_PER_FRAME; i++) {
    const row = Math.floor(i / size);
    colors[i] = hand.pixels[row * hand.width + frameIndex * size + (i % size)];
    const [red, green, blue] = unpackColor(colors[i]);
    const isGlove = isVisible(colors[i]) && red + green + blue > OUTLINE_BRIGHTNESS;
    distances[i] = isGlove ? 99 : 0;
  }

  // 2. Measure how far each glove pixel is from an outline: once from the top, once from below
  for (let y = 1; y < size; y++) {
    for (let x = 1; x < size - 1; x++) {
      spreadDistance(distances, y * size + x, -1);
    }
  }
  for (let y = size - 2; y >= 0; y--) {
    for (let x = size - 2; x > 0; x--) {
      spreadDistance(distances, y * size + x, 1);
    }
  }

  // 3. Swell each finger up between its outlines, like a cushion
  let heights: Float32Array = distances.map((distance) => {
    const fromTop = 1 - Math.min(distance, SWELL_WIDTH) / SWELL_WIDTH;
    return SWELL_HEIGHT * Math.sqrt(1 - fromTop * fromTop);
  });

  // 4. Smooth it out by mixing each pixel with its neighbors
  for (let pass = 0; pass < SMOOTHING_PASSES; pass++) {
    const smoothed = heights.slice();
    for (let i = size + 1; i < PIXELS_PER_FRAME - size - 1; i++) {
      const neighbors = heights[i - 1] + heights[i + 1] + heights[i - size] + heights[i + size];
      smoothed[i] = (heights[i] * 2 + neighbors) / 6;
    }
    heights = smoothed;
  }

  // 5. The slope between neighbors tells which way the surface faces
  const slopesX = new Float32Array(PIXELS_PER_FRAME);
  const slopesY = new Float32Array(PIXELS_PER_FRAME);
  for (let i = size + 1; i < PIXELS_PER_FRAME - size - 1; i++) {
    slopesX[i] = (heights[i - 1] - heights[i + 1]) / 2;
    slopesY[i] = (heights[i - size] - heights[i + size]) / 2;
  }

  return { colors, heights, slopesX, slopesY };
}

// Shortens a pixel's distance if a neighbor that was already visited is closer to an outline.
// The direction is -1 when coming from the top left, and 1 when coming from the bottom right.
function spreadDistance(distances: Float32Array, i: number, direction: number) {
  const row = direction * HAND_FRAME_SIZE;
  distances[i] = Math.min(
    distances[i],
    distances[i + direction] + 1,
    distances[i + row] + 1,
    distances[i + row + direction] + DIAGONAL_STEP,
    distances[i + row - direction] + DIAGONAL_STEP,
  );
}

/**
 * Colors one hand drawing by the light that falls on it.
 * `curtainLight` is how much light bounces back off the curtain, from 0 to 1.
 */
export function lightHand(
  surface: HandSurface,
  sparkBrightness: number,
  curtainLight: number,
): Uint32Array {
  const litColors = new Uint32Array(PIXELS_PER_FRAME);
  for (let i = 0; i < PIXELS_PER_FRAME; i++) {
    const color = surface.colors[i];
    if (!isVisible(color)) {
      continue;
    }
    let [red, green, blue] = unpackColor(color);

    // Skip the drawn gold spark, because it is bright already
    if (red - blue < GOLD_DIFFERENCE) {
      // The direction this bit of surface faces, scaled to length 1
      const facingZ = 1 / Math.hypot(surface.slopesX[i], surface.slopesY[i], 1);
      const facingX = surface.slopesX[i] * facingZ;
      const facingY = surface.slopesY[i] * facingZ;

      // A soft lamp above and to the left
      const lamp = Math.max(0, -0.45 * facingX - 0.62 * facingY + 0.64 * facingZ);
      const base = 0.8 + 0.27 * lamp;

      // The spark lights what faces it, and less the further away it is
      const toSparkX = SPARK_COLUMN - (i % HAND_FRAME_SIZE);
      const toSparkY = SPARK_ROW - Math.floor(i / HAND_FRAME_SIZE);
      const toSparkZ = SPARK_HEIGHT - surface.heights[i];
      const distance = Math.hypot(toSparkX, toSparkY, toSparkZ);
      const facesSpark =
        (facingX * toSparkX + facingY * toSparkY + facingZ * toSparkZ) / distance;
      const falloff = 1 + (distance / SPARK_FALLOFF) ** 2;
      const spark = (sparkBrightness * 2.1 * Math.max(0, facesSpark)) / falloff;

      // Wine red light from the curtain falls on the edges that face away from the lamp
      const rim =
        curtainLight * Math.max(0, 0.75 * facingX + 0.5 * facingY) * (1 - facingZ) * 1.5;

      // Add it all up
      red = red * (base - 0.09 * curtainLight) + 255 * spark * 0.8 + 165 * rim;
      green = green * (base - 0.12 * curtainLight) + 205 * spark * 0.75 + 60 * rim;
      blue = blue * base + 110 * spark * 0.6 + 155 * rim;
    }

    litColors[i] = packColor(Math.min(255, red), Math.min(255, green), Math.min(255, blue));
  }
  return litColors;
}

/** Rounds a time down to a half frame. The hand and its shading only change that often. */
export function getHandBeat(frame: number): number {
  return Math.floor(frame * 2) / 2;
}

/** Which of the hand's drawings to show. */
export function getHandFrameIndex(frame: number): number {
  return Math.min(HAND_FRAME_COUNT - 1, Math.floor(frame));
}

export interface HandLayer {
  /** Draws the whole hand, lit for this moment. */
  draw(frame: number): void;
}

/** Draws the hand on its own canvas. */
export function createHandLayer(
  context: CanvasRenderingContext2D,
  surfaces: HandSurface[],
): HandLayer {
  const imageData = context.createImageData(HAND_FRAME_SIZE, HAND_FRAME_SIZE);
  const pixels = new Uint32Array(imageData.data.buffer);

  return {
    draw(frame) {
      // The light from the curtain comes up after the snap
      const beat = getHandBeat(frame);
      const curtainLight = Math.max(0, Math.min(1, (beat - SNAP) / 2));
      const surface = surfaces[getHandFrameIndex(beat)];
      pixels.set(lightHand(surface, getSparkBrightness(beat), curtainLight));
      context.putImageData(imageData, 0, 0);
    },
  };
}

/** Draws the hand's shadow on the curtain. It is largest when the spark is brightest. */
export function drawHandShadow(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  hand: Sprite,
  silhouette: Silhouette,
  frame: number,
): void {
  // It fades as the hand breaks up
  const beat = getHandBeat(frame);
  const fade = beat < HAND_BREAKS_UP ? 1 : 1 - (beat - HAND_BREAKS_UP) / SHADOW_FADE;
  if (fade <= 0) {
    return;
  }

  // Blur a black copy of the hand, further out the brighter the spark is
  const brightness = getSparkBrightness(frame);
  silhouette.trace(hand.image, getHandFrameIndex(beat), HAND_FRAME_SIZE, SHADOW_COLOR);
  drawSoftCopy(context, silhouette.canvas, {
    x: size.handLeft + 13 - 8 * brightness,
    y: size.handTop + 16 - 5 * brightness,
    size: HAND_FRAME_SIZE * size.handScale,
    grow: 1.12 + 0.42 * brightness,
    spread: 5 + 9 * brightness,
    opacity: 0.62 * fade,
  });
}

/** Draws the gold glow around the hand, similar to the glow of the countdown numbers. */
export function drawHandGlow(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  hand: Sprite,
  silhouette: Silhouette,
  frame: number,
): void {
  // It fades as the hand breaks up
  const beat = getHandBeat(frame);
  const fade =
    beat < HAND_BREAKS_UP ? 1 : Math.max(0, 1 - (frame - HAND_BREAKS_UP) / GLOW_FADE);
  if (fade === 0) {
    return;
  }

  // Canvas shadows ignore the canvas scale, so scale their numbers here
  silhouette.trace(hand.image, getHandFrameIndex(beat), HAND_FRAME_SIZE, GLOW_GOLD);
  const handSize = HAND_FRAME_SIZE * size.handScale;
  context.save();
  context.shadowColor = GLOW_GOLD;
  context.shadowOffsetX = GLOW_OFFSET * LIGHT_DETAIL;
  context.globalAlpha = GLOW_OPACITY * fade;
  for (const blur of GLOW_BLURS) {
    context.shadowBlur = blur * LIGHT_DETAIL;
    context.drawImage(
      silhouette.canvas,
      size.handLeft - GLOW_OFFSET,
      size.handTop,
      handSize,
      handSize,
    );
  }
  context.restore();
}

/** The colors of the last hand drawing at the moment it starts to break up. */
export function getLastHandColors(surfaces: HandSurface[]): Uint32Array {
  // Use the light of that moment only, so that the colors don't change as the hand breaks up
  return lightHand(surfaces[HAND_FRAME_COUNT - 1], getSparkBrightness(HAND_BREAKS_UP), 1);
}
