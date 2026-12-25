import gsap from 'gsap';
import { createSurface } from '../../badge/pixel-art';
import type { SkillDrift } from './skill-drift';
import { drawDottedLight } from './skill-strip';

// How bright the light at the mouse is, and how much of that is left over text
const LIGHT_OPACITY = 0.85;
const LIGHT_OPACITY_ON_TEXT = 0.3;
const TEXT_SELECTOR = 'h2, p, a, li';

const FOLLOW_SECONDS = 0.45;
const FADE_SECONDS = 0.3;
const RESTING_FRAME_STEP = 3;

/** What the light needs to know about the rows it shines on. */
export interface SkillLightOptions {
  box: HTMLElement;
  strip: HTMLCanvasElement;
  drift: SkillDrift;
  /** How many screen pixels one pixel of the drawings covers. */
  pixelSize: number;
}

/** The light at the mouse. */
export interface SkillLight {
  /** Turns the light off. The next move of the mouse over the rows turns it on again. */
  fadeOut: () => void;
  destroy: () => void;
}

/**
 * Lights up the skills around the mouse, and slows the row under it. The light draws only the small
 * round part it shines on, and only while it is on.
 */
export function createSkillLight(options: SkillLightOptions): SkillLight {
  const { box, strip, drift, pixelSize } = options;
  const mask = drawDottedLight(pixelSize);
  const size = mask.width;
  const { canvas, context } = createSurface(size, size);
  canvas.className = 'skill-light';
  box.append(canvas);

  const place = { x: 0, y: 0 };
  let isLit = false;

  let drawnLeft = NaN;
  let drawnTop = NaN;

  const draw = (_time: number, _delta: number, frame: number) => {
    // While the mouse rests only the slow drift shows, so every third frame is enough
    const left = Math.round(place.x - size / 2);
    const top = Math.round(place.y - size / 2);
    if (left === drawnLeft && top === drawnTop && frame % RESTING_FRAME_STEP !== 0) {
      return;
    }
    drawnLeft = left;
    drawnTop = top;
    gsap.set(canvas, { x: left, y: top });

    // Draw the bright skills right over the faint ones
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, size, size);
    for (const row of drift.getVisibleRows()) {
      const y = row.top - top;
      if (y > -strip.height && y < size) {
        for (let x = row.getX() - left; x < size; x += strip.width) {
          context.drawImage(strip, x, y);
        }
      }
    }

    // Keep only what is inside the light
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(mask, 0, 0);
  };

  const stopDrawing = () => {
    gsap.ticker.remove(draw);
  };

  const fadeOut = () => {
    if (!isLit) {
      return;
    }
    isLit = false;
    drift.slowRowAt(null);
    const fade = { opacity: 0, duration: FADE_SECONDS, overwrite: true };
    gsap.to(canvas, { ...fade, onComplete: stopDrawing });
  };

  const followMouse = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      return;
    }
    const { left, top, bottom } = box.getBoundingClientRect();
    if (event.clientY < top || event.clientY > bottom) {
      fadeOut();
      return;
    }
    const target = { x: event.clientX - left, y: event.clientY - top };
    drift.slowRowAt(target.y);

    // Start right at the mouse, and glide after it from then on
    if (isLit) {
      gsap.to(place, { ...target, duration: FOLLOW_SECONDS, ease: 'power3', overwrite: true });
    } else {
      gsap.killTweensOf(place);
      Object.assign(place, target);
      gsap.ticker.add(draw);
      isLit = true;
    }

    // Dim over text, so that it stays easy to read
    const isOnText = event.target instanceof Element && event.target.closest(TEXT_SELECTOR);
    const opacity = isOnText ? LIGHT_OPACITY_ON_TEXT : LIGHT_OPACITY;
    gsap.to(canvas, { opacity, duration: FADE_SECONDS, overwrite: true });
  };

  // Follow the mouse on the whole page, because the rows reach a little past their section
  const page = document.documentElement;
  page.addEventListener('pointermove', followMouse);
  page.addEventListener('pointerleave', fadeOut);

  return {
    fadeOut,
    destroy: () => {
      page.removeEventListener('pointermove', followMouse);
      page.removeEventListener('pointerleave', fadeOut);
      gsap.killTweensOf([canvas, place]);
      stopDrawing();
      canvas.remove();
    },
  };
}
