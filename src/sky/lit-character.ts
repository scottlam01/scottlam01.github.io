import { getStreak } from './beam';
import type { CharacterFrame, Side } from './character-frames';
import {
  DRAWING_COUNT,
  DRAWING_HEIGHT,
  DRAWING_WIDTH,
  readCharacterFrames,
  SIDES,
} from './character-frames';
import type { GasLight, Light } from './gas-light';
import type { SkyFrame } from './sky-painter';

// Each drawing stays for this many seconds, like the animation in globals.css
const DRAWING_TIME = 0.12;

// The light on him changes this often, in seconds, and the color of the gas this much each time
const LIGHT_PAUSE = 0.06;
const GAS_SHARE = 0.25;

// How bright he is without any light on him
const DARK_BRIGHTNESS = 0.56;

// How much the gas on each side adds where it reaches him, and how much more on his very edge
const GAS_BRIGHTNESS = 0.62;
const GAS_EDGE = 40;

// How much the beam adds, and how much more on the edge that faces it
const BEAM_BRIGHTNESS = 0.5;
const BEAM_EDGE = 22;

// Light above 1 counts only this much, so that his face and clothes keep their details
const BRIGHT_SHARE = 0.3;

// A pixel is on the edge when at least this much light reaches it
const EDGE_REACH = 0.93;

// Where to look for the gas on each side, from the middle of him, in his widths and heights
const SIDE_PLACES: Record<Side, Array<{ x: number; y: number }>> = {
  left: [
    { x: -0.6, y: 0 },
    { x: -0.95, y: 0 },
  ],
  right: [
    { x: 0.6, y: 0 },
    { x: 0.95, y: 0 },
  ],
  above: [
    { x: -0.2, y: -0.8 },
    { x: 0.2, y: -0.8 },
  ],
  below: [
    { x: -0.2, y: 0.6 },
    { x: 0.2, y: 0.6 },
  ],
};

// Few steps of light suit pixel art better than a smooth change
const LIGHT_STEPS = 5;

/** What the character needs from the sky. */
export interface LitCharacterOptions {
  /** The element of the character. The lit drawing goes inside it. */
  element: HTMLElement;
  sheet: ImageBitmap;
  /** The noise that the beam is made of. */
  noise: Uint8Array;
  getGasLight: GasLight;
}

/** The character, lit by the sky around him. */
export interface LitCharacter {
  /** The shadow that he casts now. character-frames.ts explains its numbers. */
  readonly shadow: Uint8Array;
  /** Draws him again when it is time. */
  update(frame: SkyFrame): void;
  destroy(): void;
}

/**
 * Draws the character pixel by pixel. The gas around him lights his sides, and the beam lights him
 * from above.
 */
export function createLitCharacter({
  element,
  sheet,
  noise,
  getGasLight,
}: LitCharacterOptions): LitCharacter {
  const frames = readCharacterFrames(sheet);
  const canvas = document.createElement('canvas');
  canvas.width = DRAWING_WIDTH;
  canvas.height = DRAWING_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Failed to light the character, because there is no 2D canvas.');
  }
  const picture = context.createImageData(DRAWING_WIDTH, DRAWING_HEIGHT);
  element.append(canvas);

  let current = frames[0];
  let lastPaint = -1;
  const gasLights = new Map<Side, Light>();

  // Looks at the gas on each side of him
  function updateGasLights(frame: SkyFrame) {
    const middleY = frame.feetY - frame.characterHeight / 2;
    for (const side of SIDES) {
      const lights = SIDE_PLACES[side].map(({ x, y }) =>
        getGasLight(
          frame,
          frame.centerX + x * frame.characterWidth,
          middleY + y * frame.characterHeight,
        ),
      );
      const goal = mixLights(lights[0], lights[1], 0.5);
      gasLights.set(side, mixLights(gasLights.get(side) ?? goal, goal, GAS_SHARE));
    }
  }

  // The streaks pass over him, so each column has its own light
  function getBeamColor(frame: SkyFrame, x: number): number[] {
    const across = ((x + 0.5) / DRAWING_WIDTH - 0.5) * (frame.characterWidth / frame.beamWidth);
    const up = (frame.characterHeight * 0.6) / frame.beamWidth;
    const streak = getStreak(noise, across, up, frame.time);
    // Violet between the streaks, and warm white in them
    return [0.62 + 0.75 * streak, 0.46 + 0.72 * streak, 0.95 + 0.4 * streak];
  }

  function paint(frame: SkyFrame, { pixels, beamLight, gasLight }: CharacterFrame) {
    const sides = SIDES.map((side) => {
      const [red, green, blue, strength] = gasLights.get(side) ?? [0, 0, 0, 0];
      return { reach: gasLight[side], color: [red * strength, green * strength, blue * strength] };
    });

    for (let x = 0; x < DRAWING_WIDTH; x++) {
      const beam = { reach: beamLight, color: getBeamColor(frame, x) };
      for (let y = 0; y < DRAWING_HEIGHT; y++) {
        const index = y * DRAWING_WIDTH + x;
        const at = index * 4;
        picture.data[at + 3] = pixels[at + 3];
        if (pixels[at + 3] === 0) {
          continue;
        }

        // The light colors his drawing, and only his edges also get some light of their own
        const light = [DARK_BRIGHTNESS, DARK_BRIGHTNESS, DARK_BRIGHTNESS];
        const glow = [0, 0, 0];
        for (const { reach, color } of sides) {
          addLight(light, color, getSteps(reach[index]) * GAS_BRIGHTNESS);
          addLight(glow, color, reach[index] > EDGE_REACH ? GAS_EDGE : 0);
        }
        addLight(light, beam.color, getSteps(beam.reach[index]) * BEAM_BRIGHTNESS);
        addLight(glow, beam.color, beam.reach[index] > EDGE_REACH ? BEAM_EDGE : 0);
        const brightest = Math.max(...light);
        const hold = brightest > 1 ? (1 + (brightest - 1) * BRIGHT_SHARE) / brightest : 1;
        for (let channel = 0; channel < 3; channel++) {
          picture.data[at + channel] = pixels[at + channel] * light[channel] * hold + glow[channel];
        }
      }
    }
    context?.putImageData(picture, 0, 0);
  }

  return {
    get shadow() {
      return current.shadow;
    },

    update(frame) {
      const next = frames[Math.floor(frame.time / DRAWING_TIME) % DRAWING_COUNT];
      if (next === current && lastPaint >= 0 && frame.time - lastPaint < LIGHT_PAUSE) {
        return;
      }
      current = next;
      lastPaint = frame.time;
      updateGasLights(frame);
      paint(frame, current);
      // globals.css hides the plain drawing from now on
      element.dataset.lit = 'true';
    },

    destroy() {
      delete element.dataset.lit;
      canvas.remove();
    },
  };
}

function addLight(total: number[], color: number[], amount: number) {
  for (let channel = 0; channel < 3; channel++) {
    total[channel] += color[channel] * amount;
  }
}

function getSteps(reach: number): number {
  return Math.round(reach * LIGHT_STEPS) / LIGHT_STEPS;
}

// Goes from one light to another. A share of 0 gives the first, and 1 the second.
function mixLights(from: Light, to: Light, share: number): Light {
  const [red, green, blue, strength] = to.map(
    (goal, index) => from[index] + (goal - from[index]) * share,
  );
  return [red, green, blue, strength];
}
