'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createSky } from '../../sky/create-sky';

/** The moving clouds and stars of the home page, behind a whole page. globals.css lays it out. */
export function QuietSky(): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);

  // Start the sky when its canvas is on the page, and clean it up when it goes
  useEffect(() => {
    if (!canvasRef.current) {
      return;
    }
    const sky = createSky({ canvas: canvasRef.current, onReadyChange: setIsReady });
    return () => {
      sky.destroy();
    };
  }, []);

  return (
    <div className="quiet-sky" aria-hidden="true">
      <canvas ref={canvasRef} className="sky-canvas" data-ready={isReady} />
    </div>
  );
}
