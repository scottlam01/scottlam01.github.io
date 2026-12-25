import { CARD_HEIGHT, CARD_WIDTH, CLIP_ABOVE_CARD } from './constants';
import { grabCard, grabStrap, letGo, moveHand, throwCard } from './grip';
import type { LinkPart } from './links';
import { createCardLinks, getCardPlace } from './links';
import type { BadgePose } from './motion';
import type { Point, Swing } from './swing';
import { CLIP_POINT } from './swing';

// A press that moves less than this many CSS pixels is a tap
const TAP_DISTANCE = 6;

// After a tap the card stays close for this many milliseconds
const TAP_ZOOM_TIME = 1200;

// The area over the strap is wider than the strap, so that it is easy to grab
const STRAP_AREA_WIDTH = 30;

// Its height grows in steps of this many pixels, so that the browser rarely has to lay it out again
const STRAP_AREA_STEP = 8;

// Only these two areas take presses. Everywhere else a finger can still scroll the page.
const AREA_STYLE =
  'position:absolute;left:0;top:0;pointer-events:auto;cursor:grab;touch-action:none;' +
  'user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;' +
  '-webkit-tap-highlight-color:transparent;';

/** What the presses need to know about the badge. */
export interface PointerInputOptions {
  /** The element that the badge fills. */
  root: HTMLElement;
  swing: Swing;
  /** The page that the links on the card open. */
  linkUrl: string;
  /** Runs when the card is clicked or tapped, on its right half (1) or its left half (-1). */
  onTap: (direction: 1 | -1) => void;
}

/** The areas that take presses, and where the mouse is. */
export interface PointerInput {
  /** Unseen areas over the card and the strap that can be grabbed. */
  cardArea: HTMLElement;
  strapArea: HTMLElement;
  /** Where the mouse is in the container, or null when it is away. */
  getMouse(): Point | null;
  /** The link that the mouse is on, or that was just tapped. */
  getLink(): LinkPart | null;
  /** Lays the areas over the badge. */
  placeAreas(pose: BadgePose): void;
  destroy(): void;
}

