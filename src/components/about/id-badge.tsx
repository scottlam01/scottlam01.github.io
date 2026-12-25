'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Badge } from '../../badge/create-badge';
import { createBadge } from '../../badge/create-badge';
import { profile } from '../../content/site';

// What a screen reader says for each side, because the badge itself is only a drawing
const SIDE_DESCRIPTIONS = {
  front:
    'Front of the ID badge: Scott Lam, full-stack developer, and the address ' +
    'github.com/scottlam01.',
  back:
    'Back of the ID badge: full-stack developer, computer science graduate, ' +
    'and a code to scan for github.com/scottlam01.',
};

// Unseen until it gets the keyboard focus, and already in its place so the page doesn't jump then.
// The wrapper lets presses through, so take them back.
const FLIP_BUTTON_CLASS =
  'pointer-events-auto sr-only bottom-4 left-1/2 focus-visible:not-sr-only ' +
  'focus-visible:absolute focus-visible:-translate-x-1/2 focus-visible:rounded-[10px] ' +
  'focus-visible:bg-raised focus-visible:px-4 focus-visible:py-3 focus-visible:text-sm ' +
  'focus-visible:text-ink';

export interface IdBadgeProps {
  /** Gives the badge its size. It needs a height. */
  className: string;
}

/** An ID badge on a lanyard that visitors can drag, throw and flip. */
export function IdBadge({ className }: IdBadgeProps): ReactNode {
  const containerRef = useRef<HTMLDivElement>(null);
  const [badge, setBadge] = useState<Badge | null>(null);
  const [side, setSide] = useState<keyof typeof SIDE_DESCRIPTIONS>('front');
  const [isOnScreen, setIsOnScreen] = useState(true);

  // Hang the badge when the container is on the page, and take it down when it goes
  useEffect(() => {
    if (!containerRef.current) {
      return;
    }
    let isUnmounted = false;
    let newBadge: Badge | null = null;

    // Loads asynchronously: the badge may arrive after this component is gone
    createBadge({
      container: containerRef.current,
      linkUrl: profile.github,
      onSideChange: setSide,
    }).then(
      (loadedBadge) => {
        if (isUnmounted) {
          loadedBadge.destroy();
          return;
        }
        newBadge = loadedBadge;
        setBadge(loadedBadge);
      },
      (error: unknown) => {
        // The badge is an extra, so the page goes on without it
        console.error('The ID badge could not load.', error);
      },
    );

    return () => {
      isUnmounted = true;
      newBadge?.destroy();
      setBadge(null);
      setSide('front');
    };
  }, []);

  // Notice when the badge scrolls out of view, also when only its edge still touches the screen
  useEffect(() => {
    if (!containerRef.current) {
      return;
    }
    const updateOnScreen = ([entry]: IntersectionObserverEntry[]) => {
      setIsOnScreen(entry.isIntersecting);
    };
    const observer = new IntersectionObserver(updateOnScreen, { rootMargin: '-1px' });
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Stop the badge's clock when nobody can see it
  useEffect(() => {
    badge?.setPaused(!isOnScreen);
  }, [badge, isOnScreen]);

  return (
    <div className={`pointer-events-none ${className}`}>
      <div className="relative size-full">
        <div ref={containerRef} aria-hidden="true" className="absolute inset-0" />

        {/* The badge itself only works with a mouse or a finger. This is for everyone else. */}
        {badge && (
          <>
            <button
              type="button"
              onClick={() => {
                badge.flip();
              }}
              className={FLIP_BUTTON_CLASS}
            >
              Flip the badge
            </button>
            <p aria-live="polite" className="sr-only">
              {SIDE_DESCRIPTIONS[side]}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
