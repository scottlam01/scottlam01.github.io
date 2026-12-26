import { clearCanvas } from '../canvas-tools';
import { mix } from '../math';
import { noise } from '../random';
import type { SceneSize } from '../scene-size';

// One drop for this many columns of the scene. These few are close to the visitor, so they are
// long, fast and faint. The street draws the rest of the rain behind him.
const COLUMNS_PER_DROP = 7;
const DROP_LENGTH = 11;
const DROP_WIDTH = 0.4;
const DROP_COLOR = '#cdb8ff';

// Pixels in each animation frame, and how far the wind moves a drop for each pixel it falls
const FALL_SPEED = 26;
const WIND = -0.12;

/** Draws the rain in front of him. `strength` goes from 0 to 1. */
export function drawFrontRain(
  context: CanvasRenderingContext2D,
  { width, height, pixelSize }: SceneSize,
  time: number,
  strength: number,
): void {
  clearCanvas(context, pixelSize);
  context.fillStyle = DROP_COLOR;
  const dropCount = Math.round(width / COLUMNS_PER_DROP);
  const loop = height + DROP_LENGTH;
  for (let i = 0; i < dropCount; i++) {
    const speed = FALL_SPEED * mix(0.8, 1.2, noise(i, 41));
    const fallen = noise(i, 42) * loop + time * speed;
    const y = (fallen % loop) - DROP_LENGTH;

    // Each time it starts again, it falls somewhere else
    const round = Math.floor(fallen / loop);
    const x = noise(i, 43 + (round % 50)) * (width - WIND * height) + y * WIND;
    context.globalAlpha = strength * mix(0.1, 0.3, noise(i, 44));
    context.setTransform(pixelSize, 0, WIND * pixelSize, pixelSize, x * pixelSize, y * pixelSize);
    context.fillRect(0, 0, DROP_WIDTH, DROP_LENGTH);
  }
}
