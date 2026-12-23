import type { SceneSize } from '../scene-size';
import { addStops } from '../canvas-tools';

// The wall's three purples, from the middle of the screen to the corners.
// `flash` is how strongly each one brightens when the spark goes off.
const WALL_COLORS = [
  { position: 0, color: [62, 38, 128], flash: 0.75 },
  { position: 0.45, color: [39, 24, 82], flash: 0.5 },
  { position: 1, color: [18, 12, 36], flash: 0.28 },
];
const FLASH_COLOR = [120, 84, 150];
const WALL_REACH = 0.56;

/** Paints the dark purple wall behind everything. The spark lights it up. */
export function drawWall(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  sparkBrightness: number,
): void {
  // Mix the light of the spark into each purple
  const stops = WALL_COLORS.map(({ position, color, flash }) => {
    const mixed = color.map((part, i) =>
      Math.floor(Math.min(255, part + flash * sparkBrightness * FLASH_COLOR[i])),
    );
    return [position, `rgb(${mixed.join(',')})`] as const;
  });

  // Paint it as one large round gradient
  const middleX = size.width / 2;
  const middleY = size.height / 2;
  const radius = Math.hypot(size.width, size.height) * WALL_REACH;
  context.globalAlpha = 1;
  context.fillStyle = addStops(
    context.createRadialGradient(middleX, middleY, 0, middleX, middleY, radius),
    stops,
  );
  context.fillRect(0, 0, size.width, size.height);
}
