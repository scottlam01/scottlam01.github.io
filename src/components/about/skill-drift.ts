import gsap from 'gsap';

// Enough rows for the tall section on phones, also with a quick fact open
const MAX_ROW_COUNT = 20;

// Where the first row starts, and the space between rows, in screen pixels
const FIRST_ROW_TOP = 28;
const ROW_GAP = 60;

// How fast the rows drift, in screen pixels per second. Neighbors differ a little.
const DRIFT_SPEEDS = [16, 21, 13, 18];

// Where each row starts in the drawing, as a part of its width, so no skill sits above itself
const ROW_SHIFT = 0.37;

// The row under the mouse slows down to this part of its speed, so that it is easier to read
const HOVER_SPEED = 0.5;
const HOVER_SECONDS = 0.4;

// How far above and below a row the mouse still counts as on it, in screen pixels
const HOVER_MARGIN = 14;

const MILLISECONDS = 1000;

/** One row of skills. */
export interface SkillRow {
  /** The top of the row in its box, in screen pixels. */
  top: number;
  /** How far the drawing has moved, in screen pixels. It is never above 0. */
  getX: () => number;
}

/** The rows of skills while they drift. */
export interface SkillDrift {
  getVisibleRows: () => SkillRow[];
  /** Slows the row at this height in the box, in screen pixels. With `null` no row is slow. */
  slowRowAt: (y: number | null) => void;
  setPaused: (isPaused: boolean) => void;
  destroy: () => void;
}

/**
 * Fills a box with rows that show the strip and drift sideways. The browser's own animations move
 * them. Those run outside the page's code, so the rows stay smooth while the badge is busy.
 */
export function createSkillDrift(box: HTMLElement, strip: HTMLCanvasElement): SkillDrift {
  box.style.setProperty('--strip', `url(${strip.toDataURL()})`);
  box.style.setProperty('--strip-width', `${strip.width}px`);
  box.style.setProperty('--strip-height', `${strip.height}px`);

  // Only make the rows that can be seen. A phone gets a few spare ones for an open quick fact.
  const rowHeight = strip.height + ROW_GAP;
  const fittingCount = Math.ceil((box.clientHeight - FIRST_ROW_TOP - strip.height) / rowHeight);
  const rowCount = Math.min(MAX_ROW_COUNT, fittingCount + 2);

  const rows = Array.from({ length: rowCount }, (_, index) => {
    const element = document.createElement('div');
    const top = FIRST_ROW_TOP + index * rowHeight;
    element.className = 'skill-row';
    element.style.top = `${top}px`;
    box.append(element);

    // Drift by one whole strip and start over. Every other row goes the other way.
    const duration = (strip.width / DRIFT_SPEEDS[index % DRIFT_SPEEDS.length]) * MILLISECONDS;
    const isLeftward = index % 2 === 0;
    const animation = element.animate(
      [{ transform: 'translateX(0)' }, { transform: `translateX(${-strip.width}px)` }],
      { duration, iterations: Infinity, direction: isLeftward ? 'normal' : 'reverse' },
    );
    animation.currentTime = ((index * ROW_SHIFT) % 1) * duration;

    const getX = () => {
      const progress = animation.effect?.getComputedTiming().progress ?? 0;
      return -progress * strip.width;
    };
    return { element, animation, top, getX };
  });

  let slowRow: (typeof rows)[number] | undefined;

  const setSpeed = ({ animation }: (typeof rows)[number], playbackRate: number) => {
    gsap.to(animation, { playbackRate, duration: HOVER_SECONDS, overwrite: true });
  };

  return {
    getVisibleRows: () => rows.filter(({ top }) => top + strip.height <= box.clientHeight),
    slowRowAt: (y) => {
      const isUnderMouse = ({ top }: SkillRow) =>
        y !== null && y > top - HOVER_MARGIN && y < top + strip.height + HOVER_MARGIN;
      const nextRow = rows.find(isUnderMouse);
      if (nextRow === slowRow) {
        return;
      }

      if (slowRow) {
        setSpeed(slowRow, 1);
      }
      if (nextRow) {
        setSpeed(nextRow, HOVER_SPEED);
      }
      slowRow = nextRow;
    },
    setPaused: (isPaused) => {
      for (const { animation } of rows) {
        if (isPaused) {
          animation.pause();
        } else {
          animation.play();
        }
      }
    },
    destroy: () => {
      for (const { element, animation } of rows) {
        gsap.killTweensOf(animation);
        animation.cancel();
        element.remove();
      }
    },
  };
}
