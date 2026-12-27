'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createFlight } from '../../flight/create-flight';
import { IdleCharacter } from '../ui/idle-character';

/** Scott in pixels, on the edge of the letter. He flies in from the skills and lands here. */
export function StandingCharacter(): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // The scroll carries him here from where he stands on the skills
  useEffect(() => {
    const takeOff = document.querySelector<HTMLElement>('[data-take-off]');
    if (!ref.current || !canvasRef.current || !takeOff) {
      return;
    }
    const flight = createFlight(canvasRef.current, takeOff, ref.current);
    return () => {
      flight.destroy();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="flight-canvas" />
      <IdleCharacter ref={ref} />
    </>
  );
}
