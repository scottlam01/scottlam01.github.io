const SEEN_KEY = 'intro-seen';
const SEEN_VALUE = 'yes';

/**
 * Runs in the page's head before the first paint. Visitors who have seen the intro in this
 * session, and visitors who prefer less motion, get the finished page without a flash.
 */
export const INTRO_VISIT_SCRIPT = `(function () {
  var isSeen = false;
  try {
    isSeen = sessionStorage.getItem('${SEEN_KEY}') === '${SEEN_VALUE}';
  } catch (error) {
    // Storage is blocked, so treat this as a first visit
  }
  if (isSeen || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.setAttribute('data-intro', 'done');
  }
})();`;

/** Remembers that this visitor has seen the intro, until they close the tab. */
export function markIntroSeen(): void {
  try {
    sessionStorage.setItem(SEEN_KEY, SEEN_VALUE);
  } catch {
    // Safe to ignore: some browsers block storage, and then the intro just plays again next time
  }
}

/** Tells the page's styles if the intro is playing or done. They hide the page until it's done. */
export function setIntroState(state: 'playing' | 'done'): void {
  document.documentElement.setAttribute('data-intro', state);
}

/** Tells whether the finished page is already showing. */
export function isIntroDone(): boolean {
  return document.documentElement.getAttribute('data-intro') === 'done';
}
