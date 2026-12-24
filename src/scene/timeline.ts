// Every time here is counted in animation frames, at 12 frames a second.
// The finger snap is at frame 6. Before frame 0, the hand fades in and holds still.

/** Length of one animation frame, in milliseconds. */
export const FRAME_DURATION_MS = 1000 / 12;

/** How long the hand holds still before it moves, and the part of that spent fading in. */
export const HAND_HOLD = 460 / FRAME_DURATION_MS;
export const HAND_FADE_IN = 260 / FRAME_DURATION_MS;

// The snap. The light rays let go of the hand before they are gone.
export const SPARK_GATHERS = 3;
export const SNAP = 6;
export const RAYS_LEAVE = 7;
export const RAYS_GONE = 12;
export const HAND_BREAKS_UP = 12;
export const HAND_GONE = 19;
export const DUST_GONE = 47;

// The flight. The curtain keeps tearing for a while after he has left the screen.
export const FLIGHT_STARTS = 17.5;
export const FLIGHT_LENGTH = 13;
export const TRAIL_FADE = 7;
export const TEAR_LENGTH = FLIGHT_LENGTH + 8;

// The walk. He walks a little quicker than one drawing per frame.
export const WALK_STARTS = FLIGHT_STARTS + FLIGHT_LENGTH + 2.5;
export const WALK_SPEED = 1.35;

// After his last pace: 9 drawings to stop, then 9 to turn towards the visitor
export const STOP_LENGTH = 9;
export const TURN_LENGTH = 9;
const LIGHTS_UP_DELAY = 5;

// The headline: the most walking drawings between two landing words, and the fewest he still
// walks after the last word has landed
const PACES_PER_WORD = 4;
const PACES_AFTER_LAST_WORD = 9;

export interface SceneTimeline {
  /** Walking drawings between the edge of the screen and the middle. */
  paceCount: number;
  /** Walking drawings between two landing words. */
  pacesPerWord: number;
  lightsUp: number;
  /** He stands facing the visitor and starts to idle. */
  standing: number;
}

/** Works out the times that depend on how far he walks and how many words have to land. */
export function createTimeline(paceCount: number, wordCount: number): SceneTimeline {
  const walkEnds = WALK_STARTS + paceCount / WALK_SPEED;

  return {
    paceCount,
    // On phones the walk is short, so the words land closer together to finish while he walks
    pacesPerWord: Math.min(
      PACES_PER_WORD,
      (paceCount - PACES_AFTER_LAST_WORD) / (wordCount + 1),
    ),
    lightsUp: walkEnds + LIGHTS_UP_DELAY,
    standing: walkEnds + STOP_LENGTH + TURN_LENGTH,
  };
}
