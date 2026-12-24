import type { GradientStops } from '../canvas-tools';
import { addStops, clearCanvas, getContext } from '../canvas-tools';
import type { Color } from '../colors';
import { CREAM, GOLD, isVisible, mixColors, unpackColor } from '../colors';
import { HAND_FRAME_SIZE } from '../constants';
import { clamp, mix, smooth } from '../math';
import { scatter } from '../random';
import type { SceneSize } from '../scene-size';
import { DUST_GONE } from '../timeline';
import type { DustMoment, GrainPath, MotePath, Spot } from './dust-motion';
import {
  createGrainPath,
  createMotePath,
  getBeamLight,
  getDustMoment,
  getMoteSpot,
  getSpiralSpot,
} from './dust-motion';
import { getFlyerY } from './flight';
import type { HandSurface } from './hand';
import { getLastHandColors } from './hand';
import { BEAM_DUST_COUNT } from './spotlight';

// Most pixels are powder that fades quickly. The rest are motes that stay in the air.
const MOTE_COUNT = 430;
const POWDER_LIFETIME = 1.6;
const POWDER_EXTRA_LIFETIME = 2.6;
const POWDER_SMALLEST_SHARE = 0.4;

// The motes go out one by one from this frame on. The last few stay on as dust in the beam.
const MOTES_START_ENDING = 24;
const MOTES_ENDING_LENGTH = 21;
const MOTE_FADE_LENGTH = 8;
const LAST_MOTE_FADE_LENGTH = 5;

// The colors a pixel passes through as it warms up, in this many steps
const CREAM_PARTS: Color = unpackColor(CREAM);
const GOLD_PARTS: Color = unpackColor(GOLD);
const DEEP_GOLD_PARTS: Color = [229, 181, 68];
const DEEP_GOLD_SHARE = 0.3;
const WARM_STEPS = 10;
const LAST_WARM_STEP = WARM_STEPS - 1;

// It turns cream this long before it leaves the hand, and takes this long to reach gold
const KINDLE_LENGTH = 0.8;
const WARM_LENGTH = 6;

// A mote changes from a pixel of the hand to its own size in this time, and to this in the beam
const SETTLE_LENGTH = 3;
const SIZE_IN_BEAM = 0.8;

// Keeps his face clear, measured from the middle of his drawing
const FACE_OFFSET_X = -18;
const FACE_OFFSET_Y = -4;
const FACE_RADIUS = 15;
const FACE_FADE = 9;

// The glow around a mote, and the size it is painted at
const GLOW_CANVAS_SIZE = 32;
const GLOW_RADIUS = 3.4;
const GLOW_OPACITY = 0.34;
const GLOW_STOPS: GradientStops = [
  [0, 'rgba(255,214,110,1)'],
  [0.35, 'rgba(255,214,110,.38)'],
  [1, 'rgba(229,181,68,0)'],
];

// Some motes open into a small star with a bigger glow
const STAR_SHARE = 0.1;
const STAR_GLOW_GROWTH = 1.5;
const STAR_LENGTH = 3;
const STAR_OPACITY = 0.7;

/** A grain that stays in the air and ends up in the beam. */
interface Mote extends MotePath {
  size: number;
  glowRadius: number;
  twinkleSpeed: number;
  isStar: boolean;
}

/** One pixel of the hand. */
interface Grain extends GrainPath {
  column: number;
  row: number;
  /** Its colors from the hand to gold. The first one is its color in the hand drawing. */
  colors: string[];
  /** When it has faded away, and how long the fade takes. */
  endsAt: number;
  fadeLength: number;
  /** Null for powder. */
  mote: Mote | null;
}

export interface Dust {
  grains: Grain[];
  glow: HTMLCanvasElement;
}

/** Turns every pixel of the last hand drawing into a grain of powder or a mote. */
export function createDust(surfaces: HandSurface[]): Dust {
  // Find the pixels that show
  const colors = getLastHandColors(surfaces);
  const pixelIndexes: number[] = [];
  for (let i = 0; i < colors.length; i++) {
    if (isVisible(colors[i])) {
      pixelIndexes.push(i);
    }
  }

  // Pick the motes evenly from the whole hand
  const pixelsPerMote = Math.max(1, pixelIndexes.length / MOTE_COUNT);
  const grains: Grain[] = [];
  let moteCount = 0;
  for (let i = 0; i < pixelIndexes.length; i++) {
    const pixelIndex = pixelIndexes[i];
    let moteIndex: number | null = null;
    if (Math.floor((i + 1) / pixelsPerMote) > Math.floor(i / pixelsPerMote)) {
      moteIndex = moteCount;
      moteCount++;
    }
    grains.push(createGrain(pixelIndex, colors[pixelIndex], i, moteIndex));
  }
  return { grains, glow: createGlow() };
}

