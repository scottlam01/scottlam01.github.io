import { packColor } from '../scene/colors';
import { createPixelGrid } from '../scene/pixel-grid';
import { isOnCard } from './card-shape';
import { CREAM, DEEP_GOLD, GOLD, PALE_GOLD, WARM_GOLD } from './colors';
import { CARD_HEIGHT, CARD_WIDTH, GLINT_MARGIN } from './constants';
import { getFollowShare, limit } from './math';
import type { BadgePose } from './motion';
import { LEAN_ANGLE, LEAN_PITCH_ANGLE } from './motion';
import { createSurface } from './pixel-art';
import { BAND_REACH, drawGlint, getBandLight } from './pixelfx/light';

// The bands of light lean: they move this many pixels to the left with each row down
const BAND_SLANT = 0.55;
const CARD_MIDDLE = (CARD_WIDTH + CARD_HEIGHT * BAND_SLANT) / 2;

// At rest one band waits just past each corner. A full tilt carries one of them right across.
// Their thin second streaks point away from each other.
const BANDS = [
  { restingPlace: CARD_MIDDLE - 117, direction: 1 },
  { restingPlace: CARD_MIDDLE + 117, direction: -1 },
];
const TRAVEL = 205;
const LARGEST_TILT = 1.15;
const FOLLOW_RATE = 14;

// How much each kind of movement carries the bands along
const NOD_SHARE = 0.45;
const SWING_SHARE = 0.9;
const FLIP_SHARE = 0.8;

// The colors are packed as soon as this file loads, so this has to come before them
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

// The colors for each step of light, and stronger ones for the edge of the card
const CARD_LIGHT = [
  0,
  packLight(DEEP_GOLD, 0.34),
  packLight(DEEP_GOLD, 0.4),
  packLight(GOLD, 0.33),
  packLight(WARM_GOLD, 0.45),
];
const EDGE_LIGHT = [
  0,
  packLight(DEEP_GOLD, 0.8),
  packLight(GOLD, 0.9),
  packLight(PALE_GOLD, 1),
  packLight(CREAM, 1),
];

// The glints only show when the card looks at least this wide, and not in its corners
const NARROWEST_CARD = 0.8;
const CORNER_SPACE = 5;
const LONGEST_GLINT_ARM = 3;
const GLINT_COLORS = { middle: CREAM, arm: PALE_GOLD, tip: GOLD };

interface EdgeGlint {
  x: number;
  y: number;
  /** How long each arm of the star is. */
  arm: number;
}

/** The gold light on the card, and the glints on its edge. */
export interface GoldShine {
  /** The light on the card. */
  light: HTMLCanvasElement;
  /** The glints along the edge of the card, with GLINT_MARGIN of extra room on each side. */
  glints: HTMLCanvasElement;
  /** Goes up every time the light on the card looks different. */
  getLightVersion(): number;
  /** Whether there are any glints now. */
  hasGlints(): boolean;
  /** Goes up every time the glints look different. */
  getGlintVersion(): number;
  /** Moves the light along with the badge and draws it. */
  update(seconds: number, pose: BadgePose): void;
}

/** Makes bands of gold light that slide across the card as it tilts. */
export function createGoldShine(): GoldShine {
  const light = createSurface(CARD_WIDTH, CARD_HEIGHT);
  const lightGrid = createPixelGrid(light.context, CARD_WIDTH, CARD_HEIGHT);
  const glints = createSurface(CARD_WIDTH + GLINT_MARGIN * 2, CARD_HEIGHT + GLINT_MARGIN * 2);
  const lightColors = createLightColors();
  let place = 0;
  let shift = NaN;
  let lightVersion = 0;
  let glintKey = '';
  let glintVersion = 0;

  // Draws a glint wherever a band crosses the top or the bottom edge
  function drawGlints(pose: BadgePose) {
    const isWide = Math.abs(Math.cos(pose.turn * Math.PI)) >= NARROWEST_CARD;
    const spots = isWide ? BANDS.flatMap(({ restingPlace }) => getEdgeGlints(restingPlace)) : [];

    // They stay the same for many frames, so only draw them when they change
    const key = spots.map(({ x, y, arm }) => `${x},${y},${arm}`).join(' ');
    if (key === glintKey) {
      return;
    }
    glintKey = key;
    glintVersion++;
    glints.context.clearRect(0, 0, glints.canvas.width, glints.canvas.height);
    for (const { x, y, arm } of spots) {
      drawGlint(glints.context, GLINT_MARGIN + x, GLINT_MARGIN + y, arm, GLINT_COLORS);
    }
  }

  function getEdgeGlints(restingPlace: number): EdgeGlint[] {
    const topX = restingPlace + shift;
    const bottomX = topX - CARD_HEIGHT * BAND_SLANT;
    return [...getEdgeGlint(topX, 0), ...getEdgeGlint(bottomX, CARD_HEIGHT - 1)];
  }

  return {
    light: light.canvas,
    glints: glints.canvas,
    getLightVersion: () => lightVersion,
    hasGlints: () => glintKey !== '',
    getGlintVersion: () => glintVersion,

    update(seconds, pose) {
      // Carry the bands along with a little delay
      place += (getShiftGoal(pose) - place) * getFollowShare(FOLLOW_RATE, seconds);

      // The bands move in whole pixels, so they often stay where they are
      if (Math.round(place) === shift) {
        drawGlints(pose);
        return;
      }
      shift = Math.round(place);
      lightVersion++;

      // Draw the bands on the card
      lightGrid.colors.fill(0);
      for (const band of BANDS) {
        drawBand(lightGrid.colors, lightColors, band.restingPlace + shift, band.direction);
      }
      light.context.putImageData(lightGrid.imageData, 0, 0);

      drawGlints(pose);
    },
  };
}

