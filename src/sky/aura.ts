import { DRAWING_HEIGHT, DRAWING_WIDTH } from './character-frames';

/** The room around the character for his glow and the orbs, in pixels of his drawing. */
export const AURA_ROOM = 24;

/** The size of a drawing of the character with that room. */
export const AURA_WIDTH = DRAWING_WIDTH + 2 * AURA_ROOM;
export const AURA_HEIGHT = DRAWING_HEIGHT + 2 * AURA_ROOM;

type Color = [red: number, green: number, blue: number];

// The colors of the two orbs, from the middle to the end of the tail
const ORBS = [
  { core: '#f6f0ff', bright: '#c9b3ff', strong: '#8b3dff', dark: '#46189c' },
  { core: '#fffbe6', bright: '#ffe08a', strong: '#f5b832', dark: '#8f5a08' },
];

// He glows violet on the left and gold on the right. The colors mix in a few steps between them.
const LEFT_GLOW: Color = [139, 61, 255];
const RIGHT_GLOW: Color = [245, 184, 50];
const MIX_WIDTH = 40;
const MIX_STEPS = 4;

// How strong the glow is up to each distance from him. The first ring is a bright line.
const LINE = { reach: 1.4, strength: 0.95, white: 0.55 };
const RINGS = [
  { reach: 3.5, strength: 0.75 },
  { reach: 7, strength: 0.35 },
];
const FADE = { reach: 15, strength: 0.2 };

// A step to a pixel at a corner is this long
const DIAGONAL = 1.4;

// How much of the glow's color lies on his edge, on the pixels behind it, and on the rest of him
const RIM = [0.62, 0.3, 0.07];

// The orbs circle around him on this tilted path, this fast, and faster while the visitor scrolls
const PATH = { width: 52, height: 17, tilt: 7 };
const TURN_SPEED = 1.5;
const EXTRA_TURN_SPEED = 4;

// Each orb is a ball with a tail of smaller balls that get darker
const BALL_SIZE = 5;
const TAIL_LENGTH = 26;
const TAIL_STEP = 0.055;
const TAIL_SIZE = 3.2;
const TAIL_SHRINK = 0.12;
const BRIGHT_TAIL = 7;
const STRONG_TAIL = 16;

// Orbs that have shrunk to less than this are gone
const SMALLEST_ORBS = 0.3;

/** The size of one drawing, in its own pixels. */
export interface DrawingSize {
  width: number;
  height: number;
}

const FLOATING_SIZE: DrawingSize = { width: DRAWING_WIDTH, height: DRAWING_HEIGHT };

/** The glow of one drawing of the character. */
export interface Glow {
  /** The light around him, with the room of the aura. */
  picture: HTMLCanvasElement;
  /** How much of the glow's color lies on each of his own pixels, from 0 to 1. */
  rim: Float32Array;
}

/** Draws the glow around one drawing of the character, from its red, green, blue and alpha. */
export function createGlow(
  pixels: Uint8ClampedArray,
  { width, height }: DrawingSize = FLOATING_SIZE,
): Glow {
  const auraWidth = width + 2 * AURA_ROOM;
  const auraHeight = height + 2 * AURA_ROOM;
  const distances = getDistances(pixels, width, height);
  const picture = document.createElement('canvas');
  picture.width = auraWidth;
  picture.height = auraHeight;
  const context = picture.getContext('2d');
  if (!context) {
    throw new Error('Failed to draw the glow of the character, because there is no 2D canvas.');
  }
  const image = context.createImageData(auraWidth, auraHeight);
  for (let index = 0; index < distances.length; index++) {
    const distance = distances[index];
    const strength = getStrength(distance);
    if (strength === 0) {
      continue;
    }
    const white = distance <= LINE.reach ? LINE.white : 0;
    const color = getGlowColor((index % auraWidth) - AURA_ROOM, width);
    for (let channel = 0; channel < 3; channel++) {
      image.data[index * 4 + channel] = color[channel] + (255 - color[channel]) * white;
    }
    image.data[index * 4 + 3] = strength * 255;
  }
  context.putImageData(image, 0, 0);
  return { picture, rim: createRim(pixels, width, height) };
}

/** The color of the glow in one column of a drawing that is this wide. */
export function getGlowColor(x: number, width: number = DRAWING_WIDTH): Color {
  const place = (x - width / 2) / MIX_WIDTH + 0.5;
  const share = Math.round(Math.max(0, Math.min(1, place)) * MIX_STEPS) / MIX_STEPS;
  const [red, green, blue] = LEFT_GLOW.map(
    (from, channel) => from + (RIGHT_GLOW[channel] - from) * share,
  );
  return [red, green, blue];
}

/** How far the orbs turn in this time. The energy goes from 0 to 1. */
export function getTurn(seconds: number, energy: number): number {
  return seconds * (TURN_SPEED + EXTRA_TURN_SPEED * energy);
}