function createGrain(
  pixelIndex: number,
  color: number,
  grainIndex: number,
  moteIndex: number | null,
): Grain {
  // Fixed random numbers, so that each grain always moves the same way. Keys go up to 12.
  const random = (key: number) => scatter(grainIndex * 13 + key);
  const column = pixelIndex % HAND_FRAME_SIZE;
  const row = Math.floor(pixelIndex / HAND_FRAME_SIZE);
  const path = createGrainPath(column, row, random);
  const colors = createWarmColors(unpackColor(color), random(6));

  // Powder starts to fade as soon as it leaves the hand
  if (moteIndex === null) {
    const fadeLength = POWDER_LIFETIME + POWDER_EXTRA_LIFETIME * random(5) ** 2;
    const endsAt = path.startsAt + fadeLength;
    return { ...path, column, row, colors, endsAt, fadeLength, mote: null };
  }

  // A few motes, spread over the hand, take the places of the dust in the beam and stay to the
  // end. The others get the numbers after those.
  const isLastMote = (moteIndex * BEAM_DUST_COUNT) % MOTE_COUNT < BEAM_DUST_COUNT;
  const dustIndex = isLastMote
    ? Math.floor((moteIndex * BEAM_DUST_COUNT) / MOTE_COUNT)
    : BEAM_DUST_COUNT + moteIndex;
  const isStar = random(12) < STAR_SHARE;
  const size = 0.7 + 0.6 * random(11) ** 2;

  return {
    ...path,
    column,
    row,
    colors,
    endsAt: isLastMote ? DUST_GONE : MOTES_START_ENDING + MOTES_ENDING_LENGTH * random(10) ** 0.8,
    fadeLength: isLastMote ? LAST_MOTE_FADE_LENGTH : MOTE_FADE_LENGTH,
    mote: {
      ...createMotePath(column, row, dustIndex, random),
      size,
      glowRadius: GLOW_RADIUS * size * (isStar ? STAR_GLOW_GROWTH : 1),
      twinkleSpeed: 0.35 + 0.35 * random(10),
      isStar,
    },
  };
}

// Mixes the colors from the hand's own, over cream, to gold
function createWarmColors(handColor: Color, variation: number): string[] {
  const lastColor = variation < DEEP_GOLD_SHARE ? DEEP_GOLD_PARTS : GOLD_PARTS;
  const colors: string[] = [];
  for (let step = 0; step < WARM_STEPS; step++) {
    // The first half goes to cream, the second half to gold
    const progress = (step / LAST_WARM_STEP) * 2;
    const [from, to] = progress < 1 ? [handColor, CREAM_PARTS] : [CREAM_PARTS, lastColor];
    const share = progress < 1 ? progress : progress - 1;
    const parts = mixColors(from, to, share).map(Math.round);
    colors.push(`rgb(${parts.join(',')})`);
  }
  return colors;
}

// Paints the glow once, so that it only has to be copied for each mote
function createGlow(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = GLOW_CANVAS_SIZE;
  canvas.height = GLOW_CANVAS_SIZE;
  const context = getContext(canvas);
  const middle = GLOW_CANVAS_SIZE / 2;
  const shading = context.createRadialGradient(middle, middle, 0, middle, middle, middle);
  context.fillStyle = addStops(shading, GLOW_STOPS);
  context.fillRect(0, 0, GLOW_CANVAS_SIZE, GLOW_CANVAS_SIZE);
  return canvas;
}

/** Draws the part of the hand that is still there, with a warm edge where it dissolves. */
export function drawCrumblingHand(
  context: CanvasRenderingContext2D,
  { grains }: Dust,
  frame: number,
): void {
  context.clearRect(0, 0, HAND_FRAME_SIZE, HAND_FRAME_SIZE);
  for (const grain of grains) {
    if (frame < grain.startsAt) {
      context.fillStyle = getGrainColor(grain, frame);
      context.fillRect(grain.column, grain.row, 1, 1);
    }
  }
}

