// The sheet of the floating character has 6 by 6 drawings of this size
const SHEET_COLUMNS = 6;
const SHEET_ROWS = 6;

/** The size of one drawing of the floating character, in its own pixels. */
export const DRAWING_WIDTH = 84;
export const DRAWING_HEIGHT = 54;

/** How many drawings the animation has. */
export const DRAWING_COUNT = SHEET_COLUMNS * SHEET_ROWS;

// Light reaches this many pixels into him at full strength
const LIT_DEPTH = 2;

// After this many more pixels it is gone. The strong beam from above reaches farther than the gas.
const BEAM_FADE = 16;
const GAS_FADE = 9;

// Behind a gap, light from the sides brings back this much for each empty pixel
const GAP_LIGHT = 0.35;

// The edge of a shadow is this many pixels soft on each side
const SOFT_SIDE = 2;

// He blocks the beam fully where he is this many pixels thick
const FULL_THICKNESS = 9;

// The colors of his eyes in the sheet, as red, green and blue. Nothing else in it has them.
const EYE_COLORS = [
  [255, 194, 31],
  [255, 242, 184],
  [224, 123, 0],
];

/** The sides that light comes from. */
export const SIDES = ['left', 'right', 'above', 'below'] as const;

/** One of the sides that light comes from. */
export type Side = (typeof SIDES)[number];

/** One drawing of the character, and how light falls on it. */
export interface CharacterFrame {
  /** Red, green, blue and alpha of each pixel. */
  pixels: Uint8ClampedArray;
  /** How much of the beam reaches each pixel, from 0 in the shadow to 1. */
  beamLight: Float32Array;
  /** How much light of the gas on each side reaches each pixel, from 0 to 1. */
  gasLight: Record<Side, Float32Array>;
  /** The places of the pixels of his eye. There are none while it is closed. */
  eye: number[];
  /**
   * The shadow under him, as four numbers from 0 to 255 for each column: where it starts from the
   * top of the drawing to its bottom, how dark it is, and two that are not used.
   */
  shadow: Uint8Array;
}

/** Cuts the sheet into its drawings and works out the light on each of them once. */
export function readCharacterFrames(sheet: ImageBitmap): CharacterFrame[] {
  const copy = document.createElement('canvas');
  copy.width = DRAWING_WIDTH * SHEET_COLUMNS;
  copy.height = DRAWING_HEIGHT * SHEET_ROWS;
  const context = copy.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('Failed to read the drawings of the character: there is no 2D canvas.');
  }
  context.drawImage(sheet, 0, 0);

  return Array.from({ length: DRAWING_COUNT }, (_, index) => {
    const x = (index % SHEET_COLUMNS) * DRAWING_WIDTH;
    const y = Math.floor(index / SHEET_COLUMNS) * DRAWING_HEIGHT;
    return createFrame(context.getImageData(x, y, DRAWING_WIDTH, DRAWING_HEIGHT).data);
  });
}

function createFrame(pixels: Uint8ClampedArray): CharacterFrame {
  return {
    pixels,
    beamLight: followLight(pixels, 'above', BEAM_FADE),
    gasLight: {
      left: followLight(pixels, 'left', GAS_FADE),
      right: followLight(pixels, 'right', GAS_FADE),
      above: followLight(pixels, 'above', GAS_FADE),
      below: followLight(pixels, 'below', GAS_FADE),
    },
    eye: findEye(pixels),
    shadow: createShadow(pixels),
  };
}

function findEye(pixels: Uint8ClampedArray): number[] {
  const places: number[] = [];
  for (let index = 0; index < DRAWING_WIDTH * DRAWING_HEIGHT; index++) {
    const at = index * 4;
    const isEye = EYE_COLORS.some((color) =>
      color.every((part, channel) => pixels[at + channel] === part),
    );
    if (isEye) {
      places.push(index);
    }
  }
  return places;
}

// Follows the light from one side through each row or column. It gets weaker inside him.
function followLight(pixels: Uint8ClampedArray, side: Side, fade: number): Float32Array {
  const light = new Float32Array(DRAWING_WIDTH * DRAWING_HEIGHT);
  const isSideways = side === 'left' || side === 'right';
  const isBackward = side === 'right' || side === 'below';
  const lineCount = isSideways ? DRAWING_HEIGHT : DRAWING_WIDTH;
  const lineLength = isSideways ? DRAWING_WIDTH : DRAWING_HEIGHT;

  for (let line = 0; line < lineCount; line++) {
    let depth = 0;
    for (let step = 0; step < lineLength; step++) {
      const place = isBackward ? lineLength - 1 - step : step;
      const index = isSideways ? line * DRAWING_WIDTH + place : place * DRAWING_WIDTH + line;
      light[index] = 1 - Math.max(0, Math.min(1, (depth - LIT_DEPTH) / fade));
      const isFilled = pixels[index * 4 + 3] > 0;
      depth = isFilled ? depth + 1 : Math.max(0, depth - GAP_LIGHT);
    }
  }
  return soften(light);
}

// Mixes each place with the ones around it, so that shadows get soft edges. This runs for every
// pixel of every drawing, so it makes no lists.
function soften(light: Float32Array): Float32Array {
  const softened = new Float32Array(light.length);
  for (let y = 0; y < DRAWING_HEIGHT; y++) {
    const firstRow = Math.max(0, y - 1);
    const lastRow = Math.min(DRAWING_HEIGHT - 1, y + 1);
    for (let x = 0; x < DRAWING_WIDTH; x++) {
      const firstColumn = Math.max(0, x - SOFT_SIDE);
      const lastColumn = Math.min(DRAWING_WIDTH - 1, x + SOFT_SIDE);
      let total = 0;
      for (let row = firstRow; row <= lastRow; row++) {
        for (let column = firstColumn; column <= lastColumn; column++) {
          total += light[row * DRAWING_WIDTH + column];
        }
      }
      const count = (lastRow - firstRow + 1) * (lastColumn - firstColumn + 1);
      softened[y * DRAWING_WIDTH + x] = total / count;
    }
  }
  return softened;
}

function createShadow(pixels: Uint8ClampedArray): Uint8Array {
  const bottoms: number[] = [];
  const thicknesses: number[] = [];
  for (let x = 0; x < DRAWING_WIDTH; x++) {
    let bottom = 0;
    let thickness = 0;
    for (let y = 0; y < DRAWING_HEIGHT; y++) {
      if (pixels[(y * DRAWING_WIDTH + x) * 4 + 3] > 0) {
        bottom = y + 1;
        thickness++;
      }
    }
    bottoms.push(bottom);
    thicknesses.push(thickness);
  }

  const shadow = new Uint8Array(DRAWING_WIDTH * 4);
  for (let x = 0; x < DRAWING_WIDTH; x++) {
    const neighbors = getNeighbors(x);
    // Empty columns take the height of the ones beside them, so the edge doesn't jump
    const filled = neighbors.filter((column) => thicknesses[column] > 0);
    const bottom = getAverage(filled.map((column) => bottoms[column]));
    const darkness = getAverage(
      neighbors.map((column) => Math.min(1, thicknesses[column] / FULL_THICKNESS)),
    );
    shadow[x * 4] = Math.round((bottom / DRAWING_HEIGHT) * 255);
    shadow[x * 4 + 1] = Math.round(darkness * 255);
  }
  return shadow;
}

function getAverage(numbers: number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0) / Math.max(1, numbers.length);
}

function getNeighbors(x: number): number[] {
  const first = Math.max(0, x - SOFT_SIDE);
  const last = Math.min(DRAWING_WIDTH - 1, x + SOFT_SIDE);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
