import gsap from 'gsap';
import { createGaze } from '../scene/gaze';
import { createBackArt } from './back';
import { createBadgeSize, getPixelRatio } from './badge-size';
import { createCardView } from './card-view';
import { CARD_WIDTH } from './constants';
import { createFront, EYES_BELOW_CLIP } from './front';
import { createGoldShine } from './gold-shine';
import { createLanyardArt } from './lanyard';
import type { BadgeSide } from './motion';
import { createMotion } from './motion';
import { createPointerInput } from './pointer-input';
import { createStrapView } from './strap-view';
import { CARD_POINT, createSwing, resizeSwing } from './swing';

const CHARACTER_URL = '/sprites/character/idle.webp';

// The eye is this many card widths away. Closer makes the 3D stronger.
const EYE_DISTANCE = 4;

// While the badge only sways, a very fast screen doesn't need every frame. Frames shorter than
// this many seconds wait for the next one. Below this speed, in CSS pixels a second, it only sways.
const SHORTEST_RESTING_FRAME = 0.01;
const RESTING_SPEED = 60;

// The strap starts above the container and is cut off there. The other sides stay open, so the
// card can swing out.
const ROOT_STYLE =
  'position:relative;width:100%;height:100%;pointer-events:none;' +
  'clip-path:inset(0 -100vw -100vh);';

/** Where the badge hangs, and who hears about a flip. */
export interface BadgeOptions {
  /** The element that the badge fills. Presses go through it, except on the card and strap. */
  container: HTMLElement;
  /** Runs at the start of every flip with the side that will show. */
  onSideChange?: (side: BadgeSide) => void;
}

/** The controls of a badge that hangs on the page. */
export interface Badge {
  flip(): void;
  setPaused(isPaused: boolean): void;
  destroy(): void;
}

/** Hangs an ID badge on a strap in the container. Nothing is on the page until it has loaded. */
export async function createBadge({ container, onSideChange }: BadgeOptions): Promise<Badge> {
  const character = await loadCharacter();

  // Hang the badge, and draw everything that stays the same
  const swing = createSwing(createBadgeSize(container.clientWidth, container.clientHeight));
  const motion = createMotion(swing);
  const lanyardArt = createLanyardArt();
  const shine = createGoldShine();
  const strapView = createStrapView(lanyardArt);
  const front = createFront(character);
  const cardView = createCardView({
    front,
    backArt: createBackArt(),
    lanyardArt,
    shine,
  });

  const root = document.createElement('div');
  root.style.cssText = ROOT_STYLE;
  const gaze = createGaze(root);
  const input = createPointerInput({ root, swing, onTap: flip });

  // The time since the last draw, in seconds
  let waited = 0;

  let isPaused = false;
  let isDestroyed = false;

  function flip(direction: 1 | -1) {
    if (!isDestroyed) {
      onSideChange?.(motion.flip(direction));
    }
  }

  // ---------- Size ----------

  function updateSize() {
    // A container that is not shown has no size
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (width === 0 || height === 0) {
      return;
    }

    const size = createBadgeSize(width, height);
    resizeSwing(swing, size);
    root.style.perspective = `${CARD_WIDTH * size.scale * EYE_DISTANCE}px`;

    // A new size wipes the canvases, so draw them again right away
    strapView.resize(size);
    cardView.resize(size);
    drawBadge(0);
  }

  // ---------- Clock ----------

  function tick(time: number, deltaMilliseconds: number) {
    // The pixel ratio changes when the visitor zooms or moves the window to another screen
    if (getPixelRatio() !== swing.size.pixelRatio) {
      updateSize();
    }

    waited += deltaMilliseconds / 1000;
    if (!isResting() || waited >= SHORTEST_RESTING_FRAME) {
      drawBadge(waited);
      waited = 0;
    }
  }

  // Tells whether the badge hangs there without a hand, a throw or a flip that moves it
  function isResting(): boolean {
    const isHeld = swing.cardGrip !== null || swing.strapGrip !== null;
    const speed = Math.hypot(swing.speedX[CARD_POINT], swing.speedY[CARD_POINT]);
    return !isHeld && speed < RESTING_SPEED && Number.isInteger(motion.pose.turn);
  }

  function updateClock() {
    // GSAP already stops its clock in a hidden tab and skips the lost time afterwards
    gsap.ticker.remove(tick);
    if (!isPaused && !isDestroyed) {
      gsap.ticker.add(tick);
    }
  }

  function drawBadge(seconds: number) {
    motion.update(seconds, input.getMouse());
    shine.update(seconds, motion.pose);
    input.placeAreas(motion.pose);
    strapView.draw(swing, motion.pose);
    front.update(seconds, getGazeEyes());
    cardView.draw(swing.size, motion.pose);
  }

  // His eyes in the photo follow the mouse too, wherever the card swings
  function getGazeEyes(): number {
    const { x, y, angle } = motion.pose;
    const distance = EYES_BELOW_CLIP * swing.size.scale;
    return gaze.getEyes({
      x: x + Math.sin(angle) * distance,
      y: y + Math.cos(angle) * distance,
    });
  }

  // ---------- Start ----------

  // The strap hangs behind the card, and the areas that take presses are around both
  root.append(input.strapArea, strapView.canvas, ...cardView.elements, input.cardArea);
  const oldPointerEvents = container.style.pointerEvents;
  container.style.pointerEvents = 'none';
  container.append(root);
  updateSize();
  updateClock();

  const resizeObserver = new ResizeObserver(updateSize);
  resizeObserver.observe(root);

  return {
    flip() {
      flip(1);
    },

    setPaused(shouldPause) {
      isPaused = shouldPause;
      updateClock();
    },

    destroy() {
      if (isDestroyed) {
        return;
      }
      isDestroyed = true;
      updateClock();
      resizeObserver.disconnect();
      input.destroy();
      gaze.destroy();
      root.remove();
      container.style.pointerEvents = oldPointerEvents;
    },
  };
}

// Loads the character's sprite sheet for the photo
async function loadCharacter(): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = CHARACTER_URL;
  try {
    await image.decode();
  } catch (error: unknown) {
    throw new Error(`Failed to load the badge picture ${CHARACTER_URL}: ${String(error)}`);
  }
  return image;
}
