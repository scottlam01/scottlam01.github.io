import type { GradientStops, Silhouette } from '../canvas-tools';
import { addStops, clearCanvas, getContext } from '../canvas-tools';
import { SHADOW_COLOR } from '../colors';
import { HAND_FRAME_SIZE } from '../constants';
import { smooth } from '../math';
import type { SceneSize } from '../scene-size';
import type { Sprite } from '../sprites';
import { RAYS_GONE, RAYS_LEAVE, SNAP } from '../timeline';
import { getHandFrameIndex, getHandShare } from './hand';

// When the light bursts out, just before the snap, is at its brightest, and starts to fade
const RAYS_START = SNAP - 0.4;
const RAYS_BRIGHTEST = SNAP + 0.6;
const RAYS_FADE = SNAP + 1.8;

// The light is soft, so it is put together at half size, which is much quicker to draw
const SPARE_DETAIL = 0.5;

// How far the light reaches, compared with the diagonal of the screen
const REACH_SHARE = 0.62;
const LIGHT_STOPS: GradientStops = [
  [0, 'rgba(255,226,160,.95)'],
  [0.16, 'rgba(255,196,104,.62)'],
  [0.5, 'rgba(214,142,54,.27)'],
  [1, 'rgba(214,142,54,0)'],
];

// A round glow with rays over it. Each ray is drawn twice, so that its middle is brighter.
const GLOW_OPACITY = 0.6;
const RAY_COUNT = 34;
const RAY_OPACITY = 0.42;
const RAY_LAYER_WIDTHS = [1, 0.55];
const RAY_TURN_SPEED = 0.008;

// The hand blocks the light. Copies of it, each larger and fainter, cut its shadow into the rays.
const SHADOW_COPY_COUNT = 26;
const SHADOW_SMALLEST = 1.04;
const SHADOW_GROWTH = 2.5;
const SHADOW_OPACITY = 0.16;
const SHADOW_FADE = 0.72;

// When the rays let go of the hand, a soft hole grows from the spark to this share of their reach
const HOLE_REACH_SHARE = 1.2;
const HOLE_STOPS: GradientStops = [
  [0, 'rgba(0,0,0,1)'],
  [0.45, 'rgba(0,0,0,.92)'],
  [1, 'rgba(0,0,0,0)'],
];

/** One ray of light through the fingers. */
export interface Ray {
  angle: number;
  halfWidth: number;
  power: number;
}

/** The rays, and a spare canvas to put them together on. */
export interface LightRays {
  rays: Ray[];
  spareContext: CanvasRenderingContext2D;
}

/** Picks the rays and makes the spare canvas. Do it once. */
export function createLightRays(): LightRays {
  // Spread the rays around the spark. The sines make their angles, widths and power uneven.
  const rays: Ray[] = [];
  for (let i = 0; i < RAY_COUNT; i++) {
    rays.push({
      angle: (i * 2 * Math.PI) / RAY_COUNT + 0.16 * Math.sin(i * 5.1),
      halfWidth: 0.03 + 0.07 * Math.abs(Math.sin(i * 2.3)),
      power: 0.35 + 0.65 * Math.abs(Math.sin(i * 3.7)),
    });
  }
  return { rays, spareContext: getContext(document.createElement('canvas')) };
}

