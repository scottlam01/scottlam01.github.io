/** Goes from one number to another. A share of 0 gives the first, and 1 the second. */
export function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

/** Keeps a number between 0 and 1. */
export function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Eases in and out between 0 and 1. */
export function smooth(value: number): number {
  const progress = clamp(value);
  return progress * progress * (3 - 2 * progress);
}
