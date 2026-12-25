import { combineEndings } from './combine';
import { createPixelSea } from './pixel-sea';
import { createSpiralDustEnding } from './spiral-dust';

export type { Ending } from './ending';

/** The beam lands on a golden sea in pixel art, and a spiral of stardust climbs around it. */
export const createEnding = combineEndings(createPixelSea, createSpiralDustEnding);
