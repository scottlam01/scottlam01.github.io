// The page still counts as scrolling this many milliseconds after it moved
const REST_TIME = 120;

/** Knows if the page is scrolling now. */
export interface ScrollWatch {
  isScrolling(): boolean;
}

/** Watches the page until the signal ends it. */
export function createScrollWatch(signal: AbortSignal): ScrollWatch {
  let movedAt = -Infinity;
  window.addEventListener(
    'scroll',
    () => {
      movedAt = performance.now();
    },
    { signal, passive: true },
  );
  return { isScrolling: () => performance.now() - movedAt < REST_TIME };
}
