'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

// A new letter shows up every this many milliseconds
const LETTER_TIME = 32;

export interface SpokenLineProps {
  text: string;
}

/** A heading that he says letter by letter, once, when it comes onto the screen. */
export function SpokenLine({ text }: SpokenLineProps): ReactNode {
  const ref = useRef<HTMLHeadingElement>(null);
  // All of it shows until the code runs, so nothing is missing without JavaScript
  const [count, setCount] = useState(text.length);

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    let timer = 0;
    const speak = () => {
      const startedAt = performance.now();
      timer = window.setInterval(() => {
        const spoken = Math.floor((performance.now() - startedAt) / LETTER_TIME);
        setCount(Math.min(spoken, text.length));
        if (spoken >= text.length) {
          clearInterval(timer);
        }
      }, LETTER_TIME);
    };
    let isWaiting = false;
    const observer = new IntersectionObserver(
      (entries) => {
        const isSeen = entries[entries.length - 1].isIntersecting;
        if (isSeen && isWaiting) {
          observer.disconnect();
          speak();
        } else if (!isSeen && !isWaiting) {
          // Out of sight, so nobody sees the words go
          isWaiting = true;
          setCount(0);
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(ref.current);

    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [text]);

  return (
    <h2 ref={ref} aria-label={text} className="spoken-line">
      <span aria-hidden="true">
        {text.slice(0, count)}
        {/* The rest keeps its room, so the lines don't jump */}
        <span className="invisible">{text.slice(count)}</span>
      </span>
    </h2>
  );
}
