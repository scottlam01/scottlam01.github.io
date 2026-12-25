import gsap from 'gsap';
import type { GradientStops } from '../canvas-tools';
import { clearCanvas, drawGlow, fillOval, getContext } from '../canvas-tools';
import { SPARK_COLORS } from '../colors';
import { HAND_FRAME_SIZE } from '../constants';
import { clamp, mix, smooth } from '../math';
import { createSeededRandom } from '../random';
import type { SceneSize } from '../scene-size';
import type { Sprite } from '../sprites';
import { SNAP } from '../timeline';
import type { Burst, Ray, Twinkle } from './burst';
import { getOpeningRadius, getRayReach } from './burst';
import { getHandFrameIndex, getHandShare } from './hand';

// The light of the snap, drawn smoothly like the spotlight. Times count from the snap.

const { white: WHITE, cream: CREAM, gold: GOLD, deepGold: DEEP_GOLD } = SPARK_COLORS;
const FULL_CIRCLE = Math.PI * 2;

// Light spills over the edges of the shapes. The spill is a copy of the light at these shares of
// its size, stretched back over it.
const BLOOM_DETAILS = [0.25, 0.125, 0.0625];
const BLOOM_STEP_OPACITY = 0.6;
const BLOOM_OPACITY = 0.5;

// The rim of the opening circle
const RIM_WIDTH = 2;

// The white flash: spikes of different lengths around a bright middle
const FLASH_LENGTH = 1.7;
const FLASH_SPIKES = [
  { angle: -0.6, length: 30, width: 4.6 },
  { angle: 0.17, length: 34, width: 4.4 },
  { angle: 0.8, length: 17, width: 3.6 },
  { angle: 1.35, length: 19, width: 3.2 },
  { angle: 1.85, length: 13, width: 3 },
  { angle: -1.2, length: 18, width: 3.4 },
  { angle: -0.2, length: 16, width: 3 },
  { angle: 2.3, length: 14, width: 2 },
  { angle: 3.3, length: 18, width: 2.4 },
  { angle: 4.1, length: 16, width: 2.2 },
];
const FLASH_STOPS: GradientStops = [
  [0, 'rgba(255,255,255,1)'],
  [0.35, 'rgba(255,250,232,.85)'],
  [1, 'rgba(255,226,160,0)'],
];

// The gold spikes that take over from the flash
const SPIKE_SEED = 5;
const SPIKE_COUNT = 26;
const SPIKES_START = 0.6;
const SPIKES_LENGTH = 1.9;

// The ring. It grows quickly, slows down, and breaks into pieces.
const RING_START = 0.35;
const RING_REACH = 44;
const RING_BREAKS = 1.7;
const RING_GONE = 5.4;
const ARC_STEPS = 16;
const RING_PIECES = [
  { angle: -1.62, halfLength: 0.17 },
  { angle: -0.72, halfLength: 0.19 },
  { angle: 0.06, halfLength: 0.22 },
  { angle: 0.82, halfLength: 0.15 },
  { angle: 2.75, halfLength: 0.2 },
  { angle: -2.5, halfLength: 0.16 },
];

// Embers: short gold dashes that fly out, slow down and sink a little
const EMBER_SEED = 23;
const EMBER_COUNT = 34;
const EMBERS_START = 1.3;
const EMBER_SINK = 0.35;

// Small stars that open near the hand at the end
const GLINTS = [
  { x: 11, y: -15, arm: 4, startsAt: 2.6 },
  { x: 18, y: 6, arm: 3, startsAt: 3 },
  { x: 30, y: 21, arm: 3, startsAt: 2.3 },
  { x: 35, y: 2, arm: 2.6, startsAt: 2.8 },
];
const GLINT_LENGTH = 3;

// The warm light on the hand where the finger lands
const IMPACT_RADIUS = 13;
const IMPACT_STOPS: GradientStops = [
  [0, 'rgba(255,243,207,1)'],
  [0.45, 'rgba(255,214,110,.8)'],
  [1, 'rgba(229,181,68,0)'],
];

const TWINKLE_LENGTH = 3;

const easeOut = gsap.parseEase('power3.out');
const easeOutSoftly = gsap.parseEase('power2.out');

interface Spike {
  angle: number;
  length: number;
  width: number;
  delay: number;
  color: string;
}

interface Ember {
  angle: number;
  reach: number;
  length: number;
  width: number;
  lifetime: number;
  /** How far it is turned away from the spark. */
  turn: number;
  color: string;
}

