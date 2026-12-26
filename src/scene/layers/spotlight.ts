import type { GradientStops } from '../canvas-tools';
import { drawGlow, fillOval, getContext, getLayeredOpacity } from '../canvas-tools';
import { DUST_COLOR } from '../colors';
import { EDGE_PADDING, LIGHT_DETAIL } from '../constants';
import { mix } from '../math';
import { noise } from '../random';
import type { SceneSize } from '../scene-size';

// The lamp hangs just above the screen and follows him most of the way, so the beam leans
const LAMP_Y = EDGE_PADDING - 2;
const SHADOW_LAMP_Y = EDGE_PADDING + 9;
const LAMP_FOLLOWS = 0.8;

// The beam: half its width at the lamp, and how much wider it is at the floor.
// It is drawn in strips this high, and fades out around the floor.
const BEAM_TOP_WIDTH = 5;
const BEAM_SPREAD = 66;
const BEAM_STRIP_HEIGHT = 0.5;
const BEAM_BELOW_FLOOR = 16;
const BEAM_FADE_ABOVE_FLOOR = 14;
const BEAM_PROFILE_WIDTH = 256;

// The beam is still a little wider below the floor than at it
const BEAM_COPY_SPREAD = 1.3;

const POOL_RADIUS_X = 84;
const POOL_RADIUS_Y = 24;
const POOL_STOPS: GradientStops = [
  [0, 'rgba(206,168,255,.6)'],
  [0.35, 'rgba(178,134,250,.44)'],
  [0.7, 'rgba(139,92,246,.14)'],
  [1, 'rgba(139,92,246,0)'],
];
const LAMP_STOPS: GradientStops = [
  [0, 'rgba(243,230,255,.75)'],
  [0.4, 'rgba(199,158,255,.24)'],
  [1, 'rgba(199,158,255,0)'],
];

/** How many bits of dust float in the beam. */
export const BEAM_DUST_COUNT = 18;

// The dust sinks from just below the lamp to just above the floor, then starts again at the top
const DUST_TOP = LAMP_Y + 16;
const DUST_GAPS = 24;
const DUST_START_SPREAD = 400;
const DUST_SWAY = 0.62;

// His shadow is several flat copies of his drawing that fan out from his feet
const SHADOW_COPIES = 11;
const SHADOW_FLATNESS = 0.26;
const SHADOW_SWAY_ANGLE = 2.4;

// Two dark ovals where his shoes meet the floor
const SHOE_SHADOWS = [
  { radiusX: 15, radiusY: 3, opacity: 0.18 },
  { radiusX: 11, radiusY: 2, opacity: 0.4 },
];

/** Where the beam shines at one moment. */
export interface Beam {
  lampX: number;
  floorX: number;
  /** From the lamp down to the floor. */
  height: number;
}

/** Draws the beam. `strength` is how bright it is, from 0 to 1. */
export type BeamPainter = (
  context: CanvasRenderingContext2D,
  size: SceneSize,
  beam: Beam,
  strength: number,
) => void;

/**
 * Prepares the drawing of the beam. It takes hundreds of strips, so once the beam points straight
 * down and stays there, one finished copy is used again and again.
 */
export function createBeamPainter(): BeamPainter {
  const profile = createBeamProfile();
  const copy = getContext(document.createElement('canvas'));
  let copyKey = '';

  return (context, size, beam, strength) => {
    if (beam.floorX !== size.middleX) {
      drawBeam(context, size, profile, beam, strength);
      return;
    }

    // Draw a new copy after the stage has changed its size
    const { canvas } = copy;
    const key = `${size.width} ${size.middleX} ${size.floorY}`;
    if (key !== copyKey) {
      copyKey = key;
      canvas.width = size.width * LIGHT_DETAIL;
      canvas.height = (size.floorY + BEAM_BELOW_FLOOR) * LIGHT_DETAIL;
      copy.scale(LIGHT_DETAIL, LIGHT_DETAIL);
      drawBeam(copy, size, profile, beam, 1);
    }

    // Only the part around the beam has anything in it
    const halfWidth = Math.ceil(BEAM_TOP_WIDTH + BEAM_SPREAD * BEAM_COPY_SPREAD);
    const left = Math.max(0, Math.floor(size.middleX) - halfWidth);
    const width = Math.min(size.width - left, 2 * halfWidth);
    const height = canvas.height / LIGHT_DETAIL;
    context.globalAlpha = strength;
    context.drawImage(
      canvas,
      left * LIGHT_DETAIL,
      0,
      width * LIGHT_DETAIL,
      canvas.height,
      left,
      0,
      width,
      height,
    );
  };
}

