import type { SkyFrame } from './sky-painter';

/** One picture of the gas. */
export interface GasLayer {
  /** Its file in public/sky, and its name in the shader. */
  name: string;
  /** How tall it is, in screens. */
  screens: number;
  /** How many screens it moves down while the section passes by one screen of the page. */
  passSpeed: number;
}

/** The pictures of the gas, from back to front. The near ones are taller, so they move faster. */
export const GAS_LAYERS: GasLayer[] = [
  { name: 'far', screens: 2.1, passSpeed: 1.15 },
  { name: 'gold', screens: 2.45, passSpeed: 1.3 },
  { name: 'near', screens: 3.5, passSpeed: 1.6 },
];

// The gas is a little wider than the screen, so that the mouse can move it
const EXTRA_WIDTH = 1.06;

// The pictures are three wide by four tall
const PICTURE_ASPECT = 0.75;

// A narrow screen shows a part of each picture, this far from its left edge to its right edge
const NARROW_PART = 0.62;

// How far the mouse moves a picture for each screen that it is taller than two, in CSS pixels
const MOUSE_REACH = 10;

/** Tells how many screens of a picture are above the screen. It starts at the bottom. */
export function getScreensAbove(layer: GasLayer, frame: SkyFrame): number {
  const mouse = (frame.mouseY * (layer.screens - 2) * MOUSE_REACH) / frame.height;
  return (layer.screens - 1) * (1 - frame.climb) - frame.pass * layer.passSpeed + mouse;
}

/** Tells how far the mouse moves a picture sideways, as a part of its width. */
export function getMouseShift(layer: GasLayer, frame: SkyFrame): number {
  return frame.mouseX * (layer.screens - 2) * MOUSE_REACH * getPicturePlace(frame).scale;
}

/**
 * Tells which part of the pictures the screen shows from left to right. Multiply a place on the
 * screen by the scale and add the start.
 */
export function getPicturePlace({ width, height, isWide }: SkyFrame): {
  scale: number;
  start: number;
} {
  const shown = width * EXTRA_WIDTH;
  // All the pictures use the height of the first one here, so that they stay together
  const tallWidth = height * GAS_LAYERS[0].screens * PICTURE_ASPECT;
  const full = isWide ? shown : Math.max(shown, tallWidth);
  const left = (shown - width) / 2 + (full - shown) * NARROW_PART;
  return { scale: 1 / full, start: left / full };
}

// On wide screens the left side borrows gas from the middle of the pictures, because their own left
// side is almost empty. 1 changes nothing, and less borrows more.
const LEFT_PULL = 0.74;

/** Tells how much the left side of the screen borrows. The shader needs it too. */
export function getLeftPull(frame: SkyFrame): number {
  return frame.isWide ? LEFT_PULL : 1;
}

/** Tells which place of a picture is at a place on the screen, from 0 at its left edge to 1. */
export function getPictureX(frame: SkyFrame, x: number): number {
  const { scale, start } = getPicturePlace(frame);
  return Math.max(0, x * scale + start) ** getLeftPull(frame);
}