// The same random numbers every time, so that every snap looks the same
const spikes = createSpikes();
const embers = createEmbers();

function createSpikes(): Spike[] {
  const random = createSeededRandom(SPIKE_SEED);
  const list: Spike[] = [];
  for (let i = 0; i < SPIKE_COUNT; i++) {
    list.push({
      angle: (i / SPIKE_COUNT) * FULL_CIRCLE + random.between(-0.12, 0.12),
      length: random.pick([17, 21, 26, 31, 40]),
      width: random.between(2.2, 4),
      delay: random.between(0, 0.35),
      color: random.pick([GOLD, GOLD, DEEP_GOLD, DEEP_GOLD, CREAM]),
    });
  }
  return list;
}

function createEmbers(): Ember[] {
  const random = createSeededRandom(EMBER_SEED);
  const list: Ember[] = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    list.push({
      angle: (i / EMBER_COUNT) * FULL_CIRCLE + random.between(-0.3, 0.3),
      reach: random.between(20, 52),
      length: random.between(2, 5.5),
      width: random.between(0.9, 1.4),
      lifetime: random.between(2.2, 4.8),
      turn: random.between(-0.9, 0.9),
      color: random.pick([GOLD, GOLD, CREAM, DEEP_GOLD]),
    });
  }
  return list;
}

/** Small spare canvases, each half as large as the one before it. */
export type Bloom = CanvasRenderingContext2D[];

/** Makes the empty canvases for the bloom. Do it once. */
export function createBloom(): Bloom {
  return BLOOM_DETAILS.map(() => getContext(document.createElement('canvas')));
}

/**
 * Draws the streaks, the ring, the sparks and the twinkles on top of the scene, and cuts out what
 * the hand covers. `handFront` holds the parts of the hand that are in front of the spark.
 */
export function drawSnapLight(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  burst: Burst,
  hand: Sprite,
  handFront: Sprite,
  bloom: Bloom,
  frame: number,
): void {
  clearCanvas(context, size.pixelSize);
  const time = frame - SNAP;
  if (time < 0) {
    return;
  }

  // 1. Behind the whole hand
  drawRim(context, size, time);
  for (const ray of burst.rays) {
    drawStreak(context, size, ray, time);
  }
  drawRing(context, size, time);
  drawEmbers(context, size, time);
  cutOut(context, size, hand, frame);

  // 2. Between the thumb and the finger that landed on it
  drawImpact(context, size, time);
  drawSpikes(context, size, time);
  drawFlash(context, size, time);
  cutOut(context, size, handFront, frame);

  // 3. In front of everything
  for (const glint of GLINTS) {
    const age = time - glint.startsAt;
    const spot = { x: size.sparkX + glint.x, y: size.sparkY + glint.y };
    drawStar(context, spot, glint.arm, age / GLINT_LENGTH, WHITE);
  }
  for (const twinkle of burst.twinkles) {
    drawTwinkle(context, twinkle, time);
  }
  addBloom(context, bloom);
}

// Lets the light spill over its edges. It shrinks a copy step by step, adds the steps up while
// they are small, which is quick, and stretches the result back once.
function addBloom(context: CanvasRenderingContext2D, bloom: Bloom) {
  const { width, height } = context.canvas;
  let source = context.canvas;
  for (const [index, detail] of BLOOM_DETAILS.entries()) {
    const step = bloom[index];
    fitCanvas(step, Math.ceil(width * detail), Math.ceil(height * detail));
    step.drawImage(source, 0, 0, step.canvas.width, step.canvas.height);
    source = step.canvas;
  }
  for (let index = bloom.length - 2; index >= 0; index--) {
    const { canvas } = bloom[index];
    bloom[index].globalAlpha = BLOOM_STEP_OPACITY;
    bloom[index].drawImage(bloom[index + 1].canvas, 0, 0, canvas.width, canvas.height);
  }

  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  // Behind the shapes, so that they keep their colors
  context.globalCompositeOperation = 'destination-over';
  context.globalAlpha = BLOOM_OPACITY;
  context.drawImage(bloom[0].canvas, 0, 0, width, height);
  context.restore();
}

// Empties a canvas. It only gets a new size when it needs one, because that is slow.
function fitCanvas(context: CanvasRenderingContext2D, width: number, height: number) {
  const { canvas } = context;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.globalAlpha = 1;
  context.clearRect(0, 0, width, height);
}

