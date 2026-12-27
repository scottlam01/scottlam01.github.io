'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';

// Holding this key does the same as holding the screen
const FAST_KEY = 'ArrowRight';

// One arrow in steps of whole pixels, 6 wide and 11 high
const ARROW_PATH = 'M0 0h1v1h1v1h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1z';

export interface FastForwardProps {
  onChange: (isFast: boolean) => void;
}

/** Plays the intro faster while the visitor holds the screen or the right arrow key. */
export function FastForward({ onChange }: FastForwardProps): ReactNode {
  const [isHeld, setIsHeld] = useState(false);

  const change = useCallback(
    (isFast: boolean) => {
      setIsHeld(isFast);
      onChange(isFast);
    },
    [onChange],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === FAST_KEY && !event.repeat) {
        change(true);
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === FAST_KEY) {
        change(false);
      }
    };
    // Another window never tells when the visitor lets go
    const letGo = () => {
      change(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', letGo);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', letGo);
      // The intro can end while it is held
      onChange(false);
    };
  }, [change, onChange]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button === 0) {
      event.currentTarget.setPointerCapture(event.pointerId);
      change(true);
    }
  };

  return (
    <div
      data-held={isHeld}
      className="fast-forward"
      onPointerDown={handlePointerDown}
      onLostPointerCapture={() => {
        change(false);
      }}
      onContextMenu={(event) => {
        // A long press on a phone would open a menu
        event.preventDefault();
      }}
    >
      <p className="fast-forward-sign">
        <svg viewBox="0 0 13 11" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
          <path d={ARROW_PATH} />
          <path d={ARROW_PATH} transform="translate(7 0)" />
        </svg>
        {isHeld ? 'Fast' : 'Hold to speed up'}
      </p>
    </div>
  );
}
