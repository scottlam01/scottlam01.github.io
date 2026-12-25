import { GAS_LAYERS, getPictureX, getScreensAbove } from './gas-layers';
import type { SkyFrame } from './sky-painter';

// Tiny copies of the pictures are enough to know the color of a place
const COPY_WIDTH = 24;
const COPY_HEIGHT = 32;

// Dark gas still gives this much light, from 0 to 1
const LEAST_LIGHT = 0.12;

// Above 1, the light has a stronger color than the gas
const COLORFULNESS = 1.7;

// Gas this bright gives all of its light
const FULL_BRIGHTNESS = 0.45;

/** A color with red, green and blue from 0 to 1, and how strong its light is from 0 to 1. */
export type Light = [red: number, green: number, blue: number, strength: number];

/** Tells the light of the gas at a place on the screen, in CSS pixels. */
export type GasLight = (frame: SkyFrame, x: number, y: number) => Light;

/** Reads the colors of the pictures once, so that looking them up later costs almost nothing. */
export function createGasLight(pictures: ImageBitmap[]): GasLight {
  const copies = pictures.map(readColors);

  return (frame, x, y) => {
    const across = getPictureX(frame, x);
    const color = [0, 0, 0];
    GAS_LAYERS.forEach((layer, index) => {
      const down = (y / frame.height + getScreensAbove(layer, frame)) / layer.screens;
      const [red, green, blue, cover] = lookUp(copies[index], across, down);
      [red, green, blue].forEach((value, channel) => {
        color[channel] = color[channel] * (1 - cover) + value * cover;
      });
    });

    // Keep the hue at full brightness, and hand over the brightness as strength
    const brightness = Math.max(...color, 0.01);
    const [red, green, blue] = color.map((value) => (value / brightness) ** COLORFULNESS);
    const strength = Math.min(1, brightness / FULL_BRIGHTNESS);
    return [red, green, blue, LEAST_LIGHT + (1 - LEAST_LIGHT) * strength];
  };
}

function readColors(picture: ImageBitmap): Uint8ClampedArray {
  const copy = document.createElement('canvas');
  copy.width = COPY_WIDTH;
  copy.height = COPY_HEIGHT;
  const context = copy.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Failed to read the colors of the sky, because there is no 2D canvas.');
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, COPY_WIDTH, COPY_HEIGHT);
  return context.getImageData(0, 0, COPY_WIDTH, COPY_HEIGHT).data;
}

// Blends the four pixels around a place. Past its ends a picture repeats as in a mirror.
function lookUp(colors: Uint8ClampedArray, across: number, down: number): number[] {
  const turned = Math.abs(down - 2 * Math.round(down / 2));
  const x = Math.max(0, Math.min(COPY_WIDTH - 1.001, across * COPY_WIDTH - 0.5));
  const y = Math.max(0, Math.min(COPY_HEIGHT - 1.001, turned * COPY_HEIGHT - 0.5));
  const left = Math.floor(x);
  const top = Math.floor(y);
  const first = (top * COPY_WIDTH + left) * 4;
  return [0, 1, 2, 3].map((channel) => {
    const at = first + channel;
    const upper = colors[at] * (left + 1 - x) + colors[at + 4] * (x - left);
    const below = at + COPY_WIDTH * 4;
    const lower = colors[below] * (left + 1 - x) + colors[below + 4] * (x - left);
    return (upper * (top + 1 - y) + lower * (y - top)) / 255;
  });
}
