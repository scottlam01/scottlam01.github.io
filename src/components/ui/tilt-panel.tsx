'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import gsap from 'gsap';

// How far a panel turns at most, in degrees, and how many seconds it takes to follow the mouse
const MOST_TURN = 6;
const FOLLOW_TIME = 0.7;

// The mouse turns a panel fully from this many panel widths or heights away from its middle
const FULL_TURN_WAY = 1.1;

export interface TiltPanelProps {
  children: ReactNode;
}

/** Text that turns to face the mouse. globals.css keeps it readable on the sky. */
export function TiltPanel({ children }: TiltPanelProps): ReactNode {
  const roomRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const room = roomRef.current;
    const panel = panelRef.current;
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!room || !panel || isStill) {
      return;
    }
    const settings = { duration: FOLLOW_TIME, ease: 'power3' };
    const turnX = gsap.quickTo(panel, 'rotationX', settings);
    const turnY = gsap.quickTo(panel, 'rotationY', settings);
    let isOnScreen = false;
    let place = room.getBoundingClientRect();
    let isPlaceOld = true;

    function follow(event: PointerEvent) {
      if (!isOnScreen || !room || event.pointerType !== 'mouse') {
        return;
      }
      // The room itself never turns, so its place only changes with the page
      if (isPlaceOld) {
        place = room.getBoundingClientRect();
        isPlaceOld = false;
      }
      const { left, top, width, height } = place;
      const x = (event.clientX - left) / width - 0.5;
      const y = (event.clientY - top) / height - 0.5;
      turnX(-limit(y / FULL_TURN_WAY) * MOST_TURN);
      turnY(limit(x / FULL_TURN_WAY) * MOST_TURN);
    }

    function rest() {
      turnX(0);
      turnY(0);
    }

    function forgetPlace() {
      isPlaceOld = true;
    }

    const resizeObserver = new ResizeObserver(forgetPlace);
    resizeObserver.observe(room);
    const screenObserver = new IntersectionObserver((entries) => {
      isOnScreen = entries[entries.length - 1].isIntersecting;
    });
    screenObserver.observe(room);
    window.addEventListener('pointermove', follow, { passive: true });
    window.addEventListener('scroll', forgetPlace, { passive: true });
    window.addEventListener('resize', forgetPlace);
    document.documentElement.addEventListener('pointerleave', rest);
    return () => {
      resizeObserver.disconnect();
      screenObserver.disconnect();
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('scroll', forgetPlace);
      window.removeEventListener('resize', forgetPlace);
      document.documentElement.removeEventListener('pointerleave', rest);
      gsap.killTweensOf(panel);
    };
  }, []);

  return (
    <div ref={roomRef} className="tilt-room">
      <div ref={panelRef} className="tilt-panel">
        {children}
      </div>
    </div>
  );
}

function limit(value: number): number {
  return Math.min(1, Math.max(-1, value));
}