/** Draws the gold light that bursts through the fingers, with the hand's shadow in it. */
export function drawLightRays(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  lightRays: LightRays,
  hand: Sprite,
  silhouette: Silhouette,
  frame: number,
): void {
  // Skip all of this while there is no light
  if (frame <= RAYS_START || frame >= RAYS_GONE) {
    return;
  }

  // 1. Start with an empty spare canvas of the right size
  const { rays, spareContext } = lightRays;
  const { canvas } = spareContext;
  const spareWidth = Math.ceil(size.width * SPARE_DETAIL);
  const spareHeight = Math.ceil(size.height * SPARE_DETAIL);
  if (canvas.width !== spareWidth || canvas.height !== spareHeight) {
    canvas.width = spareWidth;
    canvas.height = spareHeight;
  }
  clearCanvas(spareContext, SPARE_DETAIL);

  // 2. Put the light together: the rays, minus the hand's shadow, minus the hole in the middle
  const reach = Math.hypot(size.width, size.height) * REACH_SHARE;
  fillRays(spareContext, size, rays, reach, frame);
  spareContext.globalCompositeOperation = 'destination-out';
  const handShare = getHandShare(frame);
  if (handShare > 0) {
    silhouette.trace(hand.image, getHandFrameIndex(frame), HAND_FRAME_SIZE, SHADOW_COLOR);
    cutHandShadow(spareContext, size, silhouette, handShare);
  }
  cutHole(spareContext, size, reach * getProgress(RAYS_LEAVE, RAYS_GONE, frame));

  // 3. Add it to the light on the stage
  const fadeIn = getProgress(RAYS_START, RAYS_BRIGHTEST, frame);
  const fadeOut = 1 - getProgress(RAYS_FADE, RAYS_GONE, frame);
  context.globalAlpha = fadeIn * fadeOut;
  context.drawImage(canvas, 0, 0, spareWidth / SPARE_DETAIL, spareHeight / SPARE_DETAIL);
}

// How far along a time is between two others, from 0 to 1, with a soft start and end
function getProgress(from: number, to: number, frame: number): number {
  return smooth((frame - from) / (to - from));
}

function fillRays(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  rays: Ray[],
  reach: number,
  frame: number,
) {
  // The glow
  const { sparkX, sparkY } = size;
  const light = context.createRadialGradient(sparkX, sparkY, 0, sparkX, sparkY, reach);
  context.fillStyle = addStops(light, LIGHT_STOPS);
  context.globalAlpha = GLOW_OPACITY;
  context.fillRect(0, 0, size.width, size.height);

  // The rays: long triangles that start at the spark and turn slowly
  for (const ray of rays) {
    const angle = ray.angle + frame * RAY_TURN_SPEED;
    context.globalAlpha = RAY_OPACITY * ray.power;
    for (const layerWidth of RAY_LAYER_WIDTHS) {
      const left = angle - ray.halfWidth * layerWidth;
      const right = angle + ray.halfWidth * layerWidth;
      context.beginPath();
      context.moveTo(sparkX, sparkY);
      context.lineTo(sparkX + reach * Math.cos(left), sparkY + reach * Math.sin(left));
      context.lineTo(sparkX + reach * Math.cos(right), sparkY + reach * Math.sin(right));
      context.fill();
    }
  }
}

function cutHandShadow(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  silhouette: Silhouette,
  handShare: number,
) {
  // Every copy grows away from the spark, because that is where the light comes from
  const { sparkX, sparkY } = size;
  for (let i = 0; i < SHADOW_COPY_COUNT; i++) {
    const progress = i / SHADOW_COPY_COUNT;
    const grow = SHADOW_SMALLEST + SHADOW_GROWTH * progress ** 1.25;
    const copySize = HAND_FRAME_SIZE * grow;
    context.globalAlpha = SHADOW_OPACITY * (1 - SHADOW_FADE * progress) * handShare;
    context.drawImage(
      silhouette.canvas,
      sparkX + (size.handLeft - sparkX) * grow,
      sparkY + (size.handTop - sparkY) * grow,
      copySize,
      copySize,
    );
  }
}

function cutHole(context: CanvasRenderingContext2D, size: SceneSize, reach: number) {
  // There is no hole until the rays let go of the hand
  if (reach === 0) {
    return;
  }

  const { sparkX, sparkY } = size;
  const radius = reach * HOLE_REACH_SHARE;
  const hole = context.createRadialGradient(sparkX, sparkY, 0, sparkX, sparkY, radius);
  context.fillStyle = addStops(hole, HOLE_STOPS);
  context.globalAlpha = 1;
  context.fillRect(0, 0, size.width, size.height);
}
