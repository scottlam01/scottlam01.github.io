import { createSeededRandom } from '../scene/random';

// The same numbers draw the same sky on every visit
const SEED = 20262;

// The stars of the sky, from far to near
const SKY_STAR_COUNTS = [380, 180, 60];
const SPARK_COUNT = 110;

// The shader takes a star of this distance for a spark in the beam
const SPARK_KIND = 3;

/** How many numbers describe one star. */
export const STAR_SIZE = 4;

/** The loose stars in front of the clouds, and the sparks that rise in the beam. */
export interface LooseStars {
  /**
   * Four numbers for each: its place across and down from 0 to 1, how near it is, and a random
   * number. The sparks come last.
   */
  numbers: Float32Array;
  starCount: number;
  sparkCount: number;
}

/** Lists the loose stars and the sparks. */
export function createLooseStars(): LooseStars {
  const random = createSeededRandom(SEED);
  const numbers: number[] = [];
  const addStars = (count: number, kind: number) => {
    for (let index = 0; index < count; index++) {
      numbers.push(random.between(0, 1), random.between(0, 1), kind, random.between(0, 1));
    }
  };
  SKY_STAR_COUNTS.forEach(addStars);
  addStars(SPARK_COUNT, SPARK_KIND);
  return {
    numbers: new Float32Array(numbers),
    starCount: numbers.length / STAR_SIZE - SPARK_COUNT,
    sparkCount: SPARK_COUNT,
  };
}
