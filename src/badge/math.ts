/** Keeps a number between two limits. */
export function limit(value: number, lowest: number, highest: number): number {
  return Math.min(highest, Math.max(lowest, value));
}

/**
 * How much of the way to a target to go in this step. It gives the same movement at any frame
 * rate. A higher rate gets there faster.
 */
export function getFollowShare(rate: number, seconds: number): number {
  return 1 - Math.exp(-rate * seconds);
}
