'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';

export interface IdleCharacterProps {
  /** Gets his element, to know where he stands. */
  ref?: Ref<HTMLDivElement>;
  className?: string;
  /** The flight to the letter starts where he stands. */
  isTakeOff?: boolean;
}

/** Scott in pixels, who stands, breathes and blinks. Only for show. */
export function IdleCharacter({ ref, className = '', isTakeOff }: IdleCharacterProps): ReactNode {
  const roomRef = useRef<HTMLDivElement>(null);
  const [isOnScreen, setIsOnScreen] = useState(false);

  // He only moves while someone can see him
  useEffect(() => {
    if (!roomRef.current) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      setIsOnScreen(entries[entries.length - 1].isIntersecting);
    });
    observer.observe(roomRef.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={roomRef} aria-hidden="true" className={`standing-room ${className}`}>
      <div
        ref={ref}
        data-moving={isOnScreen}
        data-take-off={isTakeOff}
        className="standing-character"
      />
    </div>
  );
}
