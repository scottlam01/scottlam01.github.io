import { drawGlow } from '../canvas-tools';
import type { GradientStops } from '../canvas-tools';
import { BLACK, CLEAR, CREAM, GOLD, PALE_WINE, WHITE } from '../colors';
import { EDGE_PADDING } from '../constants';
import type { PixelGrid } from '../pixel-grid';
import { setPixel } from '../pixel-grid';
import { createSeededRandom } from '../random';
import type { SceneSize } from '../scene-size';
import { SNAP, SPARK_GATHERS } from '../timeline';

// The black page opens up in a circle that grows faster and faster
const OPENING_START_RADIUS = 58;
const OPENING_GROWTH = 0.95;
const OPENING_RIM_WIDTH = 2;

// Rays: pixel streaks that shoot out of the spark
const RAY_COUNT = 30;
const RAY_SEED = 11;
const RAY_START_RADIUS = 34;
const RAY_REACH = 215;
const RAY_LIFETIME = 6;
const RAY_FADE_STARTS = 3;

// Twinkles: small plus signs that light up as the burst passes them
const TWINKLE_SEED = 77;
const TWINKLE_COUNT = 26;
const TWINKLE_TRIES = 900;
const TWINKLE_GAP = 22;
const TWINKLE_SPARK_GAP = 58;

// The spark: its smallest radius, how much larger it is at full brightness, and when to skip it
const SPARK_RADIUS = 30;
const SPARK_RADIUS_GROWTH = 70;
const FAINTEST_SPARK = 0.02;
const SPARK_STOPS: GradientStops = [
  [0, 'rgba(255,244,214,1)'],
  [0.25, 'rgba(255,214,130,.55)'],
  [1, 'rgba(229,181,68,0)'],
];

interface Ray {
  angle: number;
  width: number;
  length: number;
  delay: number;
  speed: number;
  color: number;
}

interface Twinkle {
  x: number;
  y: number;
  startsAt: number;
  arm: number;
  color: number;
}

/** The parts of the burst that stay the same while the stage keeps its size. */
export interface Burst {
  rays: Ray[];
  twinkles: Twinkle[];
}

/** How bright the spark is. It builds up a little before the snap, peaks there, then fades. */
export function getSparkBrightness(frame: number): number {
  if (frame < SPARK_GATHERS) {
    return 0;
  }
  if (frame < SNAP) {
    return (0.16 * (frame - SPARK_GATHERS)) / (SNAP - SPARK_GATHERS);
  }
  return Math.exp(-(frame - SNAP) * 0.24);
}

/** Picks the rays and twinkles. The same stage size always gives the same burst. */
export function createBurst(size: SceneSize): Burst {
  return { rays: createRays(), twinkles: createTwinkles(size) };
}

function createRays(): Ray[] {
  // Spread the rays evenly around the spark, then nudge each one
  const random = createSeededRandom(RAY_SEED);
  const rays: Ray[] = [];
  for (let i = 0; i < RAY_COUNT; i++) {
    rays.push({
      angle: (i * 2 * Math.PI) / RAY_COUNT + random.between(-0.07, 0.07),
      width: random.pick([0.7, 0.9, 1.3, 1.8]),
      length: random.between(28, 62),
      delay: random.pick([0, 0, 0.4, 0.9]),
      speed: random.between(0.85, 1.15),
      color: random.pick([WHITE, CREAM, GOLD, PALE_WINE, PALE_WINE]),
    });
  }
  return rays;
}

function createTwinkles(size: SceneSize): Twinkle[] {
  const random = createSeededRandom(TWINKLE_SEED);
  const { burstScale } = size;
  const margin = EDGE_PADDING + 4;
  const wantedCount = TWINKLE_COUNT * burstScale * burstScale;
  const twinkles: Twinkle[] = [];

  // Try random spots until there are enough, keeping them apart and away from the hand
  for (let i = 0; i < TWINKLE_TRIES && twinkles.length < wantedCount; i++) {
    const x = Math.floor(random.between(margin, size.width - margin - 1));
    const y = Math.floor(random.between(margin, size.height - margin - 1));
    const sparkDistance = Math.hypot(x - size.sparkX, y - size.sparkY);
    const hasRoom = twinkles.every((other) => Math.hypot(x - other.x, y - other.y) > TWINKLE_GAP);
    if (sparkDistance > TWINKLE_SPARK_GAP && hasRoom) {
      twinkles.push({
        x,
        y,
        // The further away, the later it lights up
        startsAt: 1.6 + sparkDistance / 42 / burstScale + random.between(0, 1.5),
        arm: random.pick([1, 2, 2, 3]),
        color: random.pick([WHITE, CREAM, GOLD, PALE_WINE]),
      });
    }
  }
  return twinkles;
}

