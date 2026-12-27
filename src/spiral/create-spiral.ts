import type { CardPainter, FrontCard } from './card-painter';
import { createCardPainter } from './card-painter';
import type { MiddleBox } from './cover';
import { getUncoveredPart } from './cover';
import { listenForDrags } from './drag-input';
import type { SpiralMotion } from './motion';
import { createSpiralMotion } from './motion';
import { createPace } from './pace';
import { getScrollPosition, scrollToProject } from './scroll-position';
import { FRONT_WIDTH, projectCardSpot } from './shape';

// Sharper than this costs a lot of drawing and is hard to see
const MAX_PIXEL_RATIO = 2;

// The soft edge at the top and bottom, as a part of the canvas height
const FADE_PART = 0.14;

// The soft edge on the left, in CSS pixels, where the canvas starts beside the text
const LEFT_FADE = 160;

// How sharp the spiral is while it moves. A slow computer goes down one step at a time. It is
// always fully sharp when it rests.
const SHARPNESS_STEPS = [1, 0.75, 0.6];

// The sky behind the spiral draws less first, so watch for this many seconds before
// giving up sharpness
const WATCH_TIME = 3;

// This close to where it should be, in cards, the spiral is sharp again even before it rests
const ALMOST_THERE = 0.01;

// After the page has rested for this many milliseconds, the nearest card turns to face the visitor
const REST_TIME = 160;

// A click opens the front card once it is this close to its place, in cards
const IN_FRONT = 0.1;

// No frame counts as more than this many seconds, so that the cards never jump after a hiccup
const LONGEST_FRAME = 0.05;

/** The elements that the spiral needs, and who hears about changes. */
export interface SpiralOptions {
  canvas: HTMLCanvasElement;
  /** The tall element that the visitor scrolls through while the spiral stays on the screen. */
  track: HTMLElement;
  /** The box where the front card stands. */
  frontBox: HTMLElement;
  /** Stands in the middle of the staircase, over the canvas. The cards circle around it. */
  middle: HTMLElement;
  /** The picture of each project, in order. */
  images: HTMLImageElement[];
  /** Runs with every drawing. The progress goes from 0 at the first project to 1 at the last. */
  onProgress: (progress: number) => void;
  /** Runs when another project comes to the front. */
  onProjectChange: (index: number) => void;
  /** Runs when the front card is clicked. */
  onOpen: (index: number) => void;
  /** Runs with true once the spiral is on the canvas, and with false if the browser drops it. */
  onVisibleChange: (isVisible: boolean) => void;
}

/** The controls of the spiral. */
export interface Spiral {
  /** Brings a project to the front. */
  goTo(project: number): void;
  destroy(): void;
}

/**
 * Draws the projects as a spiral that turns with the page scroll, a drag or a click. When the page
 * rests, a card always faces the visitor.
 */
