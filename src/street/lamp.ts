import { getContext } from '../scene/canvas-tools';
import type { StreetLines } from './street-lines';

const IRON = '#0d0a18';
const IRON_MIDDLE = '#2b2145';
const IRON_LIGHT = '#8a74bd';
const BULB = '#f3e6ff';

// Rows and columns of his pixels. The pole stands behind him, close to the curb and in front of
// the dark alley. Its arm holds the lamp above his head.
const POLE_FROM_MIDDLE = 18;
const FOOT_BELOW_HORIZON = 52;
const ARM_TOP = 3;

// The rest is in pixels of the street
const LAMP_HALF_WIDTH = 20;
const POLE_HALF_WIDTH = 3;
const ROOM = 14;

/** A drawing of the lamp, and where its top left corner goes. */
export interface Lamp {
  image: HTMLCanvasElement;
  /** In pixels of the street, from the middle and from where the shops stand. */
  left: number;
  top: number;
}

/** Draws the street lamp behind him. The scene shines its light from the same place. */
export function createLamp(lines: StreetLines): Lamp {
  const { pixelSize, characterPixel, wallFoot, wallBelowHorizon } = lines;
  const toStreet = (length: number) => Math.round(length / pixelSize);

  // Start at the lamp's left side, and leave room for the foot of the pole on the right
  const left = -LAMP_HALF_WIDTH - 2;
  const top = toStreet(ARM_TOP * characterPixel - wallFoot);
  const foot = toStreet(FOOT_BELOW_HORIZON * characterPixel - wallBelowHorizon) - top;
  const pole = toStreet(POLE_FROM_MIDDLE * characterPixel) - left;
  const middle = -left;

  const image = document.createElement('canvas');
  image.width = pole + ROOM;
  image.height = foot + 2;
  const context = getContext(image);
  const fill = (color: string, x: number, y: number, width: number, height: number) => {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  };
  // A round bar of iron that catches the light on its left
  const fillBar = (halfWidth: number, y: number, height: number) => {
    fill(IRON, pole - halfWidth, y, 2 * halfWidth, height);
    fill(IRON_MIDDLE, pole - halfWidth + 1, y, halfWidth, height);
    fill(IRON_LIGHT, pole - halfWidth + 1, y, 1, height);
  };

  // The pole, with rings, and a base that gets wider in steps
  fillBar(POLE_HALF_WIDTH, 2, foot - 2);
  fillBar(POLE_HALF_WIDTH + 1, Math.round(foot * 0.45), 3);
  fillBar(POLE_HALF_WIDTH + 1, foot - 48, 3);
  fillBar(POLE_HALF_WIDTH + 2, foot - 42, 42);
  fillBar(POLE_HALF_WIDTH + 3, foot - 40, 2);
  fillBar(POLE_HALF_WIDTH + 4, foot - 9, 9);
  fillBar(POLE_HALF_WIDTH + 7, foot - 4, 5);
  fill(IRON_LIGHT, pole - POLE_HALF_WIDTH - 6, foot - 4, 2 * POLE_HALF_WIDTH + 12, 1);

  // The arm, with a curved brace in the corner
  fill(IRON, middle, 0, pole - middle + POLE_HALF_WIDTH, 5);
  fill(IRON_MIDDLE, middle, 1, pole - middle + POLE_HALF_WIDTH, 2);
  fill(IRON_LIGHT, middle, 1, pole - middle + POLE_HALF_WIDTH, 1);
  for (let i = 0; i < 18; i++) {
    const y = 5 + Math.round((i * i) / 17);
    fill(IRON_MIDDLE, pole - 20 + i, y, 2, 3);
    fill(IRON_LIGHT, pole - 20 + i, y, 1, 1);
  }

  // The lamp gets wider toward its bulb
  const rows = [8, 14, 17, 19, LAMP_HALF_WIDTH, LAMP_HALF_WIDTH];
  for (const [row, halfWidth] of rows.entries()) {
    fill(IRON, middle - halfWidth, row, 2 * halfWidth, 1);
    fill(IRON_MIDDLE, middle - halfWidth + 2, row, halfWidth, 1);
  }
  fill(IRON_LIGHT, middle - rows[0], 0, 2 * rows[0], 1);
  fill(IRON_LIGHT, middle - LAMP_HALF_WIDTH, 5, 2 * LAMP_HALF_WIDTH, 1);
  fill(BULB, middle - LAMP_HALF_WIDTH + 4, 6, 2 * LAMP_HALF_WIDTH - 8, 2);
  fill(BULB, middle - LAMP_HALF_WIDTH + 9, 8, 2 * LAMP_HALF_WIDTH - 18, 1);
  return { image, left, top };
}
