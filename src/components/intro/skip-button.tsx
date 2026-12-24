'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { SkipForward } from 'lucide-react';

// Focus moves here on its own, and some phones would draw the gold ring for that. So touch screens
// don't get the ring.
const SKIP_BUTTON_CLASS =
  'fixed right-5 bottom-5 inline-flex h-12 cursor-pointer items-center gap-2 rounded-[10px] ' +
  'border border-ink-soft/60 bg-raised px-5 font-medium text-ink transition-colors ' +
  'hover:border-gold hover:text-gold md:right-8 md:bottom-8 pointer-coarse:outline-none';

const ICON_SIZE = 18;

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
      <SkipForward size={ICON_SIZE} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
