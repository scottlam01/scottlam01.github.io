'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createSky } from '../../sky/create-sky';

/** What the sky and the projects tell each other. */
export interface SkyLinks {
  /** The part of the projects that stays on the screen. The galaxy moves with it. */
  stageRef: RefObject<HTMLDivElement | null>;
  /** The beam lifts him, and the gas around him lights him. */
  characterRef: RefObject<HTMLDivElement | null>;
  /** How far the visitor climbed, from 0 at the first project to 1 at the last. */
  progressRef: RefObject<number>;
}

const SkyContext = createContext<SkyLinks | null>(null);

/** Gives the projects their links to the sky. It only works inside a SkyArea. */
export function useSkyLinks(): SkyLinks {
  const links = useContext(SkyContext);
  if (!links) {
    throw new Error('useSkyLinks needs a SkyArea around it.');
  }
  return links;
}

interface SkyAreaProps {
  children: ReactNode;
}

/**
 * Puts one moving sky behind several sections, so that it goes on from one to the next. The sky
 * stays on the screen while the sections scroll over it. globals.css lays it out.
 */
export function SkyArea({ children }: SkyAreaProps): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const characterRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [isReady, setIsReady] = useState(false);
  const links = useMemo(() => ({ stageRef, characterRef, progressRef }), []);

  // Start the sky when its elements are on the page, and clean it up when they go
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const character = characterRef.current;
    if (!canvas || !stage || !character) {
      return;
    }
    const sky = createSky({
      canvas,
      stage,
      character,
      getClimb: () => progressRef.current,
      onReadyChange: setIsReady,
    });
    return () => {
      sky.destroy();
    };
  }, []);

  return (
    <SkyContext value={links}>
      <div className="sky-area">
        <div className="sky-backdrop" aria-hidden="true">
          <canvas ref={canvasRef} className="sky-canvas" data-ready={isReady} />
        </div>
        {children}
      </div>
    </SkyContext>
  );
}
