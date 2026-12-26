import {
  AURA_HEIGHT,
  AURA_ROOM,
  AURA_WIDTH,
  createGlow,
  drawOrbs,
  fillDisk,
  getGlowColor,
  getTurn,
} from './aura';
import type { Glow } from './aura';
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

// The light of his eye, from the middle to the outside, in pixels
const EYE_COLOR = '#ffc21f';
const EYE_LIGHTS = [
  { size: 3, strength: 0.2 },
  { size: 5, strength: 0.1 },
  { size: 8, strength: 0.05 },
];

// A thin ray stands on his eye while the visitor scrolls. It is this long at full energy.
const RAY_COLOR = '#fff2b8';
const RAY_HEIGHT = 9;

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
 * from above. Two orbs circle around him, and he glows in their colors.
 */
export function createLitCharacter({
  element,
  sheet,
  noise,
  getGasLight,
}: LitCharacterOptions): LitCharacter {
  const frames = readCharacterFrames(sheet);
  const canvas = document.createElement('canvas');
  canvas.width = AURA_WIDTH;
  canvas.height = AURA_HEIGHT;
  const context = canvas.getContext('2d');
  // He gets new light less often than the orbs move, so he has a drawing of his own
  const body = document.createElement('canvas');
  body.width = DRAWING_WIDTH;
  body.height = DRAWING_HEIGHT;
  const bodyContext = body.getContext('2d');
  if (!context || !bodyContext) {
    throw new Error('Failed to light the character, because there is no 2D canvas.');
  }
  const picture = bodyContext.createImageData(DRAWING_WIDTH, DRAWING_HEIGHT);
  element.append(canvas);

  let current = frames[0];
  let lastPaint = -1;
  let lastTime = 0;
  let turn = 0;
  const glows = new Map<CharacterFrame, Glow>();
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

  // Each glow is made when its drawing comes up for the first time, so the page never waits long
  function getGlow(drawing: CharacterFrame): Glow {
    const glow = glows.get(drawing) ?? createGlow(drawing.pixels);
    glows.set(drawing, glow);
    return glow;
  }

  function paintBody(frame: SkyFrame, drawing: CharacterFrame) {
    const { pixels, beamLight, gasLight, eye } = drawing;
    const { rim } = getGlow(drawing);
    const sides = SIDES.map((side) => {
      const [red, green, blue, strength] = gasLights.get(side) ?? [0, 0, 0, 0];
      return { reach: gasLight[side], color: [red * strength, green * strength, blue * strength] };
    });

    for (let x = 0; x < DRAWING_WIDTH; x++) {
      const beam = { reach: beamLight, color: getBeamColor(frame, x) };
      const rimColor = getGlowColor(x);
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
        const brightest = Math.max(light[0], light[1], light[2]);
        const hold = brightest > 1 ? (1 + (brightest - 1) * BRIGHT_SHARE) / brightest : 1;
        for (let channel = 0; channel < 3; channel++) {
          const lit = pixels[at + channel] * light[channel] * hold + glow[channel];
          picture.data[at + channel] = lit + (rimColor[channel] - lit) * rim[index];
        }
      }
    }

    // His eye shines by itself, so it keeps its colors
    for (const index of eye) {
      for (let channel = 0; channel < 3; channel++) {
        picture.data[index * 4 + channel] = pixels[index * 4 + channel];
      }
    }
    bodyContext?.putImageData(picture, 0, 0);
  }

  // Puts everything together, from the back to the front
  function paint(energy: number) {
    if (!context) {
      return;
    }
    context.clearRect(0, 0, AURA_WIDTH, AURA_HEIGHT);
    context.drawImage(getGlow(current).picture, 0, 0);
    drawOrbs(context, turn, 'behind');
    context.drawImage(body, AURA_ROOM, AURA_ROOM);
    drawOrbs(context, turn, 'front');
    drawEyeLight(context, current.eye, energy);
  }

  return {
    get shadow() {
      return current.shadow;
    },

    update(frame) {
      turn += getTurn(frame.time - lastTime, frame.energy);
      lastTime = frame.time;
      const next = frames[Math.floor(frame.time / DRAWING_TIME) % DRAWING_COUNT];
      if (next !== current || lastPaint < 0 || frame.time - lastPaint >= LIGHT_PAUSE) {
        current = next;
        lastPaint = frame.time;
        updateGasLights(frame);
        paintBody(frame, current);
      }
      paint(frame.energy);
      // globals.css hides the plain drawing from now on
      element.dataset.lit = 'true';
    },

    destroy() {
      delete element.dataset.lit;
      canvas.remove();
    },
  };
}

// The eye lights the face around it, and gets a ray while the visitor scrolls
function drawEyeLight(context: CanvasRenderingContext2D, eye: number[], energy: number) {
  // His eyes are closed
  if (eye.length === 0) {
    return;
  }
  const x = AURA_ROOM + (eye[0] % DRAWING_WIDTH);
  const y = AURA_ROOM + Math.floor(eye[0] / DRAWING_WIDTH);
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = EYE_COLOR;
  for (const { size, strength } of EYE_LIGHTS) {
    context.globalAlpha = strength;
    fillDisk(context, x, y + 1, size);
  }
  const height = Math.round(RAY_HEIGHT * energy);
  context.globalAlpha = energy;
  context.fillStyle = RAY_COLOR;
  context.fillRect(x, y - 2 - height, 1, height);
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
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