/** Draws the pixel part of the burst: the opening circle, the rays and the twinkles. */
export function drawBurstPixels(
  grid: PixelGrid,
  size: SceneSize,
  burst: Burst,
  frame: number,
): void {
  const time = frame - SNAP;
  if (time < 0) {
    return;
  }
  drawOpening(grid, size, time);
  for (const ray of burst.rays) {
    drawRay(grid, size, ray, time);
  }
  for (const twinkle of burst.twinkles) {
    drawTwinkle(grid, twinkle, time);
  }
}

function drawOpening(grid: PixelGrid, size: SceneSize, time: number) {
  // Make the circle see-through, so the curtain shows, with a pale rim around it
  const radius = OPENING_START_RADIUS * Math.exp(time * OPENING_GROWTH) * size.burstScale;
  for (let i = 0; i < grid.colors.length; i++) {
    const distance = size.distanceToSpark[i];
    if (distance < radius) {
      grid.colors[i] = CLEAR;
    } else if (distance < radius + OPENING_RIM_WIDTH) {
      grid.colors[i] = PALE_WINE;
    } else {
      grid.colors[i] = BLACK;
    }
  }
}

function drawRay(grid: PixelGrid, size: SceneSize, ray: Ray, time: number) {
  const age = time + 0.5 - ray.delay;
  if (age <= 0 || age > RAY_LIFETIME) {
    return;
  }

  // The front shoots out and slows down, and the back follows at the ray's length
  const front =
    RAY_START_RADIUS + RAY_REACH * size.burstScale * ray.speed * (1 - Math.exp(-0.45 * age));
  const length = ray.length * Math.min(1, 0.45 + age * 0.3);
  const back = Math.max(RAY_START_RADIUS, front - length);
  const fade = age < RAY_FADE_STARTS ? 1 : Math.max(0, 1 - (age - RAY_FADE_STARTS) / 3.2);
  const cosine = Math.cos(ray.angle);
  const sine = Math.sin(ray.angle);

  // Walk along the ray in half pixels, so there are no holes
  for (let along = back; along < front; along += 0.5) {
    // It is thickest two thirds of the way to the front, and pointed at both ends
    const position = (along - back) / (front - back);
    const width = ray.width * Math.min(position / 0.65, (1 - position) / 0.35) * fade;
    if (width < 0.12 && age > 4.5) {
      continue;
    }
    for (let across = -width; across <= width + 0.01; across += 0.5) {
      setPixel(
        grid,
        size.sparkX + cosine * along - sine * across,
        size.sparkY + sine * along + cosine * across,
        ray.color,
      );
    }
  }
}

function drawTwinkle(grid: PixelGrid, twinkle: Twinkle, time: number) {
  const age = time - twinkle.startsAt;
  if (age < -0.5 || age > 3.5) {
    return;
  }

  // Draw a plus sign that is one pixel smaller while it appears and disappears
  const arm = age >= 0.5 && age < 2.5 ? twinkle.arm : twinkle.arm - 1;
  for (let offset = -arm; offset <= arm; offset++) {
    setPixel(grid, twinkle.x + offset, twinkle.y, twinkle.color);
    setPixel(grid, twinkle.x, twinkle.y + offset, twinkle.color);
  }
}

/** Draws the smooth glow of the spark. It is largest at the snap. */
export function drawSparkGlow(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  frame: number,
): void {
  const brightness = getSparkBrightness(frame);
  if (brightness <= FAINTEST_SPARK) {
    return;
  }
  const radius = SPARK_RADIUS + SPARK_RADIUS_GROWTH * brightness;
  const { sparkX, sparkY } = size;
  const glow = { x: sparkX, y: sparkY, radiusX: radius, radiusY: radius, opacity: brightness };
  drawGlow(context, glow, SPARK_STOPS);
}
