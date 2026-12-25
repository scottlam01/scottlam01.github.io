import { scrollPage } from '../scroll/smooth-scroll';

// How much slower the staircase turns when a project is in front, from 0 for not at all to 1 for a
// full stop. It never stops, so every bit of scrolling shows.
const SLOWDOWN = 0.35;

// How far the staircase turns, in cards, while it scrolls into the screen and while it leaves
const ARRIVAL_TURN = 0.4;

/**
 * Works out where the page scroll wants the staircase, counted in cards. The first project is 0.
 *
 * @param track - The tall element that the visitor scrolls through.
 * @param projectCount - How many projects take turns in front.
 * @param chosenProject - The project that the arrows chose. It only counts on low screens, where
 *     the scroll doesn't go from project to project.
 */
export function getScrollPosition(
  track: HTMLElement,
  projectCount: number,
  chosenProject: number,
): number {
  const { top, height } = track.getBoundingClientRect();
  const stageHeight = getStageHeight(track);
  const lastProject = projectCount - 1;
  const scrollRoom = height - stageHeight;

  // On low screens the section scrolls by like any other
  if (!canStay(track)) {
    return chosenProject;
  }

  // Before the section fills the screen, and after it has let go
  if (top > 0) {
    return -Math.min(1, top / stageHeight) * ARRIVAL_TURN;
  }
  const past = -top - scrollRoom;
  if (past > 0) {
    return lastProject + Math.min(1, past / stageHeight) * ARRIVAL_TURN;
  }

  // While it stays in place, go from project to project
  const position = (-top / scrollRoom) * lastProject;
  const project = Math.floor(position);
  return project + slowNearProjects(position - project);
}

/**
 * Scrolls the page to the place where a project stands in front. Low screens have no such place, so
 * nothing happens there.
 */
export function scrollToProject(
  track: HTMLElement,
  projectCount: number,
  project: number,
): void {
  if (!canStay(track)) {
    return;
  }
  const { top, height } = track.getBoundingClientRect();
  const scrollRoom = height - getStageHeight(track);
  const goal = window.scrollY + top + (project / (projectCount - 1)) * scrollRoom;

  // While the section fills the screen nobody sees the page itself move, so it can jump there and
  // the staircase turns at its own speed. Otherwise the page has to glide.
  const fillsScreen = top <= 0 && -top <= scrollRoom;
  scrollPage(goal, fillsScreen ? 'instant' : 'smooth');
}

// Tells whether the section stays on the screen while the visitor scrolls through it. globals.css
// decides that by making what is inside the track sticky.
function canStay(track: HTMLElement): boolean {
  const stage = track.firstElementChild;
  const isSticky = stage !== null && getComputedStyle(stage).position === 'sticky';
  return isSticky && track.offsetHeight > getStageHeight(track);
}

// The height of what stays on the screen. The window gets taller when a phone hides the bars of the
// browser, and then the staircase would jump.
function getStageHeight(track: HTMLElement): number {
  return track.firstElementChild?.clientHeight ?? window.innerHeight;
}

// Goes from 0 to 1, slowly at both ends and faster in between
function slowNearProjects(part: number): number {
  const circle = 2 * Math.PI;
  return part - (SLOWDOWN * Math.sin(circle * part)) / circle;
}
