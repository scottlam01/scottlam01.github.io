import {
  BLACK_WINE,
  DARK_GOLD,
  mixColors,
  packColor,
  PALE_GOLD,
  STAGE_GOLD,
} from '../colors';
import { EDGE_PADDING } from '../constants';
import { clamp } from '../math';
import type { PixelGrid } from '../pixel-grid';
import { createPixelGrid } from '../pixel-grid';
import type { SceneSize } from '../scene-size';
import { FLIGHT_STARTS, SNAP } from '../timeline';

// The curtain's wine reds, from the bottom of a fold to its brightest edge. They are mixed into
// this many flat steps, so that it looks like pixel art instead of a smooth gradient.
const WINE_REDS = [
  [17, 5, 12],
  [26, 8, 18],
  [64, 16, 36],
  [104, 26, 52],
  [144, 43, 72],
] as const;
const WINE_STEP_COUNT = 14;

// The folds: two waves on top of each other, bent by a slow third one so that no two are alike.
// Brightness goes from 0 to 1.
const FOLD_FREQUENCY = 0.21;
const FOLD_BEND_FREQUENCY = 0.047;
const FOLD_BEND = 0.8;
const FOLD_BRIGHTNESS = 0.44;
const FOLD_CONTRAST = 0.3;
const FOLD_DETAIL_CONTRAST = 0.13;
const FOLD_DETAIL_OFFSET = 0.9;

// The folds are looked up this finely, and start this far to the left of the screen so that
// they can swing. The margin has to be wider than the sway and the push together.
const LOOKUPS_PER_PIXEL = 4;
const FOLD_MARGIN = 16;

// The curtain always sways a little, most at the bottom
const SWAY_WIDTH = 2.2;
const SWAY_SPEED = 0.35;
const SWAY_FREQUENCY = 0.018;

// The snap pushes it: a wave that runs outwards from the spark, moves the folds and lights them
const PUSH_SPEED = 26;
const PUSH_WIDTH = 60;
const PUSH_FADE = 0.07;
const PUSH_DISTANCE = 7;
const PUSH_BRIGHTNESS = 0.22;

// It gets darker towards the bottom, and every second pixel is a little brighter, like cloth
const DARKER_AT_BOTTOM = 0.2;
const WEAVE_BRIGHTNESS = 0.035;

// The stage lights go down for the spotlight. His shirt is wine red too, so without this it
// would be hard to see in front of the folds.
const LIGHTS_DIM_STARTS = FLIGHT_STARTS - 4;
const LIGHTS_DIM_LENGTH = 5;
const LIGHTS_DIM = 0.15;

// The hem hangs just below the floor line, but never this close to the bottom of the screen
const HEM_BELOW_FLOOR = 4;
const HEM_ABOVE_BOTTOM = EDGE_PADDING;
const HEM_WAVE = 2.2;

// The gold trim along the hem ends in fringe: a dark gap at every third pixel
const TRIM_HEIGHT = 5;
const FRINGE_HEIGHT = 3;
const FRINGE_SPACING = 3;
const TRIM_LIGHT_ABOVE = 0.5;
const TRIM_DARK_BELOW = 0.25;

/** The curtain's pixels, and what stays the same while the stage keeps its size. */
export interface Curtain {
  grid: PixelGrid;
  wineSteps: Uint32Array;
  foldBrightness: Float32Array;
  foldHems: Float32Array;
  /** How far each column sways right now. */
  sways: Float32Array;
  /** How strongly the snap pushes right now, for each whole distance from the spark. */
  pushes: Float32Array;
  /** The distance from the spark to each pixel, without the part after the point. */
  distances: Uint16Array;
}

/** Prepares the curtain for a stage of this size, so that every frame is only a few lookups. */
export function createCurtain(context: CanvasRenderingContext2D, size: SceneSize): Curtain {
  // Work out the shading and the hem of the folds along the whole width
  const foldCount = (size.width + 2 * FOLD_MARGIN) * LOOKUPS_PER_PIXEL;
  const foldBrightness = new Float32Array(foldCount);
  const foldHems = new Float32Array(foldCount);
  for (let i = 0; i < foldCount; i++) {
    const across = i / LOOKUPS_PER_PIXEL - FOLD_MARGIN;
    const phase = across * FOLD_FREQUENCY + FOLD_BEND * Math.sin(across * FOLD_BEND_FREQUENCY);
    foldBrightness[i] =
      FOLD_BRIGHTNESS +
      FOLD_CONTRAST * Math.sin(phase) +
      FOLD_DETAIL_CONTRAST * Math.sin(phase * 2 + FOLD_DETAIL_OFFSET);
    foldHems[i] = HEM_WAVE * Math.sin(phase);
  }

  // No pixel is further from the spark than the length of the diagonal
  const furthestDistance = Math.ceil(Math.hypot(size.width, size.height));

  return {
    grid: createPixelGrid(context, size.width, size.height),
    wineSteps: createWineSteps(),
    foldBrightness,
    foldHems,
    sways: new Float32Array(size.width),
    pushes: new Float32Array(furthestDistance + 1),
    distances: Uint16Array.from(size.distanceToSpark),
  };
}

