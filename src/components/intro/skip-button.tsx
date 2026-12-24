'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

// Focus moves here on its own, and some phones would draw the gold ring for that. So touch screens
// don't get the ring.
const SKIP_BUTTON_CLASS =
  'fixed right-5 bottom-5 h-11 cursor-pointer rounded-[10px] px-3 text-sm text-ink-soft ' +
  'transition-colors hover:text-gold focus-visible:text-gold md:right-8 md:bottom-8 ' +
  'pointer-coarse:outline-none';

export interface SkipButtonProps {
  onSkip: () => void;
}

/** Ends the intro. It takes focus when it appears, because the entrance button is gone then. */
export function SkipButton({ onSkip }: SkipButtonProps): ReactNode {
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onSkip}
      className={SKIP_BUTTON_CLASS}
    >
      Skip intro
    </button>
  );
}
