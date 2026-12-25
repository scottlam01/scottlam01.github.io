import type { BadgeSize } from './badge-size';
import { STRAP_TILE_HEIGHT, STRAP_TILE_WIDTH } from './constants';
import type { LanyardArt } from './lanyard';
import type { BadgePose } from './motion';
import { createSurface, LAYER_STYLE, resizeCanvas } from './pixel-art';
import type { StrapSpot } from './strap-line';
import { getStrapLine } from './strap-line';
import type { Swing } from './swing';

// The strap is drawn in slices of one art pixel. They overlap a little, so no gaps show.
const SLICE_HEIGHT = 1.5;

// The two halves of the strap start together at the clip, and move apart from this slice on
const SPREAD_START = 6;
const SPREAD_PER_SLICE = 0.2;

// The strap twists along with the card. The twist fades over this many slices.
const TWIST_FADE = 34;
const YAW_TWIST = 0.8;
const FLIP_TWIST = 0.7;

// Each half also has a small twist of its own, which builds up over this many slices
const OWN_TWIST_LENGTH = 30;

// Slices this many art pixels above the container are out of view
const OUT_OF_VIEW = 8;

// The strap fades in from the dark over this many art pixels at the top
const FADE_LENGTH = 40;

// Which way each half of the strap goes, and its own twist in radians
const FAR_HALF = { direction: 1, ownTwist: -0.22 };
const NEAR_HALF = { direction: -1, ownTwist: 0.16 };

/** The strap on the page. */
export interface StrapView {
  canvas: HTMLCanvasElement;
  resize(size: BadgeSize): void;
  draw(swing: Swing, pose: BadgePose): void;
}

/** Draws the strap on a canvas that covers the whole container. */
export function createStrapView(art: LanyardArt): StrapView {
  const { canvas, context } = createSurface(1, 1);
  canvas.style.cssText = LAYER_STYLE;
  let fade: CanvasGradient | null = null;
  let fadeHeight = 0;

  function drawHalf(
    strap: HTMLCanvasElement,
    line: StrapSpot[],
    half: typeof FAR_HALF,
    twist: number,
    size: BadgeSize,
  ) {
    const { scale, pixelRatio } = size;

    // Start at the top, so that the lower slices cover the ends of the higher ones
    for (let i = line.length - 1; i >= 0; i--) {
      const spot = line[i];

      // Move the slice sideways, away from the other half
      const spread = half.direction * Math.max(0, i - SPREAD_START) * SPREAD_PER_SLICE * scale;
      const x = spot.x - spot.directionY * spread;
      const y = spot.y + spot.directionX * spread;
      if (Math.max(y, spot.y) < -OUT_OF_VIEW * scale) {
        continue;
      }

      // A twisted ribbon looks narrower
      const ownTwist = half.ownTwist * Math.min(1, i / OWN_TWIST_LENGTH);
      const sliceTwist = twist * Math.exp(-i / TWIST_FADE) + ownTwist;
      const width = Math.cos(sliceTwist) * scale * pixelRatio;
      const height = SLICE_HEIGHT * scale * pixelRatio;

      // Turn the slice so that it lies across the line, then draw its row of the ribbon
      context.setTransform(
        -spot.directionY * width,
        spot.directionX * width,
        -spot.directionX * height,
        -spot.directionY * height,
        x * pixelRatio,
        y * pixelRatio,
      );
      context.drawImage(
        strap,
        0,
        STRAP_TILE_HEIGHT - 1 - (i % STRAP_TILE_HEIGHT),
        STRAP_TILE_WIDTH,
        1,
        -STRAP_TILE_WIDTH / 2,
        -0.5,
        STRAP_TILE_WIDTH,
        1,
      );
    }
  }

  // Fading it here is cheaper than a CSS mask, which the browser would apply again in every frame
  function fadeOutTop() {
    if (!fade) {
      return;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = 'destination-out';
    context.fillStyle = fade;
    context.fillRect(0, 0, canvas.width, fadeHeight);
    context.globalCompositeOperation = 'source-over';
  }

  return {
    canvas,

    resize(size) {
      resizeCanvas(canvas, size.width, size.height, size.pixelRatio);

      // Fades from solid at the top to nothing, because it takes the strap away
      fadeHeight = FADE_LENGTH * size.scale * size.pixelRatio;
      fade = context.createLinearGradient(0, 0, 0, fadeHeight);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, '#0000');
    },

    draw(swing, pose) {
      // Start with an empty canvas. A new size turns the smoothing back on, so turn it off here.
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = false;

      // The far half goes behind the near one
      const line = getStrapLine(swing);
      const twist = pose.yaw * YAW_TWIST + FLIP_TWIST * Math.sin(pose.turn * Math.PI);
      drawHalf(art.farStrap, line, FAR_HALF, twist, swing.size);
      drawHalf(art.nearStrap, line, NEAR_HALF, twist, swing.size);
      fadeOutTop();
    },
  };
}
