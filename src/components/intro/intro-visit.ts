const SEEN_KEY = 'intro-seen';
const SEEN_VALUE = 'yes';
const EARLY_CLICK_ATTRIBUTE = 'data-entrance-clicked';

/**
 * Runs in the page's head before the first paint, so that visitors who have seen the intro in
 * this session get the finished page without a flash. So do visitors of other pages, and those
 * who follow a link to a section, because they want to see that. It also remembers a click on the
 * entrance, and lets the skip button work, because on a slow phone a click can come before the
 * rest of the code has loaded.
 */
export const INTRO_VISIT_SCRIPT: string = `(function () {
  var isSeen = location.pathname !== '/' || location.hash.length > 1;
  try {
    isSeen = isSeen || sessionStorage.getItem('${SEEN_KEY}') === '${SEEN_VALUE}';
  } catch (error) {
    // Storage is blocked, so nobody knows about earlier visits
  }
  if (isSeen) {
    document.documentElement.setAttribute('data-intro', 'done');
  }
  document.addEventListener('click', function (event) {
    if (event.target.closest('[data-entrance]')) {
      document.documentElement.setAttribute('${EARLY_CLICK_ATTRIBUTE}', '');
    }
    if (event.target.closest('[data-skip-intro]')) {
      document.documentElement.setAttribute('data-intro', 'done');
      try {
        sessionStorage.setItem('${SEEN_KEY}', '${SEEN_VALUE}');
      } catch (error) {
        // Storage is blocked, so the intro plays again next time
      }
    }
  });
})();`;

/** Tells whether the visitor clicked the entrance, also when the page couldn't react yet. */
export function hasClickedEntrance(): boolean {
  return document.documentElement.hasAttribute(EARLY_CLICK_ATTRIBUTE);
}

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