// Packs a color such as #ffd66e with an opacity from 0 to 1
function packLight(color: string, opacity: number): number {
  if (!HEX_COLOR_PATTERN.test(color)) {
    throw new Error(`"${color}" is not a color with six hex digits.`);
  }
  const red = parseInt(color.slice(1, 3), 16);
  const green = parseInt(color.slice(3, 5), 16);
  const blue = parseInt(color.slice(5, 7), 16);

  // Swap the solid opacity in the highest bits for this one
  const solid = packColor(red, green, blue);
  return ((solid & 0xffffff) | (Math.round(opacity * 255) << 24)) >>> 0;
}

// Picks the set of colors for each pixel of the card, or null where there is no card
function createLightColors(): Array<number[] | null> {
  const lightColors: Array<number[] | null> = [];
  for (let y = 0; y < CARD_HEIGHT; y++) {
    for (let x = 0; x < CARD_WIDTH; x++) {
      const isInside =
        isOnCard(x - 1, y) && isOnCard(x + 1, y) && isOnCard(x, y - 1) && isOnCard(x, y + 1);
      if (!isOnCard(x, y)) {
        lightColors.push(null);
      } else {
        lightColors.push(isInside ? CARD_LIGHT : EDGE_LIGHT);
      }
    }
  }
  return lightColors;
}

// How far the bands should be from their resting places
function getShiftGoal(pose: BadgePose): number {
  // Tilting to the side carries them furthest, and nodding and swinging help
  const sideTilt = limit(pose.yaw / LEAN_ANGLE, -1, 1);
  const nod = limit(pose.pitch / LEAN_PITCH_ANGLE, -1, 1);
  const tilt = sideTilt + nod * NOD_SHARE + pose.angle * SWING_SHARE;

  // They also sweep across while the card flips, most when it is seen from the side
  const sweep = Math.abs(Math.sin(pose.turn * Math.PI)) * FLIP_SHARE;
  return (limit(tilt, -LARGEST_TILT, LARGEST_TILT) + sweep) * TRAVEL;
}

function drawBand(
  pixels: Uint32Array,
  lightColors: Array<number[] | null>,
  topX: number,
  direction: number,
) {
  for (let y = 0; y < CARD_HEIGHT; y++) {
    // Only visit the pixels that the band can reach in this row
    const middle = topX - y * BAND_SLANT;
    const firstX = Math.max(0, Math.ceil(middle - BAND_REACH));
    const lastX = Math.min(CARD_WIDTH - 1, Math.floor(middle + BAND_REACH));
    for (let x = firstX; x <= lastX; x++) {
      const i = y * CARD_WIDTH + x;
      const brightness = getBandLight((middle - x) * direction, x, y);
      const colors = lightColors[i];
      if (colors && brightness > 0) {
        pixels[i] = colors[brightness];
      }
    }
  }
}

// The glint at this place on the edge, or nothing close to a corner
function getEdgeGlint(x: number, y: number): EdgeGlint[] {
  if (x < CORNER_SPACE || x > CARD_WIDTH - 1 - CORNER_SPACE) {
    return [];
  }

  // Glints grow towards the middle of the edge
  const fromCorner = Math.min(x, CARD_WIDTH - x);
  const arm = Math.round(Math.min(LONGEST_GLINT_ARM, (fromCorner - 2) / 8));
  return [{ x: Math.floor(x), y, arm }];
}
