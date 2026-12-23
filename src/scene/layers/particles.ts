import { clearCanvas, getContext } from '../canvas-tools';
import { isVisible, SHADOW_COLOR, unpackColor } from '../colors';
import { HAND_FRAME_COUNT, HAND_FRAME_SIZE, SPARK_COLUMN, SPARK_ROW } from '../constants';
import { scatter } from '../random';
import type { SceneSize } from '../scene-size';
import { HAND_BREAKS_UP } from '../timeline';
import type { HandSurface } from './hand';
import { getLastHandColors } from './hand';

// How far the viewer is from the hand, in pixels. Particles this close to the eye are not drawn.
const VIEWER_DISTANCE = 150;
const CLOSEST_TO_VIEWER = 16;

// The four particle colors, and which one each kind of hand pixel becomes
const PARTICLE_COLORS = [
  [250, 246, 255],
  [212, 202, 240],
  [158, 146, 208],
  [255, 206, 98],
];
const LIGHT_COLOR_INDEX = 0;
const MIDDLE_COLOR_INDEX = 1;
const DARK_COLOR_INDEX = 2;
const GOLD_COLOR_INDEX = 3;
const GOLD_SHARE = 0.09;

// Far particles are mixed with purple haze, and particles out of focus have a soft edge
const HAZE_LEVELS = [0, 0.38, 0.68];
const HAZE_COLOR = [58, 36, 118];
const BLUR_LEVELS = [0.12, 0.5, 1];

// Each kind of ball is painted once at this size, and drawn smaller after that
const BALL_SIZE = 40;
const BALL_RADIUS = 17;
const BALL_OVERDRAW = 1.15;

// Most pixels only puff away in under a frame. The rest fly off as particles.
const FLYING_SHARE = 0.42;
const PUFF_LIFETIME = 0.9;

/** One pixel of the hand after it breaks off. */
export interface Particle {
  /** Where it was in the hand drawing, and the color it had there. */
  column: number;
  row: number;
  handColor: string;
  /** Where it starts, measured from the spark. Z points at the viewer. */
  startX: number;
  startY: number;
  startZ: number;
  /** How far it travels in each direction. */
  travelX: number;
  travelY: number;
  travelZ: number;
  startsAt: number;
  lifetime: number;
  size: number;
  isFlying: boolean;
  /** The pictures of its ball: first by haze, then by blur. */
  balls: HTMLCanvasElement[][];
}

interface VisibleParticle {
  particle: Particle;
  age: number;
  depth: number;
  x: number;
  y: number;
  scale: number;
}

/** Turns every pixel of the last hand drawing into a particle that starts at that pixel. */
export function createParticles(surfaces: HandSurface[]): Particle[] {
  const { heights } = surfaces[HAND_FRAME_COUNT - 1];
  const colors = getLastHandColors(surfaces);
  const ballsByColor = PARTICLE_COLORS.map(createBalls);
  const particles: Particle[] = [];

  for (let i = 0; i < colors.length; i++) {
    if (!isVisible(colors[i])) {
      continue;
    }

    // Fixed random numbers, so that each particle always flies the same way. Keys go up to 12.
    const particleIndex = particles.length;
    const random = (key: number) => scatter(particleIndex * 13 + key);

    // Where it is, seen from the spark
    const column = i % HAND_FRAME_SIZE;
    const row = Math.floor(i / HAND_FRAME_SIZE);
    const startX = column + 0.5 - SPARK_COLUMN;
    const startY = row + 0.5 - SPARK_ROW;
    const distance = Math.hypot(startX, startY);

    // It flies roughly away from the spark
    const angle = Math.atan2(startY, startX) + (random(1) - 0.5) * 0.9;
    const speed = 0.3 + 0.7 * random(2);

    // Light pixels become light balls, with some gold mixed in
    const [red, green, blue] = unpackColor(colors[i]);
    const brightness = red + green;
    let colorIndex = DARK_COLOR_INDEX;
    if (random(9) < GOLD_SHARE) {
      colorIndex = GOLD_COLOR_INDEX;
    } else if (brightness > 430) {
      colorIndex = LIGHT_COLOR_INDEX;
    } else if (brightness > 300) {
      colorIndex = MIDDLE_COLOR_INDEX;
    }

    particles.push({
      column,
      row,
      handColor: `rgb(${red},${green},${blue})`,
      startX,
      startY,
      startZ: heights[i],
      travelX: Math.cos(angle) * speed * 46,
      travelY: Math.sin(angle) * speed * 40 - 8,
      travelZ: -75 + 180 * random(5) ** 1.4,
      // The hand crumbles from the spark outwards
      startsAt: HAND_BREAKS_UP + (distance / 75) * 3 + random(3) * 1.1,
      lifetime: 4.2 + 3.2 * random(4),
      size: 0.55 + 0.75 * random(6) ** 2,
      isFlying: random(12) < FLYING_SHARE,
      balls: ballsByColor[colorIndex],
    });
  }
  return particles;
}

// Paints one color of ball in every mix of haze and blur
function createBalls(color: number[]): HTMLCanvasElement[][] {
  return HAZE_LEVELS.map((haze) => BLUR_LEVELS.map((blur) => createBall(color, haze, blur)));
}

