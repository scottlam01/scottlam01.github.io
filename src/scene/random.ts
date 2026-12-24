// Numbers for a small, well-known random generator (Park and Miller)
const GENERATOR_MULTIPLIER = 16807;
const GENERATOR_LIMIT = 2147483647;

/** A random generator that gives the same numbers every time. */
export interface SeededRandom {
  between(low: number, high: number): number;
  pick<Item>(items: readonly Item[]): Item;
}

/** Makes a random generator that gives the same numbers every time for the same seed. */
export function createSeededRandom(seed: number): SeededRandom {
  let state = seed;

  function next() {
    state = (state * GENERATOR_MULTIPLIER) % GENERATOR_LIMIT;
    return state / GENERATOR_LIMIT;
  }

  return {
    between: (low, high) => low + next() * (high - low),
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}

/** A fixed random number from 0 to 1 for a pair of numbers, such as a row and a column. */
export function noise(first: number, second: number): number {
  // The usual sine trick: a huge multiplier turns the last digits into noise
  const value = Math.sin(first * 127.1 + second * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** A fixed random number from 0 to 1 for a whole number, with no visible pattern. */
export function scatter(index: number): number {
  // Mix the bits twice so that neighboring numbers end up far apart
  let bits = Math.imul(index ^ (index >>> 15), 2246822519);
  bits = Math.imul(bits ^ (bits >>> 13), 3266489917);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}
