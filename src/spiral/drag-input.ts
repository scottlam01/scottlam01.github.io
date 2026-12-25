import type { SpiralMotion } from './motion';

// A press that moves less than this many CSS pixels is a click
const CLICK_DISTANCE = 6;

// The speed of a throw is measured over the last part of the drag, in milliseconds
const SPEED_WINDOW = 80;

/** What the presses need to know about the spiral. */
export interface DragInputOptions {
  canvas: HTMLCanvasElement;
  motion: SpiralMotion;
  /** Tells how many CSS pixels a drag needs to turn the spiral by one card. */
  getStepWidth: () => number;
  /** Runs when the canvas is clicked, with the place in CSS pixels. */
  onClick: (x: number, y: number) => void;
  /** Runs after every change, so that the spiral draws again. */
  onChange: () => void;
  /** Runs when the hand lets go, with the card that the staircase should settle on. */
  onRelease: (card: number) => void;
}

/**
 * Lets the visitor drag, throw and click the spiral with a mouse or a finger. Returns a function
 * that stops it.
 */
export function listenForDrags({
  canvas,
  motion,
  getStepWidth,
  onClick,
  onChange,
  onRelease,
}: DragInputOptions): () => void {
  // Ending this removes every listener at once
  const listening = new AbortController();
  const { signal } = listening;

  let heldPointerId: number | null = null;
  let startX = 0;
  let isDragging = false;
  let recentMoves: Array<{ x: number; time: number }> = [];

  function handleDown(event: PointerEvent) {
    if (event.button !== 0 || heldPointerId !== null) {
      return;
    }
    heldPointerId = event.pointerId;
    startX = event.clientX;
    isDragging = false;
    recentMoves = [{ x: event.clientX, time: event.timeStamp }];
  }

  function handleMove(event: PointerEvent) {
    if (event.pointerId !== heldPointerId) {
      return;
    }

    // Small movements still count as a click
    if (!isDragging) {
      if (Math.abs(event.clientX - startX) < CLICK_DISTANCE) {
        return;
      }
      isDragging = true;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
      motion.grab();
    }

    // The next card waits on the left, so dragging to the right brings it to the front
    const lastX = recentMoves[recentMoves.length - 1].x;
    motion.drag((event.clientX - lastX) / getStepWidth());
    recentMoves.push({ x: event.clientX, time: event.timeStamp });
    // Keep one move from before the window, because a slow computer reports only a few
    while (recentMoves.length > 2 && event.timeStamp - recentMoves[1].time > SPEED_WINDOW) {
      recentMoves.shift();
    }
    onChange();
  }

  function handleUp(event: PointerEvent) {
    if (event.pointerId !== heldPointerId) {
      return;
    }
    heldPointerId = null;
    if (!isDragging) {
      const box = canvas.getBoundingClientRect();
      onClick(event.clientX - box.left, event.clientY - box.top);
      return;
    }
    letGo(getSpeed(event));
  }

  // The browser takes the finger back when it scrolls the page instead
  function handleCancel(event: PointerEvent) {
    if (event.pointerId !== heldPointerId) {
      return;
    }
    heldPointerId = null;
    if (isDragging) {
      letGo(0);
    }
  }

  function letGo(speed: number) {
    isDragging = false;
    canvas.style.cursor = '';
    onRelease(motion.release(speed));
  }

  // Cards a second at the end of the drag. A hand that stopped first doesn't throw.
  function getSpeed(event: PointerEvent): number {
    const first = recentMoves[0];
    const last = recentMoves[recentMoves.length - 1];
    const seconds = (last.time - first.time) / 1000;
    if (event.timeStamp - last.time > SPEED_WINDOW || seconds <= 0) {
      return 0;
    }
    return (last.x - first.x) / getStepWidth() / seconds;
  }

  canvas.addEventListener('pointerdown', handleDown, { signal });
  // The window hears the rest, so that a drag can leave the canvas
  window.addEventListener('pointermove', handleMove, { signal });
  window.addEventListener('pointerup', handleUp, { signal });
  window.addEventListener('pointercancel', handleCancel, { signal });

  return () => {
    listening.abort();
  };
}