export function createSpiral({
  canvas,
  track,
  frontBox,
  middle,
  images,
  onProgress,
  onProjectChange,
  onOpen,
  onVisibleChange,
}: SpiralOptions): Spiral {
  // Ending this removes the listeners
  const listening = new AbortController();
  const { signal } = listening;

  const lastProject = images.length - 1;
  let chosenProject = 0;
  let isPageResting = false;
  let restTimer = 0;
  const motion: SpiralMotion = createSpiralMotion(getGoal(), images.length);
  let painter: CardPainter | null = null;
  let front: FrontCard = { x: 0, y: 0, height: 1, fadeHeight: 1, fadeLeft: 0 };
  let middleBox: MiddleBox = { width: 0, height: 0, cardX: 0, cardY: 0, cardHeight: 1 };
  let pixelRatio = 1;
  let sharpness = 1;
  const pace = createPace(SHARPNESS_STEPS.length - 1, WATCH_TIME);
  let isOnScreen = false;
  let frameId = 0;
  let lastTime: number | null = null;
  let projectIndex = 0;
  const loadedPictures = new Set<number>();

  function getGoal(): number {
    const position = getScrollPosition(track, images.length, chosenProject);
    // Never leave a card turned halfway while the visitor reads
    const isBetween = position > 0 && position < lastProject;
    return isPageResting && isBetween ? Math.round(position) : position;
  }

  function handleScroll() {
    isPageResting = false;
    clearTimeout(restTimer);
    restTimer = window.setTimeout(() => {
      isPageResting = true;
      motion.turnGently();
      requestDraw();
    }, REST_TIME);
    requestDraw();
  }

  // Brings a project to the front. The page scroll goes along, so that both always agree.
  function goTo(project: number) {
    chosenProject = Math.max(0, Math.min(lastProject, project));
    motion.turnGently();
    scrollToProject(track, images.length, chosenProject);
    requestDraw();
  }

  // ---------- Clock ----------

  // Nothing runs while the spiral rests or is off screen. Without WebGL it still turns unseen, so
  // that the text and the plain pictures follow the scroll.
  function requestDraw() {
    if (frameId === 0 && isOnScreen) {
      frameId = requestAnimationFrame(drawFrame);
    }
  }

  function drawFrame(time: number) {
    frameId = 0;
    const seconds = lastTime === null ? 1 / 60 : (time - lastTime) / 1000;
    const goal = getGoal();
    motion.setGoal(goal);
    const isMoving = motion.update(Math.min(seconds, LONGEST_FRAME));
    updateSharpness(seconds, isMoving && Math.abs(motion.position - goal) > ALMOST_THERE);
    paint();
    onProgress(Math.max(0, Math.min(1, motion.position / Math.max(1, lastProject))));
    updateProject();

    lastTime = isMoving ? time : null;
    if (isMoving) {
      requestDraw();
    }
  }

  // Paints the cards, and hides the part of the middle that the near ones cover
  function paint() {
    if (!painter) {
      return;
    }
    painter.paint(motion.position, front);
    middle.style.clipPath = getUncoveredPart(motion.position, images.length, middleBox);
  }

  // Finds out if the computer is slow, and then trades sharpness for speed while things move
  function updateSharpness(seconds: number, isMoving: boolean) {
    pace.update(seconds);
    const newSharpness = isMoving ? SHARPNESS_STEPS[pace.step] : 1;
    if (newSharpness !== sharpness) {
      sharpness = newSharpness;
      updateSize();
    }
  }

  function updateProject() {
    const newIndex = getFrontProject();
    if (newIndex !== projectIndex) {
      projectIndex = newIndex;
      onProjectChange(newIndex);
    }
  }

  function getFrontProject(): number {
    return Math.max(0, Math.min(lastProject, Math.round(motion.position)));
  }

  // ---------- Size ----------

  function updateSize() {
    const canvasBox = canvas.getBoundingClientRect();
    const box = frontBox.getBoundingClientRect();
    // A page that is not shown has no size
    if (canvasBox.width === 0 || box.width === 0) {
      return;
    }
    pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO) * sharpness;
    canvas.width = Math.round(canvasBox.width * pixelRatio);
    canvas.height = Math.round(canvasBox.height * pixelRatio);
    front = {
      x: (box.left + box.width / 2 - canvasBox.left) * pixelRatio,
      y: (box.top + box.height / 2 - canvasBox.top) * pixelRatio,
      height: (box.width / FRONT_WIDTH) * pixelRatio,
      fadeHeight: canvas.height * FADE_PART,
      fadeLeft: canvasBox.left > 1 ? LEFT_FADE * pixelRatio : 0,
    };

    const middleEdges = middle.getBoundingClientRect();
    middleBox = {
      width: middleEdges.width,
      height: middleEdges.height,
      cardX: box.left + box.width / 2 - middleEdges.left,
      cardY: box.top + box.height / 2 - middleEdges.top,
      cardHeight: box.width / FRONT_WIDTH,
    };

    // A new size wipes the canvas, so paint it again right away
    paint();
  }

  // ---------- Pictures ----------

  function startPainter() {
    loadedPictures.clear();
    try {
      painter = createCardPainter(canvas, images.length);
    } catch (error) {
      // The page keeps its plain pictures
      console.error('Failed to start the staircase of projects.', error);
    }
    if (!painter) {
      return;
    }
    images.forEach((image, index) => {
      if (image.complete && image.naturalWidth > 0) {
        addPicture(index);
      }
    });
  }

  function addPicture(index: number) {
    if (!painter) {
      return;
    }
    painter.setPicture(index, images[index]);
    // A picture can load again, for example when the browser picks a larger file
    loadedPictures.add(index);

    // The page shows a plain picture until every card has its own
    if (loadedPictures.size === images.length) {
      updateSize();
      requestDraw();
      onVisibleChange(true);
    }
  }

  // ---------- Clicks ----------

  // Finds the card at a place on the canvas, in CSS pixels
  function findCard(x: number, y: number): number | undefined {
    const cardHeight = front.height / pixelRatio;
    const clickX = (x - front.x / pixelRatio) / cardHeight;
    const clickY = (front.y / pixelRatio - y) / cardHeight;

    // The front card covers the others, so the cards closest to the front go first
    const getDistance = (project: number) => Math.abs(project - motion.position);
    return images
      .map((_, project) => project)
      .sort((a, b) => getDistance(a) - getDistance(b))
      .find((project) => isInCard(project - motion.position, clickX, clickY));
  }

  function isInFront(project: number | undefined): project is number {
    return project !== undefined && Math.abs(project - motion.position) < IN_FRONT;
  }

  // A click opens the front card, and brings any other card to the front
  function handleClick(x: number, y: number) {
    if (!painter) {
      return;
    }
    const clicked = findCard(x, y);
    if (isInFront(clicked)) {
      onOpen(clicked);
    } else if (clicked !== undefined) {
      goTo(clicked);
    }
  }

  // The hand over the front card shows that it opens
  function handleHover({ buttons, clientX, clientY }: PointerEvent) {
    if (buttons !== 0) {
      return;
    }
    const { left, top } = canvas.getBoundingClientRect();
    canvas.style.cursor = isInFront(findCard(clientX - left, clientY - top)) ? 'pointer' : '';
  }

  // ---------- Start ----------

  images.forEach((image, index) => {
    image.addEventListener(
      'load',
      () => {
        addPicture(index);
      },
      { signal },
    );
  });
  startPainter();

  // The browser can take the canvas away, for example when the computer wakes up
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      painter = null;
      middle.style.clipPath = 'none';
      onVisibleChange(false);
    },
    { signal },
  );
  canvas.addEventListener('webglcontextrestored', startPainter, { signal });

  const stopDrags = listenForDrags({
    canvas,
    motion,
    getStepWidth: () => frontBox.clientWidth,
    onClick: handleClick,
    onChange: requestDraw,
    onRelease: goTo,
  });
  canvas.addEventListener('pointermove', handleHover, { signal, passive: true });
  window.addEventListener('scroll', handleScroll, { signal, passive: true });

  const resizeObserver = new ResizeObserver(updateSize);
  resizeObserver.observe(canvas);
  resizeObserver.observe(frontBox);
  const screenObserver = new IntersectionObserver((entries) => {
    // The last entry is the newest
    isOnScreen = entries[entries.length - 1].isIntersecting;
    requestDraw();
  });
  screenObserver.observe(canvas);

  return {
    goTo,

    destroy() {
      listening.abort();
      clearTimeout(restTimer);
      stopDrags();
      resizeObserver.disconnect();
      screenObserver.disconnect();
      cancelAnimationFrame(frameId);
      painter?.destroy();
      painter = null;
    },
  };
}

// Tells whether a click, counted in card heights from the middle of the front card, is on the card
// at this place
function isInCard(place: number, x: number, y: number): boolean {
  const corners = [
    projectCardSpot(place, 0, 0),
    projectCardSpot(place, 1, 0),
    projectCardSpot(place, 1, 1),
    projectCardSpot(place, 0, 1),
  ];

  // Walking around the card, a spot inside stays on the same side of every edge
  const sides = corners.map((from, index) => {
    const to = corners[(index + 1) % corners.length];
    return (to.x - from.x) * (y - from.y) - (to.y - from.y) * (x - from.x) > 0;
  });
  return sides.every((side) => side === sides[0]);
}
