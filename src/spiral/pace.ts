// Slower than this many seconds for each frame, on average, the computer can't keep up
const SLOW_FRAME = 0.021;

// Slower than this, it skips a step to get there sooner
const VERY_SLOW_FRAME = 0.06;

// It takes at least this many frames to judge
const FEWEST_FRAMES = 8;

// A longer wait than this is the browser resting, for example behind another window
const RESTING_FRAME = 0.6;

// Drawing less helps when a frame takes at most this much of the time that it took before
const HELPFUL_PART = 0.8;

// It only draws less after this many slow watches in a row, so that a short hiccup changes nothing
const SLOW_WATCHES = 2;

// Once the computer keeps up again, it waits this many seconds and then tries a better drawing.
// Each time that turns out too much, it waits this many times longer before the next try.
const FIRST_WAIT = 3;
const WAIT_GROWTH = 4;

/** Decides how much to draw, by how fast the computer is. */
export interface Pace {
  /** 0 is the best drawing. Each higher step draws less. */
  readonly step: number;
  /** Takes in the seconds since the last frame. Returns true when the step changed. */
  update(seconds: number): boolean;
}

/**
 * Goes down one step at a time while the computer is too slow, and back up when it keeps up again.
 * When even the last step doesn't help, something else slows the browser down, so it goes back to
 * the best drawing and stays there.
 *
 * @param lastStep The step that draws the least.
 * @param watchSeconds How long it watches before it judges a step. It skips the first watch,
 * because a start is always a rush.
 */
export function createPace(lastStep: number, watchSeconds: number): Pace {
  let step = 0;
  let frames = 0;
  let watched = 0;
  let firstAverage = 0;
  let slowWatches = 0;
  let fastSeconds = 0;
  let wait = FIRST_WAIT;
  let isTrying = false;
  let isSettled = false;
  let isDecided = false;

  // Takes a better step after enough fast seconds, or right away when the last try went well
  function speedUp(seconds: number): boolean {
    slowWatches = 0;
    fastSeconds += seconds;
    if (step === 0 || (!isTrying && fastSeconds < wait)) {
      isTrying = false;
      return false;
    }
    step--;
    isTrying = true;
    return true;
  }

  function slowDown(average: number): boolean {
    fastSeconds = 0;
    slowWatches++;
    if (!isTrying && slowWatches < SLOW_WATCHES) {
      return false;
    }
    if (isTrying) {
      isTrying = false;
      wait *= WAIT_GROWTH;
    }
    if (step === 0) {
      firstAverage = average;
    }
    if (step < lastStep) {
      step = Math.min(lastStep, step + (average > VERY_SLOW_FRAME ? 2 : 1));
      return true;
    }
    if (average <= firstAverage * HELPFUL_PART) {
      return false;
    }
    isDecided = true;
    step = 0;
    return true;
  }

  return {
    get step() {
      return step;
    },

    update(seconds) {
      if (isDecided || seconds > RESTING_FRAME) {
        return false;
      }
      frames++;
      watched += seconds;
      if (watched < watchSeconds || frames < FEWEST_FRAMES) {
        return false;
      }
      const average = watched / frames;
      const watchTime = watched;
      frames = 0;
      watched = 0;
      if (!isSettled) {
        isSettled = true;
        return false;
      }
      return average <= SLOW_FRAME ? speedUp(watchTime) : slowDown(average);
    },
  };
}
