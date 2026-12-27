// The page still counts as scrolling this many milliseconds after it moved
const REST_TIME = 120;

// What visitors do right before the page moves, and for how many milliseconds it can still follow
const SCROLL_INPUTS = ['wheel', 'pointerdown', 'keydown'];
const INPUT_TIME = 2000;

/** Knows if the page is scrolling now. */
export interface ScrollWatch {
  isScrolling(): boolean;
  /** Tells if the page scrolls, or may start to at any moment. */
  mayScroll(): boolean;
}

/** Watches the page until the signal ends it. */
export function createScrollWatch(signal: AbortSignal): ScrollWatch {
  let movedAt = -Infinity;
  let inputAt = -Infinity;
  window.addEventListener(
    'scroll',
    () => {
      movedAt = performance.now();
    },
    { signal, passive: true },
  );
  for (const input of SCROLL_INPUTS) {
    window.addEventListener(
      input,
      () => {
        inputAt = performance.now();
      },
      { signal, passive: true, capture: true },
    );
  }

  // A finger moves the page before the next draw, so there it may always start
  const isTouch = window.matchMedia('(pointer: coarse)');
  const isScrolling = () => performance.now() - movedAt < REST_TIME;
  return {
    isScrolling,
    mayScroll: () =>
      isTouch.matches || isScrolling() || performance.now() - inputAt < INPUT_TIME,
  };
}
