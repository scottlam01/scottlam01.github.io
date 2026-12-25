// How fast the staircase catches up with where it should be. Higher is quicker. It stays close to
// the scroll, which is smooth already. After a click or a throw it turns gently instead.
const SCROLL_PULL = 20;
const GENTLE_PULL = 12;

// A throw carries on for about this many seconds of its speed
const THROW_SECONDS = 0.22;

// A drag past this part of a card goes on to the next one instead of falling back
const TURN_PART = 0.2;

// Past the first and the last card, a drag moves the staircase only this much of the way
const END_RESISTANCE = 0.25;

// Closer and slower than this, the staircase has arrived
const ARRIVED_DISTANCE = 0.0005;
const ARRIVED_SPEED = 0.005;

/** Where the staircase is, and how it gets to where it should be. All of it is counted in cards. */
export interface SpiralMotion {
  /** The card in front. It has a fraction while the staircase turns. */
  readonly position: number;
  /** Tells where the staircase should go. */
  setGoal(goal: number): void;
  /** Turns gently until it arrives, instead of staying close to the scroll. */
  turnGently(): void;
  grab(): void;
  /** Turns along with the hand. */
  drag(cards: number): void;
  /**
   * Lets go of the staircase.
   *
   * @param speed - The speed of the hand, in cards a second.
   * @returns The card that it should settle on.
   */
  release(speed: number): number;
  /** Moves on in time. Returns false once there is nothing left to move. */
  update(seconds: number): boolean;
}

/** Creates the motion, already resting at its first goal. */
export function createSpiralMotion(firstGoal: number, cardCount: number): SpiralMotion {
  const lastCard = cardCount - 1;
  let goal = firstGoal;
  let position = firstGoal;
  let speed = 0;
  let isHeld = false;
  let isGentle = false;
  let grabbedAt = 0;

  return {
    get position() {
      return position;
    },

    setGoal(newGoal) {
      goal = newGoal;
    },

    turnGently() {
      isGentle = true;
    },

    grab() {
      isHeld = true;
      grabbedAt = position;
      speed = 0;
    },

    drag(cards) {
      const isPastEnd = (position <= 0 && cards < 0) || (position >= lastCard && cards > 0);
      position += isPastEnd ? cards * END_RESISTANCE : cards;
    },

    release(releaseSpeed) {
      isHeld = false;
      speed = releaseSpeed;

      // Lean toward the side that the hand went to
      const landing = position + releaseSpeed * THROW_SECONDS;
      const lean = Math.sign(landing - grabbedAt) * (0.5 - TURN_PART);
      return Math.max(0, Math.min(lastCard, Math.round(landing + lean)));
    },

    update(seconds) {
      // The hand moves it, and can go on at any time
      if (isHeld) {
        return true;
      }

      // A spring that never swings past its goal. It keeps the speed it already has, so a new goal
      // can come at any time.
      const pull = isGentle ? GENTLE_PULL : SCROLL_PULL;
      const distance = position - goal;
      const push = speed + pull * distance;
      const fade = Math.exp(-pull * seconds);
      position = goal + (distance + push * seconds) * fade;
      speed = (speed - pull * push * seconds) * fade;

      // Stop on the exact spot
      if (Math.abs(position - goal) < ARRIVED_DISTANCE && Math.abs(speed) < ARRIVED_SPEED) {
        position = goal;
        speed = 0;
        isGentle = false;
        return false;
      }
      return true;
    },
  };
}