function createBall(color: number[], haze: number, blur: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BALL_SIZE;
  canvas.height = BALL_SIZE;
  const context = getContext(canvas);
  const middle = BALL_SIZE / 2;

  // Mixes the ball's color with light and haze
  function shade(light: number, extra: number) {
    const parts = color.map((part, i) =>
      Math.floor(Math.min(255, part * light * (1 - haze) + HAZE_COLOR[i] * haze + extra)),
    );
    return `rgb(${parts.join(',')})`;
  }

  // Shade it like a ball that is lit from the top left
  const shading = context.createRadialGradient(15, 14, 1, middle, middle, BALL_RADIUS);
  shading.addColorStop(0, shade(1.15, 18));
  shading.addColorStop(0.45, shade(0.92, 0));
  shading.addColorStop(1, shade(0.5, 0));
  context.fillStyle = shading;
  context.fillRect(0, 0, BALL_SIZE, BALL_SIZE);

  // Cut it out round, with an edge as soft as the blur
  const edge = context.createRadialGradient(
    middle,
    middle,
    BALL_RADIUS * (1 - blur),
    middle,
    middle,
    BALL_RADIUS + 1,
  );
  edge.addColorStop(0, '#000');
  edge.addColorStop(1, '#0000');
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = edge;
  context.fillRect(0, 0, BALL_SIZE, BALL_SIZE);
  return canvas;
}

/** Draws the part of the hand that hasn't broken off yet. */
export function drawCrumblingHand(
  context: CanvasRenderingContext2D,
  particles: Particle[],
  frame: number,
): void {
  context.clearRect(0, 0, HAND_FRAME_SIZE, HAND_FRAME_SIZE);
  for (const particle of particles) {
    if (frame < particle.startsAt) {
      context.fillStyle = particle.handColor;
      context.fillRect(particle.column, particle.row, 1, 1);
    }
  }
}

/** Draws the flying particles in perspective, and their shadows on the wall. */
export function drawParticles(
  context: CanvasRenderingContext2D,
  wallContext: CanvasRenderingContext2D,
  size: SceneSize,
  particles: Particle[],
  frame: number,
): void {
  // Draw the far ones first, so that the near ones cover them
  clearCanvas(context, size.pixelSize);
  const visibleParticles = findVisibleParticles(size, particles, frame);
  visibleParticles.sort((first, second) => first.depth - second.depth);

  for (const { particle, age, depth, x, y, scale } of visibleParticles) {
    // It grows a little as it breaks off, and fades over the second half of its life
    const life = age / particle.lifetime;
    const fade = life > 0.5 ? 1 - (life - 0.5) / 0.5 : 1;
    const shrink = particle.isFlying ? 1 : 1 - age / PUFF_LIFETIME;
    const radius = (0.62 + particle.size * Math.min(1, age)) * scale * shrink;

    // Its shadow on the wall is further off the closer it is to the viewer
    if (depth < 60 && particle.isFlying) {
      const offset = 7 + depth * 0.12;
      wallContext.globalAlpha = 0.17 * fade;
      wallContext.fillStyle = SHADOW_COLOR;
      wallContext.fillRect(
        x + offset - radius,
        y + offset * 1.2 - radius,
        radius * 2,
        radius * 2,
      );
    }

    // Near ones are big and out of focus, far ones small and hazy
    const ballRadius = radius * BALL_OVERDRAW;
    const ball = particle.balls[getHazeLevel(depth)][getBlurLevel(depth)];
    context.globalAlpha = fade * (depth > 75 ? 0.72 : 1);
    context.drawImage(ball, x - ballRadius, y - ballRadius, ballRadius * 2, ballRadius * 2);
  }
}

function findVisibleParticles(size: SceneSize, particles: Particle[], frame: number) {
  const visibleParticles: VisibleParticle[] = [];
  for (const particle of particles) {
    // Skip it before it breaks off and after it has faded
    const age = frame - particle.startsAt;
    const lifetime = particle.isFlying ? particle.lifetime : PUFF_LIFETIME;
    if (age <= 0 || age >= lifetime) {
      continue;
    }

    // It shoots off, slows down, and falls
    const progress = 1 - Math.exp(-age * 0.34);
    const flatX = particle.startX + particle.travelX * progress;
    const flatY = particle.startY + particle.travelY * progress + 0.4 * age * age;
    const flatZ = particle.startZ + particle.travelZ * progress;

    // The whole cloud slowly turns
    const turn = 0.09 * age;
    const turnedX = flatX * Math.cos(turn) + flatZ * Math.sin(turn);
    const depth = flatZ * Math.cos(turn) - flatX * Math.sin(turn);

    // Closer to the viewer means bigger and further from the middle
    if (depth < VIEWER_DISTANCE - CLOSEST_TO_VIEWER) {
      const scale = (VIEWER_DISTANCE / (VIEWER_DISTANCE - depth)) * size.handScale;
      visibleParticles.push({
        particle,
        age,
        depth,
        x: size.sparkX + turnedX * scale,
        y: size.sparkY + flatY * scale,
        scale,
      });
    }
  }
  return visibleParticles;
}

function getHazeLevel(depth: number): number {
  if (depth < -38) {
    return 2;
  }
  return depth < -8 ? 1 : 0;
}

function getBlurLevel(depth: number): number {
  if (depth > 75) {
    return 2;
  }
  return depth > 40 || depth < -45 ? 1 : 0;
}
