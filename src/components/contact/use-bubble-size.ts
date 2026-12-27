import { useEffect, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** The bubble takes this many milliseconds to change its size. */
export const SIZE_TIME = 280;
const EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/** The chat needs this many CSS pixels above it, for the header and the name on his bubble. */
export const ROOM_ABOVE = 96;

/** How everything was before the bubble changed, in CSS pixels. */
interface Before {
  width: number;
  height: number;
  roomHeight: number;
  /** How much shorter the page gets while the message is out. */
  less: number;
}

export interface BubbleSize {
  /** For the element that holds the bubble and the line under it. The chat is its parent. */
  roomRef: RefObject<HTMLDivElement | null>;
  bubbleRef: RefObject<HTMLDivElement | null>;
  /** Call it right before the bubble opens or closes. */
  changeSize: () => void;
}

/**
 * Lets the visitor's bubble shrink from the form to a sent message, and grow back.
 *
 * The page keeps its height, so nothing around the chat jumps. Only when his bubble is above the
 * window, like on phones, the page gets shorter, and the browser moves him back into sight.
 *
 * @param isOpen Whether the bubble shows the form.
 */
export function useBubbleSize(isOpen: boolean): BubbleSize {
  const roomRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const beforeRef = useRef<Before | null>(null);

  useLayoutEffect(() => {
    const before = beforeRef.current;
    const room = roomRef.current;
    const bubble = bubbleRef.current;
    beforeRef.current = null;
    if (!before || !room || !bubble) {
      return;
    }
    // This comes before anything is measured, or the browser would already scroll
    room.style.minHeight = isOpen ? '' : `${before.roomHeight - before.less}px`;

    const timing = { duration: SIZE_TIME, easing: EASING };
    const { width, height } = bubble.getBoundingClientRect();
    const roomHeight = room.offsetHeight;
    bubble.animate(
      [
        { width: `${before.width}px`, maxWidth: 'none', height: `${before.height}px` },
        { width: `${width}px`, maxWidth: 'none', height: `${height}px` },
      ],
      timing,
    );
    room.animate(
      [
        { height: `${before.roomHeight}px`, minHeight: '0' },
        { height: `${roomHeight}px`, minHeight: '0' },
      ],
      timing,
    );
  }, [isOpen]);

  // The height of the form doesn't fit anymore when a phone turns
  useEffect(() => {
    let { innerWidth } = window;
    const handleResize = () => {
      if (window.innerWidth !== innerWidth && roomRef.current) {
        innerWidth = window.innerWidth;
        roomRef.current.style.minHeight = '';
      }
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const changeSize = () => {
    const room = roomRef.current;
    const bubble = bubbleRef.current;
    if (!room || !bubble) {
      return;
    }
    const { width, height } = bubble.getBoundingClientRect();
    const above = room.parentElement?.getBoundingClientRect().top ?? 0;
    const pageEnd = document.documentElement.scrollHeight - window.innerHeight;
    const hidden = Math.max(0, ROOM_ABOVE - above);
    const less = hidden > 0 ? hidden + Math.max(0, pageEnd - window.scrollY) : 0;
    beforeRef.current = { width, height, roomHeight: room.offsetHeight, less };
  };

  return { roomRef, bubbleRef, changeSize };
}
