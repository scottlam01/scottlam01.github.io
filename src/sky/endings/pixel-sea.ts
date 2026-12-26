import type { Brush } from '../brush';
import { createBrush } from '../brush';
import { DRAWING_WIDTH } from '../character-frames';
import type { SkyFrame, Tap } from '../sky-painter';
import type { Ending } from './ending';
import { createPixelWater } from './pixel-water';
import { PIXEL_POINT_FRAGMENT_SHADER } from './pixelfx/water';
import { SPLASH_VERTEX_SHADER, TAP_COUNT } from './sea-shaders';

// A tap throws up this many drops, and they are gone after this many seconds
const SPLASH_COUNT = 46;
const SPLASH_TIME = 1.2;

// The water starts this far above the foot of the beam, as a part of half the galaxy's width
const WATER_TOP = 0.17;

// The pixels of the water are this part of the character's pixels
const PIXEL_PART = 0.5;

// A place that nobody touched yet
const NO_TAP = { x: 0, y: 0, age: -1 };

/**
 * A golden sea in pixel art that the beam lands on. It mirrors the light, and sends out rings where
 * the beam or the visitor touches it.
 */
export function createPixelSea(gl: WebGL2RenderingContext): Ending {
  const water = createPixelWater(gl);
  const splash = createBrush(gl, SPLASH_VERTEX_SHADER, PIXEL_POINT_FRAGMENT_SHADER);

  function setTaps(brush: Brush, frame: SkyFrame) {
    const taps = getWaterTaps(frame);
    for (let index = 0; index < TAP_COUNT; index++) {
      const { x, y, age } = taps[index] ?? NO_TAP;
      brush.setNumbers(`taps[${index}]`, x, y, age);
    }
  }

  return {
    rise: 0.15,
    reach: 0.4,
    footFlatness: 0.3,
    footSoftness: 0.3,
    prepare(frame) {
      if (!isSeaShown(frame)) {
        return;
      }
      const pixelSize = getPixelSize(frame);
      water.prepare(frame, pixelSize, (brush) => {
        brush.setNumber('pixelSize', pixelSize);
        setTaps(brush, frame);
      });
    },
    paint(frame) {
      if (!isSeaShown(frame)) {
        return;
      }
      // The water covers the gas, so that it looks deep
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      water.paint(frame);
      gl.blendFunc(gl.ONE, gl.ONE);
    },
    paintOver(frame) {
      const newTaps = getWaterTaps(frame).filter(({ age }) => age < SPLASH_TIME);
      if (newTaps.length === 0) {
        return;
      }
      splash.use(frame);
      splash.setNumber('pixelSize', getPixelSize(frame));
      for (const { x, y, age } of newTaps) {
        splash.setNumbers('tap', x, y, age);
        gl.drawArrays(gl.POINTS, 0, SPLASH_COUNT);
      }
    },
    destroy() {
      water.destroy();
      splash.destroy();
    },
  };
}

// The sea lies far below the top of the beam, so it often comes into view much later. Its far edge
// is where getSeaCorner in sea-shaders.ts puts it.
function isSeaShown({ centerY, feetY, beamWidth, galaxySize, shownHeight }: SkyFrame): boolean {
  const foot = (beamWidth * 1.08 + 0.05 * (centerY - feetY)) / galaxySize;
  const farEdge = centerY - galaxySize * (0.2 * Math.max(1, foot / 0.25) + 0.09);
  return farEdge < shownHeight;
}

function getPixelSize({ characterWidth, pixelRatio }: SkyFrame): number {
  // Whole pixels of the canvas, or some would come out larger than others. One is too small to look
  // like pixel art, unless the canvas itself is coarse.
  const size = (characterWidth / DRAWING_WIDTH) * PIXEL_PART * pixelRatio;
  return Math.max(pixelRatio < 1 ? 1 : 2, Math.round(size)) / pixelRatio;
}

// Only the water makes splashes, and it starts at the horizon
function getWaterTaps({ taps, galaxySize }: SkyFrame): Tap[] {
  return taps.filter(({ y }) => y > -galaxySize * WATER_TOP);
}
