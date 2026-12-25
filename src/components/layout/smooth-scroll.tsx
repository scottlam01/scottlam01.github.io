'use client';

import { useEffect } from 'react';
import { startSmoothScroll } from '../../scroll/smooth-scroll';

/** Makes the whole page scroll smoothly. It shows nothing itself. */
export function SmoothScroll(): null {
  useEffect(() => startSmoothScroll(), []);
  return null;
}
