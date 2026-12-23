import { useSyncExternalStore } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Calls back whenever the visitor changes the setting. Returns a function that stops it. */
export function subscribeToReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function getSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

// The server can't know the visitor's setting, so the page is built with motion on
function getServerSnapshot() {
  return false;
}

/** Tells whether the visitor asked their device for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeToReducedMotion, getSnapshot, getServerSnapshot);
}
