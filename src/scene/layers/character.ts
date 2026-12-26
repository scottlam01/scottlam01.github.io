import type { GradientStops } from '../canvas-tools';
import { addStops } from '../canvas-tools';
import { ACTOR_SHEETS } from '../constants';
import type { PixelGrid } from '../pixel-grid';
import type { SceneSize } from '../scene-size';
import type { SpriteSet } from '../sprites';
import { stampSprite } from '../sprites';
import type { SceneTimeline } from '../timeline';
import { WALK_STARTS } from '../timeline';
import type { Actor } from './actor';
import { drawAlert, getBoxActor } from './box-walk';
import { getIdleActor } from './idle';
import { drawFloorShadow } from './spotlight';
import { getJumpActors } from './starfish-jump';

// The spotlight points at the average of where he was this many frames ago, so it trails him
const LIGHT_DELAYS = [0, 0.8, 1.6, 2.4, 3.2];

// His shadow fades with every pixel that he is above the floor, but never all the way
const SHADOW_STRENGTH = 0.9;
const SHADOW_FADE = 0.018;
const WEAKEST_SHADOW = 0.25;

// The light falls on him from above: violet on top, darker towards the shoes
const LIGHT_STOPS: GradientStops = [
  [0, 'rgba(199,158,255,.2)'],
  [0.35, 'rgba(199,158,255,0)'],
  [0.5, 'rgba(7,6,10,0)'],
  [1, 'rgba(7,6,10,.34)'],
];
const LIGHT_HEIGHT = 66;

// The light covers this far to each side of him, and a few rows below the floor
const LIGHT_HALF_WIDTH = 64;
const LIGHT_BELOW_FLOOR = 6;

// Everything to draw at this frame, from back to front
function getActors(timeline: SceneTimeline, frame: number, gazeEyes: number): Actor[] {
  if (frame < timeline.jumpStarts) {
    return [getBoxActor(timeline, frame)];
  }
  if (frame < timeline.idleStarts) {
    return getJumpActors(timeline, frame);
  }
  return [getIdleActor(timeline, frame, gazeEyes)];
}

// How far he is from the middle of the stage. Once the box has landed there, he stays, and the
// light doesn't follow the box when it shakes.
function getOffsetX(timeline: SceneTimeline, frame: number): number {
  return frame < timeline.lightsUp ? getBoxActor(timeline, frame).offsetX : 0;
}

/** Where the spotlight points while he moves. It trails him and glides to a stop after him. */
export function getTrailingLightX(
  size: SceneSize,
  timeline: SceneTimeline,
  frame: number,
): number {
  let total = 0;
  for (const delay of LIGHT_DELAYS) {
    total += getOffsetX(timeline, Math.max(WALK_STARTS, frame - delay));
  }
  return size.middleX + total / LIGHT_DELAYS.length;
}

/**
 * Draws him with his box or on his own, and his shadow on the light layer.
 * `gazeEyes` are the eyes he uses when he just stands there, one of EYES.
 */
export function drawCharacter(
  grid: PixelGrid,
  lightContext: CanvasRenderingContext2D,
  size: SceneSize,
  sprites: SpriteSet,
  timeline: SceneTimeline,
  frame: number,
  gazeEyes: number,
): void {
  for (const actor of getActors(timeline, frame, gazeEyes)) {
    const { width, height, middleColumn, feetRow } = ACTOR_SHEETS[actor.sheet];
    const sprite = sprites[actor.sheet];
    const drawing = { index: actor.drawing, width, height };
    const x = size.middleX + actor.offsetX;

    // The shadow first, then the drawing
    if (actor.hasShadow) {
      drawFloorShadow(lightContext, size, {
        image: sprite.image,
        frame: drawing,
        x,
        middleColumn,
        feetRow,
        height: actor.height,
        strength: Math.max(WEAKEST_SHADOW, SHADOW_STRENGTH - actor.height * SHADOW_FADE),
      });
    }
    const top = size.floorY + 1 - feetRow - actor.height;
    stampSprite(grid, sprite, drawing, x - middleColumn, top);
  }
  drawAlert(grid, size, timeline, frame);
}

/** Tints him with the light from above. Call it after his pixels are on the canvas. */
export function drawLightOnCharacter(
  context: CanvasRenderingContext2D,
  size: SceneSize,
  timeline: SceneTimeline,
  frame: number,
): void {
  const { floorY } = size;
  const x = size.middleX + getOffsetX(timeline, frame);
  context.save();
  // Only color pixels that are already there
  context.globalCompositeOperation = 'source-atop';
  context.fillStyle = addStops(
    context.createLinearGradient(0, floorY - LIGHT_HEIGHT, 0, floorY),
    LIGHT_STOPS,
  );
  // Start at the top of the stage, because he jumps and his box flies away
  context.fillRect(x - LIGHT_HALF_WIDTH, 0, 2 * LIGHT_HALF_WIDTH, floorY + LIGHT_BELOW_FLOOR);
  context.restore();
}