function createWineSteps(): Uint32Array {
  // Spread the steps evenly over the wine reds, mixing the two closest ones
  const steps = new Uint32Array(WINE_STEP_COUNT);
  for (let i = 0; i < WINE_STEP_COUNT; i++) {
    const position = (i / (WINE_STEP_COUNT - 1)) * (WINE_REDS.length - 1);
    const darker = Math.min(WINE_REDS.length - 2, Math.floor(position));
    steps[i] = packColor(
      ...mixColors(WINE_REDS[darker], WINE_REDS[darker + 1], position - darker),
    );
  }
  return steps;
}

/** Paints the wine red curtain with its gold hem, and the dark floor in front of it. */
export function drawCurtain(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  curtain: Curtain,
  frame: number,
): void {
  const { grid, wineSteps, foldBrightness, foldHems, sways, pushes, distances } = curtain;
  const { width, height } = size;
  const { colors } = grid;

  // 1. Work out how it moves right now: the sway of each column, and the push of the snap
  const time = Math.max(0, frame - SNAP);
  for (let x = 0; x < width; x++) {
    sways[x] = SWAY_WIDTH * Math.sin(time * SWAY_SPEED + x * SWAY_FREQUENCY);
  }
  const pushStrength = Math.exp(-time * PUSH_FADE);
  for (let distance = 0; distance < pushes.length; distance++) {
    const fromWave = (distance - time * PUSH_SPEED) / PUSH_WIDTH;
    pushes[distance] = pushStrength * Math.exp(-fromWave * fromWave);
  }

  // 2. Dim the stage lights when he is about to fly in
  const dimming = LIGHTS_DIM * clamp((frame - LIGHTS_DIM_STARTS) / LIGHTS_DIM_LENGTH);

  // 3. Paint every pixel
  const hem = Math.min(height - HEM_ABOVE_BOTTOM, size.floorY + HEM_BELOW_FLOOR);
  const highestTrim = hem - HEM_WAVE - TRIM_HEIGHT;
  for (let y = 0; y < height; y++) {
    const share = y / height;
    const isOnlyCloth = y < highestTrim;
    const rowBrightness = -DARKER_AT_BOTTOM * share - dimming;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;

      // Find the part of the fold that hangs here. It swings further the lower it is.
      const push = pushes[distances[i]];
      const swing = share * (sways[x] + PUSH_DISTANCE * push);
      const fold = Math.floor((x + swing + FOLD_MARGIN) * LOOKUPS_PER_PIXEL);

      const weave = ((x + y) & 1) * WEAVE_BRIGHTNESS;
      const brightness = foldBrightness[fold] + PUSH_BRIGHTNESS * push + rowBrightness + weave;

      // Below the hem is the floor, the gold trim hangs along it, and the rest is cloth
      const bottom = isOnlyCloth ? height : hem + foldHems[fold];
      if (y > bottom) {
        colors[i] = BLACK_WINE;
      } else if (y > bottom - TRIM_HEIGHT && !isOnlyCloth) {
        const isFringeGap = y > bottom - FRINGE_HEIGHT && x % FRINGE_SPACING === 0;
        colors[i] = isFringeGap ? DARK_GOLD : getTrimColor(brightness);
      } else {
        const step = Math.floor(brightness * WINE_STEP_COUNT);
        colors[i] = wineSteps[Math.max(0, Math.min(WINE_STEP_COUNT - 1, step))];
      }
    }
  }

  context.putImageData(grid.imageData, 0, 0);
}

function getTrimColor(brightness: number): number {
  if (brightness > TRIM_LIGHT_ABOVE) {
    return PALE_GOLD;
  }
  return brightness > TRIM_DARK_BELOW ? STAGE_GOLD : DARK_GOLD;
}
