import { EYES } from './entrance-steps';

// This close to his face, in CSS pixels, the mouse is right in front of him
const NEAR_DISTANCE_PX = 90;

// When the mouse rests for this long, he stops looking at it
const REST_TIME_MS = 4000;

// His eyes open wide for a moment before they move, and then stay for a moment
const OPENING_TIME_MS = 120;
const SHORTEST_LOOK_MS = 350;

// Where he can look, clockwise from the right
const DIRECTIONS = [
  EYES.right,
  EYES.downRight,
  EYES.down,
  EYES.downLeft,
  EYES.left,
  EYES.upLeft,
  EYES.up,
  EYES.upRight,
];

/** A place on the stage, in CSS pixels from its top left corner. */
export interface StagePoint {
  x: number;
  y: number;
}

/** Follows the mouse, so that his eyes can too. */
export interface Gaze {
  /** Which eyes to draw now, one of EYES, when his face is at this place. */
  getEyes(face: StagePoint): number;
  destroy(): void;
}

/** Watches the mouse over the stage. Touches don't count. */
export function createGaze(stage: HTMLElement): Gaze {
  let mouse: StagePoint | null = null;
  let movedAt = 0;
  let eyes = EYES.normal;
  let changedAt = 0;
  let isOpening = false;

  const handleMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      return;
    }
    const { left, top, bottom } = stage.getBoundingClientRect();
    const isOverStage = event.clientY >= top && event.clientY < bottom;
    mouse = isOverStage ? { x: event.clientX - left, y: event.clientY - top } : null;
    movedAt = performance.now();
  };
  const handleLeave = () => {
    mouse = null;
  };
  // Listen on the whole page, because the links at the top lie over the stage
  const page = document.documentElement;
  page.addEventListener('pointermove', handleMove);
  page.addEventListener('pointerleave', handleLeave);

  return {
    getEyes(face) {
      const now = performance.now();
      const isResting = now - movedAt > REST_TIME_MS;
      const wanted = mouse && !isResting ? getEyesTowards(face, mouse) : EYES.normal;

      // Finish one look before the next, so that his eyes don't flicker
      if (wanted !== eyes && now - changedAt > SHORTEST_LOOK_MS) {
        isOpening = wanted === EYES.normal || eyes === EYES.normal;
        eyes = wanted;
        changedAt = now;
      }
      return isOpening && now - changedAt < OPENING_TIME_MS ? EYES.open : eyes;
    },

    destroy() {
      page.removeEventListener('pointermove', handleMove);
      page.removeEventListener('pointerleave', handleLeave);
    },
  };
}

// The eyes that look from his face to the mouse
function getEyesTowards(face: StagePoint, mouse: StagePoint): number {
  const distanceX = mouse.x - face.x;
  const distanceY = mouse.y - face.y;
  if (Math.hypot(distanceX, distanceY) < NEAR_DISTANCE_PX) {
    return EYES.normal;
  }

  // Count the direction in eighths of a turn. Counting starts at the right and goes clockwise,
  // because y grows downwards.
  const eighth = Math.round(Math.atan2(distanceY, distanceX) / (Math.PI / 4));
  return DIRECTIONS[(eighth + DIRECTIONS.length) % DIRECTIONS.length];
}