/** Lets the visitor grab, throw and tap the badge with a mouse or a finger. */
export function createPointerInput(options: PointerInputOptions): PointerInput {
  const { root, swing, linkUrl, onTap } = options;
  const cardArea = createArea('0 0');
  const strapArea = createArea('50% 0');
  const links = createCardLinks(linkUrl);
  cardArea.append(...links.elements);

  // Ending this removes every listener at once
  const listening = new AbortController();
  const { signal } = listening;

  let mouse: Point | null = null;
  let heldPointerId: number | null = null;
  let pressStart: Point = { x: 0, y: 0 };
  let hasMoved = false;
  let mouseLink: LinkPart | null = null;
  let pressedLink: LinkPart | null = null;
  let tapTime = -TAP_ZOOM_TIME;

  function getPlace(event: PointerEvent): Point {
    const box = root.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  // Only one finger can hold the badge, and only the main mouse button
  function canGrab(event: PointerEvent): boolean {
    return heldPointerId === null && event.button === 0;
  }

  function hold(area: HTMLElement, event: PointerEvent) {
    // Keep getting its moves outside the area too
    area.setPointerCapture(event.pointerId);

    heldPointerId = event.pointerId;
    pressStart = getPlace(event);
    hasMoved = false;
    area.style.cursor = 'grabbing';
  }

  function handleCardPress(event: PointerEvent) {
    if (canGrab(event)) {
      pressedLink = links.find(event.target);
      hold(cardArea, event);
      grabCard(swing, pressStart);
    }
  }

  function handleStrapPress(event: PointerEvent) {
    if (canGrab(event)) {
      hold(strapArea, event);
      grabStrap(swing, pressStart);
      event.preventDefault();
    }
  }

  function handleMove(event: PointerEvent) {
    const place = getPlace(event);
    if (event.pointerId === heldPointerId) {
      // A tap often moves a little, so the card only follows after a few pixels
      const distance = Math.hypot(place.x - pressStart.x, place.y - pressStart.y);
      hasMoved = hasMoved || distance >= TAP_DISTANCE;
      if (hasMoved || swing.strapGrip) {
        moveHand(swing, place);
      }
    }

    // A finger has no place when it doesn't touch the screen, so only follow the mouse
    if (event.pointerType !== 'touch') {
      mouse = place;
    }
  }

  function handleRelease(event: PointerEvent) {
    if (event.pointerId !== heldPointerId) {
      return;
    }
    heldPointerId = null;
    cardArea.style.cursor = 'grab';
    strapArea.style.cursor = 'grab';

    // A dragged card flies on
    if (swing.cardGrip && hasMoved) {
      throwCard(swing);
    } else {
      letGo(swing);
    }
  }

  function handleClick(event: MouseEvent) {
    // The card opens the page itself, because a press on it can also turn into a drag
    event.preventDefault();

    // The browser also sends a click at the end of a drag
    if (hasMoved) {
      hasMoved = false;
      return;
    }

    if (pressedLink) {
      tapTime = performance.now();
      window.open(linkUrl, '_blank', 'noopener');
      return;
    }

    // Flip away from the side that was pressed
    const box = cardArea.getBoundingClientRect();
    onTap(event.clientX < box.left + box.width / 2 ? -1 : 1);
  }

  function handleMouseAway() {
    mouse = null;
    mouseLink = null;
  }

  function handleOver(event: PointerEvent) {
    mouseLink = event.pointerType === 'touch' ? null : links.find(event.target);
  }

  function handleOut() {
    mouseLink = null;
  }

  // The card keeps the mouse while it is pressed, so then the pressed link counts
  function getLink(): LinkPart | null {
    if (heldPointerId !== null) {
      return hasMoved ? null : pressedLink;
    }
    return performance.now() - tapTime < TAP_ZOOM_TIME ? pressedLink : mouseLink;
  }

  cardArea.addEventListener('pointerdown', handleCardPress, { signal });
  cardArea.addEventListener('pointerover', handleOver, { signal });
  cardArea.addEventListener('pointerout', handleOut, { signal });
  cardArea.addEventListener('click', handleClick, { signal });
  cardArea.addEventListener('lostpointercapture', handleRelease, { signal });
  strapArea.addEventListener('pointerdown', handleStrapPress, { signal });
  strapArea.addEventListener('lostpointercapture', handleRelease, { signal });
  window.addEventListener('pointermove', handleMove, { signal, passive: true });
  window.addEventListener('pointerup', handleRelease, { signal });
  window.addEventListener('pointercancel', handleRelease, { signal });
  window.addEventListener('blur', handleMouseAway, { signal });
  document.documentElement.addEventListener('pointerleave', handleMouseAway, { signal });

  function placeCardArea(pose: BadgePose) {
    const { scale } = swing.size;
    cardArea.style.width = `${CARD_WIDTH * scale}px`;
    cardArea.style.height = `${CARD_HEIGHT * scale}px`;
    cardArea.style.transform =
      `${getCardPlace(pose, scale, 0)} rotateY(${pose.yaw}rad) ` +
      `translate(${(-CARD_WIDTH / 2) * scale}px, ${CLIP_ABOVE_CARD * scale}px)`;
    links.place(pose.side, scale);
  }

  function placeStrapArea() {
    const { x, y, size } = swing;

    // Start at the last point above the container
    let firstVisible = 1;
    while (firstVisible < CLIP_POINT - 1 && y[firstVisible] < 0) {
      firstVisible++;
    }
    const startX = x[firstVisible - 1];
    const startY = y[firstVisible - 1];

    // Reach from there to the card
    const reachX = x[CLIP_POINT] - startX;
    const reachY = y[CLIP_POINT] + CLIP_ABOVE_CARD * size.scale - startY;
    const width = STRAP_AREA_WIDTH * size.scale;
    strapArea.style.width = `${width}px`;
    const height = Math.ceil(Math.hypot(reachX, reachY) / STRAP_AREA_STEP) * STRAP_AREA_STEP;
    strapArea.style.height = `${height}px`;
    strapArea.style.transform =
      `translate(${(startX - width / 2).toFixed(1)}px, ${startY.toFixed(1)}px) ` +
      `rotate(${Math.atan2(-reachX, reachY)}rad)`;
  }

  return {
    cardArea,
    strapArea,
    getMouse: () => mouse,
    getLink,

    placeAreas(pose) {
      placeCardArea(pose);

      // The strap's area stays put while it is held
      if (!swing.strapGrip) {
        placeStrapArea();
      }
    },

    destroy() {
      listening.abort();
    },
  };
}

function createArea(transformOrigin: string): HTMLElement {
  const area = document.createElement('div');
  area.style.cssText = AREA_STYLE;
  area.style.transformOrigin = transformOrigin;
  return area;
}
