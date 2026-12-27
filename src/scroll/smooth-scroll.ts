import Lenis from 'lenis';

// How much of the way to its goal the page moves in every 60th of a second. Higher is quicker.
const PULL = 0.13;

// A wheel that turns in steps sends its way in pieces of at least this many CSS pixels. Touchpads
// and free wheels send many small ones.
const STEP_LENGTH = 40;

// How much of the steps that still wait is handed over in a second. The page starts softly this
// way, and one step runs into the next.
const STEP_RATE = 7;

// Less than this many CSS pixels of a step is handed over at once
const STEP_REST = 0.5;

// Slower than this many seconds for each frame, gliding looks worse than the browser's own scroll
const SLOW_FRAME = 0.028;

// The sky and the staircase draw less first, so watch for this many seconds of scrolling
const WATCH_TIME = 3;

// A longer wait than this between two frames is a pause between two scrolls
const PAUSE = 0.5;

// The page counts as resting this many milliseconds after its last move
const REST_TIME = 200;

// These keys scroll the page or move the focus. The browser does that by itself.
const MOVING_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'End',
  'Home',
  'PageDown',
  'PageUp',
  'Tab',
  ' ',
]);

let lenis: Lenis | null = null;

// The part of the wheel's steps that the page has not been told about yet, in CSS pixels
let waiting = 0;

/**
 * Makes the page glide when the mouse wheel turns, instead of moving in jumps. It moves with every
 * frame of the screen, also when that shows more than 60 a second. Touch screens glide by
 * themselves. Returns a function that stops it.
 */
export function startSmoothScroll(): () => void {
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const glide = new Lenis({
    lerp: PULL,
    autoRaf: true,
    virtualScroll: ({ deltaX, deltaY, event }) => {
      // The page stands still during the intro
      if (document.documentElement.dataset.intro !== 'done') {
        return false;
      }
      // Long words in a text field scroll in the field
      const { target } = event;
      if (target instanceof HTMLTextAreaElement && target.scrollHeight > target.clientHeight) {
        return false;
      }
      const isStep =
        event instanceof WheelEvent &&
        !event.ctrlKey &&
        !isStill &&
        Math.abs(deltaY) >= STEP_LENGTH &&
        Math.abs(deltaY) > Math.abs(deltaX);
      if (!isStep) {
        return true;
      }
      if (event.cancelable) {
        event.preventDefault();
      }
      addStep(deltaY);
      return false;
    },
  });
  lenis = glide;

  let frameId = 0;
  let stepTime = 0;

  function addStep(way: number) {
    // Turning back works right away
    waiting = Math.sign(way) === Math.sign(waiting) ? waiting + way : way;
    if (frameId === 0) {
      stepTime = performance.now();
      frameId = requestAnimationFrame(handOver);
    }
  }

  // Hands the steps over little by little, as if a touchpad had sent them
  function handOver(time: number) {
    const seconds = Math.max(0, time - stepTime) / 1000;
    stepTime = time;
    const isRest = Math.abs(waiting) < STEP_REST;
    const part = isRest ? waiting : waiting * (1 - Math.exp(-STEP_RATE * seconds));
    waiting -= part;
    if (part !== 0) {
      glide.scrollTo(glide.targetScroll + part, { programmatic: false, lerp: PULL });
    }
    frameId = waiting === 0 ? 0 : requestAnimationFrame(handOver);
  }

  // A glide that still goes on would pull the page back from where a link or a key wants to go
  const listening = new AbortController();
  const letGo = () => {
    waiting = 0;
    glide.reset();
  };
  window.addEventListener(
    'click',
    ({ target }) => {
      if (target instanceof Element && target.closest('a[href^="#"]')) {
        letGo();
      }
    },
    { signal: listening.signal, capture: true },
  );
  window.addEventListener(
    'keydown',
    ({ key }) => {
      if (MOVING_KEYS.has(key)) {
        letGo();
      }
    },
    { signal: listening.signal, capture: true },
  );

  function stop() {
    if (lenis === glide) {
      lenis = null;
      listening.abort();
      cancelAnimationFrame(frameId);
      clearTimeout(restTimer);
      waiting = 0;
      glide.destroy();
    }
  }

  // Lets the browser scroll by itself on a computer that can't keep up
  let lastTime = 0;
  let watched = 0;
  let frames = 0;
  let isTooSlow = false;
  let restTimer = 0;
  function waitForRest() {
    clearTimeout(restTimer);
    restTimer = window.setTimeout(() => {
      // A long frame in the middle of a glide is no rest
      if (glide.isScrolling === 'smooth' || waiting !== 0) {
        waitForRest();
      } else {
        stop();
      }
    }, REST_TIME);
  }
  glide.on('scroll', () => {
    if (isTooSlow) {
      // Change over while the page rests, so that nobody feels it in the middle of a scroll
      waitForRest();
      return;
    }
    const seconds = (glide.time - lastTime) / 1000;
    lastTime = glide.time;
    if (glide.isScrolling !== 'smooth' || seconds <= 0 || seconds > PAUSE) {
      return;
    }
    watched += seconds;
    frames++;
    if (watched < WATCH_TIME) {
      return;
    }
    isTooSlow = watched / frames > SLOW_FRAME;
    watched = 0;
    frames = 0;
  });

  return stop;
}

/** Scrolls the page to a place, counted in CSS pixels from its top. */
export function scrollPage(top: number, behavior: 'instant' | 'smooth'): void {
  if (lenis) {
    // Otherwise a glide that is still going on would carry the page away again
    waiting = 0;
    // The page may have just changed its height
    lenis.resize();
    lenis.scrollTo(top, { immediate: behavior === 'instant' });
  } else {
    window.scrollTo({ top, behavior });
  }
}
