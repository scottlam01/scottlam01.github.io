import type { Swing } from './swing';
import { CLIP_POINT, getCardAngle } from './swing';

// The line starts this many art pixels inside the clip, so there is never a gap
const START_INSIDE_CLIP = 3;

// Each piece between two strap points is drawn as this many short straight parts
const PARTS_PER_PIECE = 8;

// Enough slices for the longest strap
const LONGEST_LINE = 420;

/** One spot on the middle line of the strap, and the direction of the line there. */
export interface StrapSpot {
  x: number;
  y: number;
  directionX: number;
  directionY: number;
}

/**
 * Follows the middle of the strap from the clip up to its top. It gives one spot for every art
 * pixel along the way.
 */
export function getStrapLine(swing: Swing): StrapSpot[] {
  const { x, y } = swing;
  const { scale } = swing.size;
  const angle = getCardAngle(swing);
  const spots: StrapSpot[] = [];

  let lastX = x[CLIP_POINT] + Math.sin(angle) * START_INSIDE_CLIP * scale;
  let lastY = y[CLIP_POINT] + Math.cos(angle) * START_INSIDE_CLIP * scale;
  let distance = 0;

  // Go up from point to point along a smooth curve
  for (let i = CLIP_POINT; i > 0; i--) {
    const before = Math.min(CLIP_POINT, i + 1);
    const after = Math.max(0, i - 2);
    for (let part = 0; part <= PARTS_PER_PIECE; part++) {
      const share = part / PARTS_PER_PIECE;
      const nextX = curveThrough(x[before], x[i], x[i - 1], x[after], share);
      const nextY = curveThrough(y[before], y[i], y[i - 1], y[after], share);
      const partLength = Math.hypot(nextX - lastX, nextY - lastY);

      // Each piece starts where the last one ended, so its first part has no length
      if (partLength < 1e-6) {
        continue;
      }

      // Put a spot on this part each time another art pixel is done
      const directionX = (nextX - lastX) / partLength;
      const directionY = (nextY - lastY) / partLength;
      while (spots.length * scale <= distance + partLength && spots.length < LONGEST_LINE) {
        const along = spots.length * scale - distance;
        spots.push({
          x: lastX + directionX * along,
          y: lastY + directionY * along,
          directionX,
          directionY,
        });
      }

      distance += partLength;
      lastX = nextX;
      lastY = nextY;
    }
  }

  return spots;
}

// A smooth curve from the second value to the third, shaped by the values around them
// (the usual Catmull-Rom formula)
function curveThrough(
  before: number,
  from: number,
  to: number,
  after: number,
  share: number,
): number {
  const straight = (to - before) * share;
  const bend = (2 * before - 5 * from + 4 * to - after) * share ** 2;
  const twist = (3 * from - before - 3 * to + after) * share ** 3;
  return 0.5 * (2 * from + straight + bend + twist);
}
