'use client';

import { useEffect, useState } from 'react';
import type { ReactNode, RefObject } from 'react';

interface FloatingCharacterProps {
  ref: RefObject<HTMLDivElement | null>;
}

/** The character, floating on his back above the front card. He is only for show. */
export function FloatingCharacter({ ref }: FloatingCharacterProps): ReactNode {
  const [isOnScreen, setIsOnScreen] = useState(false);

  // He only moves while someone can see him
  useEffect(() => {
    const box = ref.current;
    if (!box) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      // The last entry is the newest
      setIsOnScreen(entries[entries.length - 1].isIntersecting);
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
    };
  }, [ref]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="projects-character"
      data-moving={isOnScreen}
    />
  );
}