// It turns cream just before it leaves the hand, and slowly gold after that
function getGrainColor(grain: Grain, frame: number): string {
  const age = frame - grain.startsAt;
  const kindled = clamp(1 + age / KINDLE_LENGTH);
  const warmed = clamp(age / WARM_LENGTH);
  return grain.colors[Math.round(((kindled + warmed) / 2) * LAST_WARM_STEP)];
}

/** Draws the powder and the motes: the spiral, his wake, and the way into the beam. */
export function drawDust(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  { grains, glow }: Dust,
  frame: number,
): void {
  clearCanvas(context, size.pixelSize);
  const moment = getDustMoment(size, frame);

  // His face, which the motes stay away from
  const face = {
    x: moment.flyerX + FACE_OFFSET_X,
    y: getFlyerY(size, moment.flyerX) + FACE_OFFSET_Y,
  };

  for (const grain of grains) {
    // Skip it while it is still part of the hand, and after it has faded
    if (frame < grain.startsAt || frame >= grain.endsAt) {
      continue;
    }

    if (grain.mote) {
      drawMote(context, moment, glow, face, grain, grain.mote);
    } else {
      // Powder shrinks as it fades
      const opacity = smooth((grain.endsAt - frame) / grain.fadeLength);
      context.fillStyle = getGrainColor(grain, frame);
      context.globalAlpha = opacity;
      const width = size.handScale * mix(POWDER_SMALLEST_SHARE, 1, opacity);
      drawSquare(context, size, getSpiralSpot(moment, grain, frame), width);
    }
  }
}

function drawMote(
  context: CanvasRenderingContext2D,
  moment: DustMoment,
  glow: HTMLCanvasElement,
  face: Spot,
  grain: Grain,
  mote: Mote,
) {
  const { size, frame } = moment;
  const spot = getMoteSpot(moment, grain, mote);
  const { x, y, gathered } = spot;

  // 1. It twinkles slowly, shines brighter inside the beam, and stays away from his face
  const settled = smooth((frame - grain.startsAt) / SETTLE_LENGTH);
  const twinkle = 0.5 + 0.5 * Math.sin(grain.bobStart + frame * mote.twinkleSpeed);
  const lit = getBeamLight(moment, spot);
  const fade = smooth((grain.endsAt - frame) / grain.fadeLength);
  const faceDistance = Math.hypot(x - face.x, y - face.y);
  const opacity =
    fade *
    mix(1, 0.4 + 0.45 * twinkle + 0.3 * lit, settled) *
    clamp((faceDistance - FACE_RADIUS) / FACE_FADE);

  // 2. The soft glow, which gets weaker in the beam
  const { glowRadius } = mote;
  const shine = settled * (GLOW_OPACITY + 0.2 * lit) * (1 - 0.6 * gathered);
  context.globalAlpha = Math.min(1, opacity * shine);
  context.drawImage(glow, x - glowRadius, y - glowRadius, glowRadius * 2, glowRadius * 2);

  // 3. The mote itself. In the beam it cools back to cream, to match the dust there.
  const width = mix(size.handScale, mix(mote.size, SIZE_IN_BEAM, gathered), settled);
  if (gathered > 0) {
    context.fillStyle = grain.colors[Math.round(LAST_WARM_STEP * (1 - gathered / 2))];
  } else {
    context.fillStyle = getGrainColor(grain, frame);
  }
  context.globalAlpha = Math.min(1, opacity);
  drawSquare(context, size, spot, width);

  // 4. A star opens and closes as it twinkles
  if (mote.isStar) {
    const length = width * STAR_LENGTH;
    const starOpacity = opacity * settled * twinkle * STAR_OPACITY * (1 - gathered);
    context.globalAlpha = Math.min(1, starOpacity);
    context.fillRect(x - length / 2, y - width / 2, length, width);
    context.fillRect(x - width / 2, y - length / 2, width, length);
  }
}

// Draws a square around a spot, on whole screen pixels so that it stays sharp
function drawSquare(
  context: CanvasRenderingContext2D,
  { pixelSize }: SceneSize,
  { x, y }: Spot,
  side: number,
) {
  const left = Math.round((x - side / 2) * pixelSize) / pixelSize;
  const top = Math.round((y - side / 2) * pixelSize) / pixelSize;
  const sharpSide = Math.max(1, Math.round(side * pixelSize)) / pixelSize;
  context.fillRect(left, top, sharpSide, sharpSide);
}
