import { EYES, findStep, GLANCE_STEPS } from '../entrance-steps';
import type { SceneTimeline } from '../timeline';
import { FRAME_DURATION_MS } from '../timeline';
import type { Actor } from './actor';

// How long each idle drawing stays, in milliseconds. The shortest one is his blink.
const IDLE_DURATIONS_MS = [420, 170, 170, 420, 130, 170, 170, 280, 280];
const BLINK_DRAWING = 4;

/**
 * He stands in the middle and breathes. At first he also glances right and left.
 * After that he uses `gazeEyes`, one of EYES.
 */
export function getIdleActor(timeline: SceneTimeline, frame: number, gazeEyes: number): Actor {
  const time = frame - timeline.idleStarts;
  const timeMs = time * FRAME_DURATION_MS;
  let drawing = getIdleIndex(timeMs, gazeEyes);

  // While he glances, only the glance may blink, so hold the drawing before the usual blink
  if (frame < timeline.standing) {
    const eyes = findStep(GLANCE_STEPS, time).drawing;
    const idleDrawing = getIdleDrawing(timeMs);
    const heldDrawing = idleDrawing === BLINK_DRAWING ? BLINK_DRAWING - 1 : idleDrawing;
    drawing = eyes * IDLE_DURATIONS_MS.length + heldDrawing;
  }

  return {
    sheet: 'idle',
    drawing,
    offsetX: 0,
    height: 0,
    hasShadow: true,
  };
}

/** Which drawing of the idle sheet to show after this long, with these eyes from EYES. */
export function getIdleIndex(idleTimeMs: number, gazeEyes: number): number {
  const idleDrawing = getIdleDrawing(idleTimeMs);

  // Only the normal eyes have the blink in their own drawings
  const eyes = idleDrawing === BLINK_DRAWING ? EYES.normal : gazeEyes;
  return eyes * IDLE_DURATIONS_MS.length + idleDrawing;
}

function getIdleDrawing(idleTimeMs: number): number {
  // Find how far into the current round we are
  let roundLength = 0;
  for (const duration of IDLE_DURATIONS_MS) {
    roundLength += duration;
  }
  let timeLeft = idleTimeMs % roundLength;

  // Go through the drawings until the time runs out
  for (let i = 0; i < IDLE_DURATIONS_MS.length; i++) {
    if (timeLeft < IDLE_DURATIONS_MS[i]) {
      return i;
    }
    timeLeft -= IDLE_DURATIONS_MS[i];
  }
  return IDLE_DURATIONS_MS.length - 1;
}