// Paints one row of the beam: bright in the middle, fading out at both sides
function createBeamProfile(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BEAM_PROFILE_WIDTH;
  canvas.height = 1;
  const context = getContext(canvas);
  const imageData = context.createImageData(BEAM_PROFILE_WIDTH, 1);
  const middle = (BEAM_PROFILE_WIDTH - 1) / 2;

  for (let x = 0; x < BEAM_PROFILE_WIDTH; x++) {
    const fromMiddle = Math.abs(x - middle) / middle;
    const opacity = (1 - fromMiddle * fromMiddle) ** 2;
    const color = [212 - 40 * fromMiddle, 180 - 50 * fromMiddle, 255, 255 * opacity];
    imageData.data.set(color, x * 4);
  }
  context.putImageData(imageData, 0, 0);
  return canvas;
}

// Where the lamp is while it lights this spot on the floor
function getLampX(size: SceneSize, floorX: number): number {
  return size.middleX + (floorX - size.middleX) * LAMP_FOLLOWS;
}

/** Works out the beam that lights this spot on the floor. */
export function getBeam(size: SceneSize, floorX: number): Beam {
  return { lampX: getLampX(size, floorX), floorX, height: size.floorY - LAMP_Y };
}

/** How far down the beam this height is: 0 at the lamp, 1 at the floor. */
export function getBeamProgress(beam: Beam, y: number): number {
  return (y - LAMP_Y) / beam.height;
}

/** The middle of the beam, this far down. */
export function getBeamMiddleX(beam: Beam, progress: number): number {
  return mix(beam.lampX, beam.floorX, progress);
}

/** Half the width of the beam, this far down. */
export function getBeamHalfWidth(progress: number): number {
  return BEAM_TOP_WIDTH + BEAM_SPREAD * progress;
}

/** How far a bit of dust has sunk in total. `time` counts from when the light came on. */
export function getDustFall(index: number, time: number): number {
  return noise(index, 31) * DUST_START_SPREAD + time * (0.12 + 0.2 * noise(index, 32));
}

/** How far dust sinks before it starts again at the top. */
export function getDustLoopLength(beam: Beam): number {
  return beam.height - DUST_GAPS;
}

/** Where a bit of dust floats once it has sunk this far below the top. */
export function getDustSpot(
  beam: Beam,
  index: number,
  time: number,
  fallen: number,
): { x: number; y: number } {
  const y = DUST_TOP + fallen;
  const progress = getBeamProgress(beam, y);
  const sway = Math.sin(noise(index, 33) * 6.3 + time * 0.035) * DUST_SWAY;
  return { x: getBeamMiddleX(beam, progress) + sway * getBeamHalfWidth(progress), y };
}

// Draws the beam strip by strip
function drawBeam(
  context: CanvasRenderingContext2D,
  { floorY }: SceneSize,
  profile: HTMLCanvasElement,
  beam: Beam,
  strength: number,
) {
  const beamEnd = floorY + BEAM_BELOW_FLOOR;
  for (let y = LAMP_Y; y < beamEnd; y += BEAM_STRIP_HEIGHT) {
    const progress = getBeamProgress(beam, y);
    const halfWidth = getBeamHalfWidth(progress);
    const x = getBeamMiddleX(beam, progress);
    let opacity = strength * (0.34 - 0.17 * Math.min(1, progress));
    if (y > floorY - BEAM_FADE_ABOVE_FLOOR) {
      const fadeLength = BEAM_BELOW_FLOOR + BEAM_FADE_ABOVE_FLOOR;
      opacity *= Math.max(0, (beamEnd - y) / fadeLength) ** 1.4;
    }
    context.globalAlpha = opacity;
    context.drawImage(profile, x - halfWidth, y, 2 * halfWidth, BEAM_STRIP_HEIGHT);
  }
}

/**
 * Draws the beam, the pool of light on the floor, the lamp and the dust in the light.
 * `time` counts from the moment the light came on, and `floorX` is where it points.
 */