// Takes away the light that a drawing of the hand covers, while there is a hand
function cutOut(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  sprite: Sprite,
  frame: number,
) {
  const handShare = getHandShare(frame);
  if (handShare === 0) {
    return;
  }
  context.save();
  context.globalCompositeOperation = 'destination-out';
  context.globalAlpha = handShare;
  context.imageSmoothingEnabled = false;
  context.drawImage(
    sprite.image,
    getHandFrameIndex(frame) * HAND_FRAME_SIZE,
    0,
    HAND_FRAME_SIZE,
    HAND_FRAME_SIZE,
    size.handLeft,
    size.handTop,
    HAND_FRAME_SIZE,
    HAND_FRAME_SIZE,
  );
  context.restore();
}

function drawRim(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  time: number,
) {
  // Nothing to draw once it has left the screen
  const radius = getOpeningRadius(size, time) + RIM_WIDTH / 2;
  if (radius > Math.hypot(size.width, size.height)) {
    return;
  }
  context.strokeStyle = SPARK_COLORS.paleWine;
  context.globalAlpha = 1;
  context.lineWidth = RIM_WIDTH;
  context.beginPath();
  context.arc(size.sparkX, size.sparkY, radius, 0, FULL_CIRCLE);
  context.stroke();
}

function drawStreak(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  ray: Ray,
  time: number,
) {
  const reach = getRayReach(size, ray, time);
  if (reach) {
    const { back, front, fade } = reach;
    const halfWidth = (ray.width + 0.35) * fade;
    const shape = { angle: ray.angle, back, front, halfWidth, widest: 0.6 };
    drawNeedle(context, size, shape, ray.color, 0.35 + 0.65 * fade);
  }
}

interface Needle {
  angle: number;
  back: number;
  front: number;
  halfWidth: number;
  /** Where it is widest: 0 at the back, 1 at the front. */
  widest: number;
}

// Draws a thin shape with two sharp ends, pointing away from the spark
function drawNeedle(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  { angle, back, front, halfWidth, widest }: Needle,
  color: string,
  opacity: number,
) {
  const middle = mix(back, front, widest);
  context.save();
  context.translate(size.sparkX, size.sparkY);
  context.rotate(angle);
  context.fillStyle = color;
  context.globalAlpha = opacity;
  context.beginPath();
  context.moveTo(back, 0);
  context.lineTo(middle, -halfWidth);
  context.lineTo(front, 0);
  context.lineTo(middle, halfWidth);
  context.fill();
  context.restore();
}

function drawRing(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  time: number,
) {
  const age = time - RING_START;
  if (age <= 0 || time >= RING_GONE) {
    return;
  }

  // Whole at first. Then the gaps open until only short pieces are left, which fade.
  const radius = RING_REACH * (1 - Math.exp(-0.75 * age));
  const broken = smooth((time - RING_BREAKS) / 0.9);
  const fade = clamp((RING_GONE - time) / 2.6);
  const wholePiece = FULL_CIRCLE / RING_PIECES.length;
  for (const [index, piece] of RING_PIECES.entries()) {
    const start = index * wholePiece;
    const middle = mix(start, getTurnTo(start, piece.angle), broken);
    const half = mix(wholePiece / 2 + 0.01, piece.halfLength * (0.4 + 0.6 * fade), broken);
    // A gold line with a white one just outside it
    context.globalAlpha = fade;
    drawArc(context, size, { radius, middle, half, width: 1.5, pointed: broken }, GOLD);
    context.globalAlpha = fade * (1 - 0.6 * broken);
    const outside = { radius: radius + 1.2, middle, half, width: 1.2, pointed: broken };
    drawArc(context, size, outside, WHITE);
  }
}

// Draws a piece of a circle around the spark. The more pointed it is, the thinner its ends.
function drawArc(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  arc: { radius: number; middle: number; half: number; width: number; pointed: number },
  color: string,
) {
  const outer: Array<[number, number]> = [];
  const inner: Array<[number, number]> = [];
  for (let i = 0; i <= ARC_STEPS; i++) {
    const across = (i / ARC_STEPS) * 2 - 1;
    const angle = arc.middle + across * arc.half;
    const halfWidth = (arc.width / 2) * mix(1, 1 - across * across, arc.pointed);
    outer.push([angle, arc.radius + halfWidth]);
    inner.unshift([angle, arc.radius - halfWidth]);
  }
  context.fillStyle = color;
  context.beginPath();
  for (const [angle, distance] of [...outer, ...inner]) {
    context.lineTo(
      size.sparkX + Math.cos(angle) * distance,
      size.sparkY + Math.sin(angle) * distance,
    );
  }
  context.fill();
}

