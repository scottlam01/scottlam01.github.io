import type { SeededRandom } from '../scene/random';
import { createSeededRandom } from '../scene/random';
import { mix, smooth } from '../scene/math';

const SEED = 4177;

// The noise adds up grids of random numbers, from large spots to small ones
const GRID_SIZES = [8, 16, 32];

/** How wide and tall the noise is, in pixels. */
export const NOISE_SIZE = 128;

/**
 * Draws soft random spots once, so that the shader can look them up instead of working them out
 * for every pixel. The edges fit together, so the picture can repeat.
 *
 * @returns One number from 0 to 255 for each pixel, row by row.
 */
export function createNoisePicture(): Uint8Array {
  const random = createSeededRandom(SEED);
  const total = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  let share = 0.5;
  for (const gridSize of GRID_SIZES) {
    addSpots(total, createGrid(random, gridSize), gridSize, share);
    share /= 2;
  }
  // The shares add up to a little less than 1
  return Uint8Array.from(total, (value) => Math.round((value / (1 - share * 2)) * 255));
}

function createGrid(random: SeededRandom, gridSize: number): number[] {
  return Array.from({ length: gridSize * gridSize }, () => random.between(0, 1));
}

// Blends between the numbers of the grid
function addSpots(total: Float32Array, grid: number[], gridSize: number, share: number) {
  const getNumber = (x: number, y: number) => grid[(y % gridSize) * gridSize + (x % gridSize)];
  for (let y = 0; y < NOISE_SIZE; y++) {
    const gridY = (y / NOISE_SIZE) * gridSize;
    const top = Math.floor(gridY);
    const down = smooth(gridY - top);
    for (let x = 0; x < NOISE_SIZE; x++) {
      const gridX = (x / NOISE_SIZE) * gridSize;
      const left = Math.floor(gridX);
      const across = smooth(gridX - left);
      const upper = mix(getNumber(left, top), getNumber(left + 1, top), across);
      const lower = mix(getNumber(left, top + 1), getNumber(left + 1, top + 1), across);
      total[y * NOISE_SIZE + x] += mix(upper, lower, down) * share;
    }
  }
}