export function drawSpotlight(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  paintBeam: BeamPainter,
  time: number,
  floorX: number,
): void {
  const { floorY } = size;
  const beam = getBeam(size, floorX);

  // It warms up quickly, then keeps a slight shimmer
  const strength = Math.min(1, 0.25 + time / 14) * (0.98 + 0.02 * Math.sin(time * 0.7));

  paintBeam(context, size, beam, strength);

  // The pool on the floor, and the lamp
  const pool = { x: floorX, y: floorY, radiusX: POOL_RADIUS_X, radiusY: POOL_RADIUS_Y };
  drawGlow(context, { ...pool, opacity: strength }, POOL_STOPS);
  const lamp = { x: beam.lampX, y: LAMP_Y, radiusX: 26, radiusY: 20 };
  drawGlow(context, { ...lamp, opacity: strength }, LAMP_STOPS);

  // Dust that sinks slowly, sways, and glints
  context.fillStyle = DUST_COLOR;
  const loopLength = getDustLoopLength(beam);
  for (let i = 0; i < BEAM_DUST_COUNT; i++) {
    const { x, y } = getDustSpot(beam, i, time, getDustFall(i, time) % loopLength);
    const radius = 0.35 + 0.3 * (i % 3);
    context.globalAlpha = strength * (0.25 + 0.3 * Math.sin(i * 1.7 + time * 0.12) ** 2);
    fillOval(context, x, y, radius, radius);
  }

  fadeOutAtBottom(context, size);
}

// On phones he stands so low that the pool would be cut off, so fade it out instead
function fadeOutAtBottom(context: CanvasRenderingContext2D, size: SceneSize) {
  const stageBottom = size.height - EDGE_PADDING;
  if (stageBottom - size.floorY >= POOL_RADIUS_Y) {
    return;
  }
  const fade = context.createLinearGradient(0, size.floorY, 0, stageBottom);
  fade.addColorStop(0, '#0000');
  fade.addColorStop(1, '#000');
  context.save();
  context.globalCompositeOperation = 'destination-out';
  context.globalAlpha = 1;
  context.fillStyle = fade;
  context.fillRect(0, size.floorY, size.width, size.height - size.floorY);
  context.restore();
}

/** A drawing that casts a shadow on the floor. */
export interface FloorShadow {
  image: HTMLImageElement;
  frame: { index: number; width: number; height: number };
  x: number;
  /** The column of the drawing that sits at `x`, and the row that touches the floor. */
  middleColumn: number;
  feetRow: number;
  /** How far off the floor he is. The higher, the softer the shadow. */
  height: number;
  strength: number;
}

/**
 * Draws a shadow on the floor by taking light away there. The copies fan out, so it is sharp
 * at the feet and soft at the head.
 */
export function drawFloorShadow(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  shadow: FloorShadow,
): void {
  const { frame, x, height } = shadow;
  const { floorY } = size;

  // The shadow points away from the lamp, plus a fixed lean to the left. Without the lean it
  // would look like a reflection when he stands still.
  const lampX = getLampX(size, x);
  const lean = ((x - lampX) / (floorY - SHADOW_LAMP_Y)) * 1.3 - 0.42;

  context.save();
  context.globalCompositeOperation = 'destination-out';
  context.globalAlpha = getLayeredOpacity(shadow.strength, SHADOW_COPIES);
  for (let i = 0; i < SHADOW_COPIES; i++) {
    // From -1 for the leftmost copy to 1 for the rightmost
    const fan = (i / (SHADOW_COPIES - 1) - 0.5) * 2;
    const skew = lean + fan * (0.1 + height * 0.002);
    const flatness = SHADOW_FLATNESS + 0.02 * Math.cos(i * SHADOW_SWAY_ANGLE);
    const drift = height * 0.12;
    const driftY = Math.sin(i * SHADOW_SWAY_ANGLE) * drift * 0.3;

    // Lay the drawing flat on the floor: flipped, squashed and leaning
    context.setTransform(
      LIGHT_DETAIL,
      0,
      -skew * LIGHT_DETAIL,
      -flatness * LIGHT_DETAIL,
      LIGHT_DETAIL * (x + fan * drift),
      LIGHT_DETAIL * (floorY + 1 + driftY),
    );
    context.drawImage(
      shadow.image,
      frame.index * frame.width,
      0,
      frame.width,
      frame.height,
      -shadow.middleColumn,
      -shadow.feetRow,
      frame.width,
      frame.height,
    );
  }

  // Darken the floor right under his shoes when he stands on it
  context.setTransform(LIGHT_DETAIL, 0, 0, LIGHT_DETAIL, 0, 0);
  if (height === 0) {
    for (const { radiusX, radiusY, opacity } of SHOE_SHADOWS) {
      context.globalAlpha = opacity;
      fillOval(context, x, floorY + 1, radiusX, radiusY);
    }
  }
  context.restore();
}
