import type { SceneTimeline } from '../timeline';
import { WALK_SPEED, WALK_STARTS } from '../timeline';

// A word falls for this many frames, from this far above the top of the stage
const FALL_LENGTH = 6;
const DROP_MARGIN_PX = 20;

// The first word lands on his second step
const FIRST_WORD_STEP = 2;

// After landing, a word squashes and then makes one small hop
const LANDING_LENGTH = 5;
const SQUASH_AMOUNT = 0.24;
const SQUASH_SPEED = 2.2;
const SQUASH_WIDENS = 0.3;
const HOP_STARTS = 0.45;
const HOP_HEIGHT_PX = 9;

interface LandingWord {
  element: HTMLElement;
  /** How far it has to be lifted to be out of sight above the stage. */
  dropHeight: number;
}

/** The words of the headline while they fall. */
export interface HeadlineLayer {
  /** Measures the words again, after the text has moved. */
  measure(): void;
  draw(timeline: SceneTimeline, frame: number): void;
  /** Gives the words back to the page's own styles. */
  reset(): void;
}

/** Drops the words of the headline in, one on each of his footsteps. */
export function createHeadlineLayer(words: HTMLElement[]): HeadlineLayer {
  let landingWords: LandingWord[] = [];

  return {
    measure() {
      // The bottom line lands first and the rest stack on it, so no word falls across another
      const measuredWords = words.map((element) => ({ element, top: element.offsetTop }));
      measuredWords.sort((first, second) => second.top - first.top);
      landingWords = measuredWords.map(({ element, top }) => ({
        element,
        dropHeight: top + element.offsetHeight + DROP_MARGIN_PX,
      }));
    },

    draw(timeline, frame) {
      // The words stay hidden until he starts to walk
      const isShown = frame >= WALK_STARTS;
      for (let i = 0; i < landingWords.length; i++) {
        const { element, dropHeight } = landingWords[i];
        const landingStep = timeline.pacesPerWord * (i + FIRST_WORD_STEP);
        const timeSinceLanding = frame - WALK_STARTS - landingStep / WALK_SPEED;
        element.style.visibility = isShown ? 'visible' : '';
        element.style.transform = getWordTransform(timeSinceLanding, dropHeight);
      }
    },

    reset() {
      for (const word of words) {
        word.style.visibility = '';
        word.style.transform = '';
      }
    },
  };
}

function getWordTransform(timeSinceLanding: number, dropHeight: number): string {
  // Falling: slow at first, then faster
  if (timeSinceLanding < 0) {
    const progress = Math.max(0, 1 + timeSinceLanding / FALL_LENGTH);
    const y = -dropHeight * (1 - progress * progress);
    return `translateY(${y.toFixed(1)}px)`;
  }

  // Lying still
  if (timeSinceLanding >= LANDING_LENGTH) {
    return 'none';
  }

  // Just landed: squash against the line below, then hop once
  const progress = timeSinceLanding / LANDING_LENGTH;
  const squash = Math.sin(Math.min(1, progress * SQUASH_SPEED) * Math.PI) * (1 - progress);
  const scaleY = 1 - SQUASH_AMOUNT * squash;
  const scaleX = 1 + (1 - scaleY) * SQUASH_WIDENS;
  let y = 0;
  if (progress > HOP_STARTS) {
    const hopProgress = (progress - HOP_STARTS) / (1 - HOP_STARTS);
    y = -HOP_HEIGHT_PX * Math.sin(hopProgress * Math.PI);
  }
  return `translateY(${y.toFixed(2)}px) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;
}