/**
 * Draws the parts of the orbs that are in front of the character, or the ones behind him.
 *
 * @param size From 1 down to 0, while they shrink into him.
 */
export function drawOrbs(
  context: CanvasRenderingContext2D,
  turn: number,
  side: 'front' | 'behind',
  size = 1,
) {
  if (size < SMALLEST_ORBS) {
    return;
  }
  ORBS.forEach((colors, orb) => {
    // From the end of the tail to the ball, so that the ball is on top
    for (let step = TAIL_LENGTH; step >= 0; step--) {
      const angle = turn + (orb / ORBS.length) * 2 * Math.PI - step * TAIL_STEP;
      const isInFront = Math.sin(angle) > 0;
      if (isInFront !== (side === 'front')) {
        continue;
      }
      const x = Math.round(AURA_WIDTH / 2 + Math.cos(angle) * PATH.width * size);
      const height = Math.sin(angle) * PATH.height - Math.cos(angle) * PATH.tilt;
      const y = Math.round(AURA_HEIGHT / 2 + height * size);
      if (step === 0) {
        drawBall(context, x, y, colors, size);
        continue;
      }
      context.globalAlpha = 1 - step / (TAIL_LENGTH + 4);
      context.fillStyle = getTailColor(step, colors);
      fillDisk(context, x, y, Math.max(0, TAIL_SIZE - step * TAIL_SHRINK) * size);
      context.globalAlpha = 1;
    }
  });
}

/** Fills a round shape out of whole pixels. */
export function fillDisk(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const reach = Math.floor(size);
  for (let row = -reach; row <= reach; row++) {
    const half = Math.round(Math.sqrt(size * size - row * row));
    context.fillRect(x - half, y + row, half * 2 + 1, 1);
  }
}

function drawBall(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  { core, bright, strong }: (typeof ORBS)[number],
  size: number,
) {
  context.fillStyle = strong;
  fillDisk(context, x, y, BALL_SIZE * size);
  context.fillStyle = bright;
  fillDisk(context, x, y, (BALL_SIZE - 2) * size);
  if (size < 1) {
    return;
  }
  context.fillStyle = core;
  context.fillRect(x - 1, y - 2, 3, 3);
}

function getTailColor(step: number, { bright, strong, dark }: (typeof ORBS)[number]): string {
  if (step < BRIGHT_TAIL) {
    return bright;
  }
  return step < STRONG_TAIL ? strong : dark;
}

function getStrength(distance: number): number {
  if (distance === 0) {
    return 0;
  }
  if (distance <= LINE.reach) {
    return LINE.strength;
  }
  const ring = RINGS.find(({ reach }) => distance <= reach);
  if (ring) {
    return ring.strength;
  }
  const start = RINGS[RINGS.length - 1].reach;
  return FADE.strength * Math.max(0, 1 - (distance - start) / (FADE.reach - start));
}

// How far each place is from the nearest pixel of the character. One walk from the top left and one
// back from the bottom right are enough, because each place asks the neighbors before it.
function getDistances(pixels: Uint8ClampedArray, width: number, height: number): Float32Array {
  const auraWidth = width + 2 * AURA_ROOM;
  const distances = new Float32Array(auraWidth * (height + 2 * AURA_ROOM)).fill(auraWidth);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 0) {
        distances[(y + AURA_ROOM) * auraWidth + x + AURA_ROOM] = 0;
      }
    }
  }
  walk(1);
  walk(-1);
  return distances;

  function walk(direction: 1 | -1) {
    const first = direction === 1 ? 0 : distances.length - 1;
    for (let step = auraWidth + 1; step < distances.length; step++) {
      const index = first + step * direction;
      distances[index] = Math.min(
        distances[index],
        distances[index - direction] + 1,
        distances[index - auraWidth * direction] + 1,
        distances[index - (auraWidth + 1) * direction] + DIAGONAL,
        distances[index - (auraWidth - 1) * direction] + DIAGONAL,
      );
    }
  }
}

function createRim(pixels: Uint8ClampedArray, width: number, height: number): Float32Array {
  const [edge, behindEdge, rest] = RIM;
  const isEmpty = (x: number, y: number) =>
    x < 0 ||
    y < 0 ||
    x >= width ||
    y >= height ||
    pixels[(y * width + x) * 4 + 3] === 0;
  const isNearEmpty = (x: number, y: number, reach: number) =>
    isEmpty(x - reach, y) ||
    isEmpty(x + reach, y) ||
    isEmpty(x, y - reach) ||
    isEmpty(x, y + reach);

  const rim = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inside = isNearEmpty(x, y, 2) ? behindEdge : rest;
      rim[y * width + x] = isNearEmpty(x, y, 1) ? edge : inside;
    }
  }
  return rim;
}
