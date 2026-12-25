import type { EndingLayer } from './ending';
import { HALVES } from './spiral-path';
import { createSpiralStars } from './spiral-stars';

const STAR_COUNT = 9000;
const CLOUD_COUNT = 520;
const ARM_WIDTH = 1.3;
const SCATTER = 1.3;

/** A galaxy of fine stardust that is drawn up around the beam. */
export function createSpiralDustEnding(gl: WebGL2RenderingContext): EndingLayer {
  const stars = createSpiralStars(gl, STAR_COUNT, CLOUD_COUNT, ARM_WIDTH, SCATTER);
  return {
    reach: 0.5,
    paint(frame) {
      stars.paint(frame, HALVES.back);
    },
    paintOver(frame) {
      stars.paint(frame, HALVES.front);
    },
    destroy() {
      stars.destroy();
    },
  };
}