// The same direction as `angle`, but as close as possible to `from`
function getTurnTo(from: number, angle: number): number {
  const turn = (((angle - from) % FULL_CIRCLE) + FULL_CIRCLE * 1.5) % FULL_CIRCLE;
  return from + turn - Math.PI;
}

function drawEmbers(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  time: number,
) {
  const age = time - EMBERS_START;
  if (age <= 0) {
    return;
  }
  for (const ember of embers) {
    const progress = age / ember.lifetime;
    if (progress >= 1) {
      continue;
    }
    const distance = mix(12, ember.reach, easeOutSoftly(progress));
    const length = ember.length * (1 - progress) + 0.8;
    context.save();
    context.translate(
      size.sparkX + Math.cos(ember.angle) * distance,
      size.sparkY + Math.sin(ember.angle) * distance + EMBER_SINK * age * age,
    );
    context.rotate(ember.angle + ember.turn * (0.4 + progress));
    context.globalAlpha = Math.min(1, age * 3, (1 - progress) * 2);
    context.fillStyle = ember.color;
    fillOval(context, 0, 0, length / 2, ember.width / 2);
    context.restore();
  }
}

function drawImpact(context: CanvasRenderingContext2D, size: SceneSize, time: number) {
  const opacity = smooth(time / 0.8) * (1 - smooth((time - 1.6) / 1.6));
  const radius = IMPACT_RADIUS * (1 - 0.25 * smooth(time / 3));
  const glow = { x: size.sparkX, y: size.sparkY, radiusX: radius, radiusY: radius, opacity };
  drawGlow(context, glow, IMPACT_STOPS);
}

function drawSpikes(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  time: number,
) {
  for (const spike of spikes) {
    const progress = (time - SPIKES_START - spike.delay) / SPIKES_LENGTH;
    if (progress <= 0 || progress >= 1) {
      continue;
    }

    // The front shoots out, then the back catches up with it
    const front = spike.length * easeOut(progress);
    const back = spike.length * smooth((progress - 0.3) / 0.7) * 0.9;
    const halfWidth = (spike.width / 2) * (1 - progress * progress) + 0.2;
    const shape = {
      angle: spike.angle,
      back,
      front: Math.max(back + 0.5, front),
      halfWidth,
      widest: 0.35,
    };
    drawNeedle(context, size, shape, spike.color, 1 - smooth((progress - 0.6) / 0.4));
  }
}

function drawFlash(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  time: number,
) {
  const progress = time / FLASH_LENGTH;
  if (progress >= 1) {
    return;
  }
  const scale = 0.75 + 0.35 * easeOut(progress);
  const fade = 1 - smooth((progress - 0.45) / 0.55);
  const radius = 17 * scale;
  const glow = { x: size.sparkX, y: size.sparkY, radiusX: radius, radiusY: radius, opacity: fade };
  drawGlow(context, glow, FLASH_STOPS);
  for (const { angle, length, width } of FLASH_SPIKES) {
    const shape = { angle, back: -4, front: length * scale, halfWidth: width * fade, widest: 0.22 };
    drawNeedle(context, size, shape, WHITE, fade);
  }
}

function drawTwinkle(
  context: CanvasRenderingContext2D,
  twinkle: Twinkle,
  time: number,
) {
  const progress = (time - twinkle.startsAt + 0.5) / TWINKLE_LENGTH;
  drawStar(context, twinkle, twinkle.arm + 2, progress, twinkle.color);
}

// Draws a star with four points that opens and closes. Progress goes from 0 to 1.
function drawStar(
  context: CanvasRenderingContext2D,
  { x, y }: { x: number; y: number },
  arm: number,
  progress: number,
  color: string,
) {
  if (progress <= 0 || progress >= 1) {
    return;
  }
  const open = Math.sin(progress * Math.PI) ** 0.5;
  const length = arm * open;
  const waist = 0.75 * open;
  context.fillStyle = color;
  context.globalAlpha = open;
  context.beginPath();
  for (let point = 0; point < 4; point++) {
    const angle = (point * Math.PI) / 2;
    const between = angle + Math.PI / 4;
    context.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    context.lineTo(x + Math.cos(between) * waist, y + Math.sin(between) * waist);
  }
  context.fill();
}
